/*!
 * supabase_client.js — Phase 2 Supabase REST 어댑터 (의존성 0, fetch 만 사용)
 *
 * · config.js 의 STOCK_HUB_CONFIG 가 비어 있으면 "로컬 모드 ($0)" — 네트워크 요청 0회, 콘솔 에러 0.
 * · 나중에 config.js 에 URL·ANON_KEY 를 채우고 MODE="live" 로 바꾸면 아래가 동작한다.
 *     fetchPublicProviders()   GET  /rest/v1/public_providers   (schema_supabase_phase2.sql 뷰)
 *     fetchPartnerOffers()     GET  /rest/v1/partner_tool_offers (비금융 툴 제휴 테이블)
 *     submitReviewPost(p)      POST /rest/v1/review_posts        (RLS: 로그인 사용자 본인 글)
 *     logToolClick(...)        POST /rest/v1/rpc/log_tool_click  (outbound_kind: official_info|partner_tool)
 *     submitAlertSubscriber(p) POST /rest/v1/alert_subscribers   (Phase 9 · RLS anon INSERT 만 · return=minimal)
 *     submitToolInquiry(p)     POST /rest/v1/tool_inquiries      (Phase 9 · RLS anon INSERT 만 · return=minimal)
 *
 * · 개인정보 없이 브라우저 localStorage 에 익명 KPI 카운터(tool_outbound_clicks / matching_requests)를
 *   기록하고, kpi_tracker_mna.csv 와 같은 헤더의 CSV 문자열을 만든다.
 * · 실패해도 예외를 던지지 않고 { ok:false, error } 로 해결(resolve)한다.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(root);
  } else {
    root.StockHubBackend = factory(root);
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  var VERSION = "supabase-client-1.0";
  var STORAGE_SESSION = "stock_compare_hub_session_hash_v1";
  var STORAGE_KPI = "stock_compare_hub_kpi_v1";
  var MODE_LABEL_LOCAL = "로컬 모드 (서버 미연결 · $0)";
  var MODE_LABEL_LIVE = "서버 연결됨 · Supabase";
  var KPI_CSV_HEADER = "record_date,period_type,week_no,K1_mau,K2_retention_pct,K3_tool_ctr_pct,K4_match_close_rate_pct,K5_mrr_krw,K6_subscriber_db,calc_page_views,tool_outbound_clicks,matching_requests,deals_closed,revenue_krw,notes,data_source,entered_by";
  var UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  var mem = {};

  function cfg() {
    return (root && root.STOCK_HUB_CONFIG) || {};
  }
  function getUrl() {
    return String(cfg().SUPABASE_URL || "").replace(/\/+$/, "");
  }
  function getKey() {
    return String(cfg().SUPABASE_ANON_KEY || "");
  }
  function isLive() {
    var c = cfg();
    return String(c.MODE || "local").toLowerCase() === "live"
      && /^https:\/\//i.test(getUrl())
      && getKey().length >= 20;
  }
  function status() {
    var live = isLive();
    return { mode: live ? "live" : "local", live: live, label: live ? MODE_LABEL_LIVE : MODE_LABEL_LOCAL, version: VERSION };
  }

  /* ---------------- storage helpers (localStorage 불가 시 메모리 폴백) ---------------- */
  function storageGet(key) {
    try {
      if (root && root.localStorage) return root.localStorage.getItem(key);
    } catch (e) { /* ignore */ }
    return Object.prototype.hasOwnProperty.call(mem, key) ? mem[key] : null;
  }
  function storageSet(key, val) {
    mem[key] = String(val);
    try {
      if (root && root.localStorage) { root.localStorage.setItem(key, String(val)); return true; }
    } catch (e) { /* ignore */ }
    return false;
  }

  function randomHex(len) {
    var out = "";
    var c = root && root.crypto;
    if (c && typeof c.getRandomValues === "function" && typeof Uint8Array !== "undefined") {
      var arr = new Uint8Array(Math.ceil(len / 2));
      c.getRandomValues(arr);
      for (var i = 0; i < arr.length; i++) out += ("0" + arr[i].toString(16)).slice(-2);
      return out.slice(0, len);
    }
    while (out.length < len) out += Math.floor(Math.random() * 16).toString(16);
    return out.slice(0, len);
  }

  /** 익명 세션 해시(hex 32) — 개인 식별자 아님. schema 의 session_hash CHECK(hex 16~64) 충족. */
  function getSessionHash() {
    var h = storageGet(STORAGE_SESSION);
    if (!h || !/^[a-f0-9]{16,64}$/.test(h)) {
      h = randomHex(32);
      storageSet(STORAGE_SESSION, h);
    }
    return h;
  }

  /* ---------------- 로컬 익명 KPI 카운터 ---------------- */
  function emptyKpi() {
    return {
      version: 1,
      tool_outbound_clicks: 0,
      matching_requests: 0,
      by_tool: {},
      by_outbound_kind: {},
      first_at: null,
      last_at: null
    };
  }
  function getLocalKpi() {
    var base = emptyKpi();
    var raw = storageGet(STORAGE_KPI);
    if (!raw) return base;
    try {
      var obj = JSON.parse(raw);
      if (obj && typeof obj === "object") {
        base.tool_outbound_clicks = Math.max(0, Number(obj.tool_outbound_clicks) || 0);
        base.matching_requests = Math.max(0, Number(obj.matching_requests) || 0);
        base.by_tool = (obj.by_tool && typeof obj.by_tool === "object") ? obj.by_tool : {};
        base.by_outbound_kind = (obj.by_outbound_kind && typeof obj.by_outbound_kind === "object") ? obj.by_outbound_kind : {};
        base.first_at = obj.first_at || null;
        base.last_at = obj.last_at || null;
      }
    } catch (e) { /* ignore */ }
    return base;
  }
  function saveLocalKpi(k) {
    storageSet(STORAGE_KPI, JSON.stringify(k));
  }
  function touch(k) {
    var now = new Date().toISOString();
    if (!k.first_at) k.first_at = now;
    k.last_at = now;
  }
  function resetLocalKpi() {
    saveLocalKpi(emptyKpi());
    return emptyKpi();
  }

  function todayISO() {
    var d = new Date();
    var mm = String(d.getMonth() + 1).padStart(2, "0");
    var dd = String(d.getDate()).padStart(2, "0");
    return d.getFullYear() + "-" + mm + "-" + dd;
  }

  function csvCell(v) {
    var s = String(v === null || v === undefined ? "" : v);
    if (/[",\n\r]/.test(s)) return "\"" + s.replace(/"/g, "\"\"") + "\"";
    return s;
  }

  /** kpi_tracker_mna.csv 와 같은 17개 컬럼 헤더의 1행 CSV 문자열 */
  function kpiCsv(dateStr) {
    var k = getLocalKpi();
    var cols = [
      dateStr || todayISO(), "day", "",
      "", "", "", "", "", "", "",
      String(k.tool_outbound_clicks),
      String(k.matching_requests),
      "", "",
      "로컬 KPI 카운터 자동 생성 (익명 · 브라우저 저장)",
      "localStorage",
      ""
    ];
    return KPI_CSV_HEADER + "\n" + cols.map(csvCell).join(",") + "\n";
  }

  /* ---------------- HTTP (절대 reject 하지 않음) ---------------- */
  function authHeaders(extra) {
    var key = getKey();
    var h = { "Content-Type": "application/json", "apikey": key, "Authorization": "Bearer " + key };
    if (extra) for (var k in extra) if (Object.prototype.hasOwnProperty.call(extra, k)) h[k] = extra[k];
    return h;
  }

  function httpJson(method, path, body, extraHeaders) {
    if (typeof root.fetch !== "function") {
      return Promise.resolve({ ok: false, status: 0, data: null, error: "fetch_unavailable" });
    }
    var opt = { method: method, headers: authHeaders(extraHeaders) };
    if (body !== null && body !== undefined) opt.body = JSON.stringify(body);
    var p;
    try {
      p = root.fetch(getUrl() + path, opt);
    } catch (e) {
      return Promise.resolve({ ok: false, status: 0, data: null, error: String((e && e.message) || e) });
    }
    return Promise.resolve(p).then(function (res) {
      var st = (res && res.status) || 0;
      if (!res || res.ok === false) return { ok: false, status: st, data: null, error: "http_" + (st || "error") };
      // Prefer: return=minimal 응답은 본문이 비어 있다(201 Created). text() 가 있으면 우선 사용해 빈 본문을 정상 처리한다.
      if (typeof res.text === "function") {
        return Promise.resolve(res.text()).then(
          function (t) {
            if (!t) return { ok: true, status: st, data: null, error: null };
            try { return { ok: true, status: st, data: JSON.parse(t), error: null }; }
            catch (eParse) { return { ok: true, status: st, data: null, error: null }; }
          },
          function () { return { ok: true, status: st, data: null, error: null }; }
        );
      }
      if (typeof res.json === "function") {
        return Promise.resolve(res.json()).then(
          function (d) { return { ok: true, status: st, data: d, error: null }; },
          function () { return { ok: true, status: st, data: null, error: null }; }
        );
      }
      return { ok: true, status: st, data: null, error: null };
    }, function (e) {
      return { ok: false, status: 0, data: null, error: String((e && e.message) || e) };
    });
  }

  /* ---------------- 공개 API (schema_supabase_phase2.sql 과 1:1) ---------------- */
  function fetchPublicProviders() {
    if (!isLive()) {
      return Promise.resolve({ mode: "local", ok: true, data: [], error: null, label: MODE_LABEL_LOCAL });
    }
    return httpJson("GET", "/rest/v1/public_providers?select=provider_id,display_name,category,license_verified_bool,is_active,created_at&is_active=eq.true&order=display_name.asc")
      .then(function (r) {
        return { mode: "live", ok: r.ok, data: Array.isArray(r.data) ? r.data : [], error: r.error || null };
      });
  }

  function fetchPartnerOffers() {
    if (!isLive()) {
      return Promise.resolve({ mode: "local", ok: true, data: [], error: null, label: MODE_LABEL_LOCAL });
    }
    return httpJson("GET", "/rest/v1/partner_tool_offers?select=tool_offer_id,provider_id,tool_name,category,is_financial_product,partner_url,commission_rate_pct,affiliate_disclosure,settlement_channel,is_active,source_checked_on&is_active=eq.true&order=tool_name.asc")
      .then(function (r) {
        return { mode: "live", ok: r.ok, data: Array.isArray(r.data) ? r.data : [], error: r.error || null };
      });
  }

  function submitReviewPost(payload) {
    if (!isLive()) {
      return Promise.resolve({
        mode: "local", ok: true, stored: false, data: null, error: null,
        message: "로컬 모드에서는 서버로 전송하지 않습니다. (복기 기록은 이 브라우저 localStorage에만 저장)"
      });
    }
    return httpJson("POST", "/rest/v1/review_posts", payload || {}, { "Prefer": "return=representation" })
      .then(function (r) {
        return { mode: "live", ok: r.ok, stored: r.ok, data: r.data, error: r.error || null };
      });
  }

  /**
   * 아웃바운드 클릭 기록.
   * @param {string} targetKind "tool" | "broker"
   * @param {string} targetId   로컬 도구 id 또는 DB uuid (live 모드는 uuid 만 RPC 전송)
   * @param {string} outboundKind "official_info" | "partner_tool"
   */
  function logToolClick(targetKind, targetId, outboundKind) {
    var kind = String(targetKind || "tool");
    var id = (targetId === null || targetId === undefined) ? null : String(targetId);
    var ob = (outboundKind === "official_info" || outboundKind === "partner_tool")
      ? outboundKind
      : (kind === "broker" ? "official_info" : "partner_tool");

    // 1) 로컬 익명 카운터는 항상 기록 (개인 식별자 없음)
    var kpi = getLocalKpi();
    kpi.tool_outbound_clicks += 1;
    var tkey = id || "unknown";
    kpi.by_tool[tkey] = (Number(kpi.by_tool[tkey]) || 0) + 1;
    kpi.by_outbound_kind[ob] = (Number(kpi.by_outbound_kind[ob]) || 0) + 1;
    touch(kpi);
    saveLocalKpi(kpi);

    if (!isLive()) {
      return Promise.resolve({ mode: "local", ok: true, logged: "local", outbound_kind: ob, label: MODE_LABEL_LOCAL });
    }

    // schema 제약(tool_click_logs_target): official_info↔broker, partner_tool↔tool 짝만 허용
    if ((ob === "official_info" && kind !== "broker") || (ob === "partner_tool" && kind !== "tool")) {
      return Promise.resolve({ mode: "live", ok: true, logged: "local_only", outbound_kind: ob, reason: "targetKind/outboundKind mismatch" });
    }
    // 로컬 디렉토리 id 는 uuid 가 아니므로 서버 RPC 를 보내지 않고 로컬 카운터만 남긴다.
    if (!id || !UUID_RE.test(id)) {
      return Promise.resolve({ mode: "live", ok: true, logged: "local_only", outbound_kind: ob, reason: "non-uuid local id" });
    }

    var params = {
      p_outbound_kind: ob,
      p_broker_offer_id: (ob === "official_info" && kind === "broker") ? id : null,
      p_tool_offer_id: (ob === "partner_tool" && kind === "tool") ? id : null,
      p_session_hash: getSessionHash(),
      p_source_page: "stock_compare_hub/tab6_matching",
      p_utm_source: null
    };
    return httpJson("POST", "/rest/v1/rpc/log_tool_click", params).then(function (r) {
      return { mode: "live", ok: r.ok, logged: r.ok ? "live+local" : "local", outbound_kind: ob, error: r.error || null };
    });
  }

  /**
   * Phase 9 공개 리드 INSERT 공통 처리 (alert_subscribers · tool_inquiries).
   * RLS: anon INSERT 만 허용. Prefer: return=minimal → 201 Created(빈 본문), 중복 이메일 unique 충돌 → 409.
   * @returns Promise<{mode, ok, stored, status, code:'ok'|'duplicate'|'network'|'error'|'local', error, message?}>
   */
  function postPublicLead(table, payload) {
    if (!isLive()) {
      return Promise.resolve({
        mode: "local", ok: true, stored: false, status: 0, code: "local", error: null,
        message: "로컬 모드에서는 서버로 전송하지 않습니다."
      });
    }
    return httpJson("POST", "/rest/v1/" + table, payload || {}, { "Prefer": "return=minimal" })
      .then(function (r) {
        if (r.ok) return { mode: "live", ok: true, stored: true, status: r.status, code: "ok", error: null };
        if (r.status === 409) return { mode: "live", ok: false, stored: false, status: 409, code: "duplicate", error: "http_409" };
        if (r.status === 0) return { mode: "live", ok: false, stored: false, status: 0, code: "network", error: r.error || "network_error" };
        return { mode: "live", ok: false, stored: false, status: r.status, code: "error", error: r.error || ("http_" + r.status) };
      });
  }

  /** ① 무료 알림·요율표 이메일 구독 (public.alert_subscribers) */
  function submitAlertSubscriber(payload) {
    return postPublicLead("alert_subscribers", payload);
  }

  /** ②③ 비리딩 도구 견적·협업 문의 (public.tool_inquiries) */
  function submitToolInquiry(payload) {
    return postPublicLead("tool_inquiries", payload);
  }

  /** 견적 요청서 저장 시 호출 — 로컬 KPI 의 matching_requests +1 */
  function recordMatchingRequest() {
    var kpi = getLocalKpi();
    kpi.matching_requests += 1;
    touch(kpi);
    saveLocalKpi(kpi);
    return kpi.matching_requests;
  }

  return {
    VERSION: VERSION,
    MODE_LABEL_LOCAL: MODE_LABEL_LOCAL,
    MODE_LABEL_LIVE: MODE_LABEL_LIVE,
    KPI_CSV_HEADER: KPI_CSV_HEADER,
    isLive: isLive,
    status: status,
    fetchPublicProviders: fetchPublicProviders,
    fetchPartnerOffers: fetchPartnerOffers,
    submitReviewPost: submitReviewPost,
    submitAlertSubscriber: submitAlertSubscriber,
    submitToolInquiry: submitToolInquiry,
    logToolClick: logToolClick,
    recordMatchingRequest: recordMatchingRequest,
    getLocalKpi: getLocalKpi,
    resetLocalKpi: resetLocalKpi,
    getSessionHash: getSessionHash,
    kpiCsv: kpiCsv
  };
});
