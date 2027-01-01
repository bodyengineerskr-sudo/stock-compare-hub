/* app.js — 주식메이트 UI (외부 서버/추적 없음, 순수 바닐라 JS) */
(function () {
  "use strict";

  var C = window.CompareCalc;
  var F = window.LeadingFilter;
  var MB = window.MatchingBuilder;
  var BE = window.StockHubBackend;

  var STORAGE_SETTINGS = "stock_compare_hub_settings_v1";
  var STORAGE_REVIEW = "stock_compare_hub_review_v1";
  var STORAGE_SPECS = "stock_compare_hub_specs_v1";
  var STORAGE_COMPOUND = "stock_compare_hub_compound_v1";
  var STORAGE_AVGDOWN = "stock_compare_hub_avgdown_v1";
  var STORAGE_DIVIDEND = "stock_compare_hub_dividend_v1";
  var BACKUP_APP = "stock-compare-hub";
  var BACKUP_SCHEMA = "v1";
  var BACKUP_MAX_BYTES = 2 * 1024 * 1024;
  var BACKUP_LIMITS = { review: 5000, specs: 200 };
  // Phase 14.1 / v1.4.1 — 오라이버 피드백: 기기 옮기기·백업 안내 배너용 로컬 기록 (서버 전송 없음)
  var BACKUP_LAST_KEY = "jm_backup_last_at";
  var REVIEW_CHANGED_KEY = "jm_review_changed_at";
  var FX_DEFAULT = 1450;
  // Phase 14 / v1.4 — 무료·무키 자동 USD/KRW 참고환율 (일 1회 갱신 · 1시간 캐시 · 실패 시 1,450원 유지)
  var FX_REF_CACHE_KEY = "jm_fx_cache";
  var FX_REF_TTL_MS = 60 * 60 * 1000;
  var FX_REF_TIMEOUT_MS = 4000;
  var FX_REF_MIN = 500;
  var FX_REF_MAX = 3000;
  var FX_REF_PRIMARY = {
    id: "er-api", source: "ExchangeRate-API",
    url: "https://open.er-api.com/v6/latest/USD"
  };
  var FX_REF_FALLBACK = {
    id: "currency-api", source: "currency-api (jsDelivr)",
    url: "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json"
  };
  var fxRef = { phase: "idle", data: null, fromCache: false };
  var fxRefReqId = 0;
  var shareFxLocked = false;
  var COMPOUND_DEFAULTS = {
    initial: 10000000, monthly: 500000, ratePct: 7.0, years: 10,
    compounding: "monthly", reflectInflation: true, inflationPct: 2.5, applyTax: false
  };

  var data = null;
  var marketplace = null;

  var state = {
    tab: "cost",
    market: "us",
    amountKRW: 5000000,
    trades: 4,
    scenario: "event",
    fxMode: "regular",
    fxRate: FX_DEFAULT,
    // Phase 14: 사용자가 환율을 직접 입력·저장했으면 자동 참고환율로 덮어쓰지 않는다
    fxUserEdited: false,
    includeFx: true,
    includeTax: true,
    // Phase 12: 조건 나란히 비교 모드 — "current"(기본, Phase 11 화면 그대로) | "fx"(정규 vs 시간 외·주말) | "tier"(우대 vs 기본)
    compareMode: "current",
    compareQuery: "",
    compareSort: "name",
    // Phase 6: 10초 스타일 증권사 진단
    quiz: { market: "domestic", scale: "mid", priority: "cost" },
    // Phase 6: 3문항 도구 맞춤 매칭
    wizard: { purpose: "review", budget: "free", tool: "sheets" },
    lastWizDraft: "",
    taxProfitUsd: 5000,
    // Phase 11: 매수(취득일)·매도(양도일) 환율 분리 + 취득가액·필요경비 (기본값은 두 환율 모두 1,450원 → 기존과 동일 결과)
    taxFxBuy: FX_DEFAULT,
    taxFxSell: FX_DEFAULT,
    taxBuyUsd: 0,
    taxCostKRW: 0,
    payVolume: 10000000,
    reviewEntries: [],
    // 6. 도구 제작·매칭
    mktQuery: "",
    mktCategory: "all",
    mktSort: "recommended",
    savedSpecs: [],
    lastSpecMarkdown: "",
    lastCreatorMarkdown: "",
    // 7. 복리·적립식 계산기
    compound: {
      initial: COMPOUND_DEFAULTS.initial, monthly: COMPOUND_DEFAULTS.monthly, ratePct: COMPOUND_DEFAULTS.ratePct,
      years: COMPOUND_DEFAULTS.years, compounding: COMPOUND_DEFAULTS.compounding,
      reflectInflation: COMPOUND_DEFAULTS.reflectInflation, inflationPct: COMPOUND_DEFAULTS.inflationPct,
      applyTax: COMPOUND_DEFAULTS.applyTax
    },
    compoundFoldYears: null,
    lastCompoundMarkdown: "",
    lastCompoundResult: null,
    // 8. 물타기·평단가 계산기
    avgdown: cloneJSON(C.AVGDOWN_DEFAULTS),
    lastAvgDownMarkdown: "",
    lastAvgDownResult: null,
    // 9. 배당·월배당 계산기
    dividend: cloneJSON(C.DIVIDEND_DEFAULTS),
    lastDividendMarkdown: "",
    lastDividendResult: null
  };

  /* ---------------- helpers ---------------- */
  function $(id) { return document.getElementById(id); }

  function safeGet(key) {
    try { return window.localStorage.getItem(key); } catch (e) { return null; }
  }
  function safeSet(key, val) {
    try { window.localStorage.setItem(key, val); return true; } catch (e) { return false; }
  }

  function h(tag, attrs, children) {
    var el = document.createElement(tag);
    if (attrs) {
      for (var k in attrs) {
        if (!Object.prototype.hasOwnProperty.call(attrs, k)) continue;
        var v = attrs[k];
        if (v === null || v === undefined || v === false) continue;
        if (k === "class") el.className = v;
        else if (k === "text") el.textContent = v;
        else if (k === "html") el.innerHTML = v;
        else if (k === "dataset") { for (var d in v) el.dataset[d] = v[d]; }
        else if (k === "style") { for (var s in v) el.style[s] = v[s]; }
        else if (k.indexOf("on") === 0 && typeof v === "function") el.addEventListener(k.slice(2), v);
        else if (v === true) el.setAttribute(k, "");
        else el.setAttribute(k, v);
      }
    }
    append(el, children);
    return el;
  }
  function append(el, children) {
    if (children === null || children === undefined) return;
    if (!Array.isArray(children)) children = [children];
    for (var i = 0; i < children.length; i++) {
      var c = children[i];
      if (c === null || c === undefined || c === false) continue;
      if (typeof c === "string" || typeof c === "number") el.appendChild(document.createTextNode(String(c)));
      else el.appendChild(c);
    }
  }
  function clear(el) { while (el && el.firstChild) el.removeChild(el.firstChild); }
  function parseDigits(str) {
    var n = Number(String(str === null || str === undefined ? "" : str).replace(/[^0-9]/g, ""));
    return isFinite(n) ? n : 0;
  }
  function parseNumber(str) {
    var n = parseFloat(String(str === null || str === undefined ? "" : str).replace(/,/g, ""));
    return isFinite(n) ? n : 0;
  }
  function comma(n) {
    var v = Math.round(n);
    return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }
  function pctText(v, digits) {
    if (v === null || v === undefined || !isFinite(v)) return "—";
    var d = digits === undefined ? 2 : digits;
    return Number(v).toFixed(d) + "%";
  }
  function won(n) { return C.formatKRW(n); }
  function sum(arr, fn) {
    var t = 0;
    for (var i = 0; i < arr.length; i++) t += fn(arr[i]);
    return t;
  }
  function todayISO() {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, "0");
    var day = String(d.getDate()).padStart(2, "0");
    return d.getFullYear() + "-" + m + "-" + day;
  }
  function uid() {
    return "r" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  /* ---------------- settings persistence ---------------- */
  function loadSettings() {
    var raw = safeGet(STORAGE_SETTINGS);
    if (!raw) return;
    try {
      var s = JSON.parse(raw);
      if (s.market === "us" || s.market === "domestic") state.market = s.market;
      if (isFinite(s.amountKRW) && s.amountKRW > 0) state.amountKRW = s.amountKRW;
      if (isFinite(s.trades) && s.trades > 0) state.trades = s.trades;
      if (s.scenario === "base" || s.scenario === "event") state.scenario = s.scenario;
      if (s.fxMode === "offhours" || s.fxMode === "regular") state.fxMode = s.fxMode;
      if (isFinite(s.fxRate) && s.fxRate > 0) state.fxRate = s.fxRate;
      if (typeof s.fxUserEdited === "boolean") state.fxUserEdited = s.fxUserEdited;
      if (typeof s.includeFx === "boolean") state.includeFx = s.includeFx;
      if (typeof s.includeTax === "boolean") state.includeTax = s.includeTax;
      if (s.compareSort) state.compareSort = s.compareSort;
      if (isFinite(s.taxProfitUsd)) state.taxProfitUsd = s.taxProfitUsd;
      // 새 설정(taxFxBuy/taxFxSell)이 없고 옛 설정(taxFxRate)만 있으면 두 환율에 같은 값 적용(하위호환)
      if (isFinite(s.taxFxRate) && s.taxFxRate > 0 && !isFinite(s.taxFxSell)) { state.taxFxBuy = s.taxFxRate; state.taxFxSell = s.taxFxRate; }
      if (isFinite(s.taxFxBuy) && s.taxFxBuy > 0) state.taxFxBuy = s.taxFxBuy;
      if (isFinite(s.taxFxSell) && s.taxFxSell > 0) state.taxFxSell = s.taxFxSell;
      if (isFinite(s.taxBuyUsd) && s.taxBuyUsd >= 0) state.taxBuyUsd = Math.min(s.taxBuyUsd, 1e12);
      if (isFinite(s.taxCostKRW) && s.taxCostKRW >= 0) state.taxCostKRW = Math.min(s.taxCostKRW, 1e15);
      if (isFinite(s.payVolume) && s.payVolume >= 0) state.payVolume = s.payVolume;
    } catch (e) { /* ignore */ }
  }
  function saveSettings() {
    safeSet(STORAGE_SETTINGS, JSON.stringify({
      market: state.market, amountKRW: state.amountKRW, trades: state.trades,
      scenario: state.scenario, fxMode: state.fxMode, fxRate: state.fxRate,
      fxUserEdited: !!state.fxUserEdited,
      includeFx: state.includeFx, includeTax: state.includeTax,
      compareSort: state.compareSort, taxProfitUsd: state.taxProfitUsd,
      taxFxBuy: state.taxFxBuy, taxFxSell: state.taxFxSell, taxBuyUsd: state.taxBuyUsd, taxCostKRW: state.taxCostKRW,
      taxFxRate: state.taxFxSell, payVolume: state.payVolume
    }));
  }
  function loadReview() {
    var raw = safeGet(STORAGE_REVIEW);
    if (!raw) return [];
    try {
      var arr = JSON.parse(raw);
      if (!Array.isArray(arr)) return [];
      var out = [];
      for (var i = 0; i < arr.length; i++) out.push(C.sanitizeEntry(arr[i]));
      return out;
    } catch (e) { return []; }
  }
  function saveReview() {
    safeSet(STORAGE_REVIEW, JSON.stringify(state.reviewEntries));
    // Phase 14.1 — 마지막 백업 이후 변경 여부 판단용 변경 시각 (로컬 전용 · 서버 전송 없음)
    safeSet(REVIEW_CHANGED_KEY, new Date().toISOString());
  }
  function loadSpecs() {
    var raw = safeGet(STORAGE_SPECS);
    if (!raw) return [];
    try {
      var arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }
  function saveSpecs() {
    safeSet(STORAGE_SPECS, JSON.stringify(state.savedSpecs));
  }
  function loadCompound() {
    var raw = safeGet(STORAGE_COMPOUND);
    if (!raw) return;
    try {
      var s = JSON.parse(raw);
      var c = state.compound;
      if (!s || typeof s !== "object") return;
      if (isFinite(s.initial) && s.initial >= 0) c.initial = Math.min(s.initial, 1e15);
      if (isFinite(s.monthly) && s.monthly >= 0) c.monthly = Math.min(s.monthly, 1e15);
      if (isFinite(s.ratePct)) c.ratePct = Math.max(0, Math.min(30, s.ratePct));
      if (isFinite(s.years)) c.years = Math.round(Math.max(1, Math.min(40, s.years)));
      if (s.compounding === "monthly" || s.compounding === "annual") c.compounding = s.compounding;
      if (typeof s.reflectInflation === "boolean") c.reflectInflation = s.reflectInflation;
      if (isFinite(s.inflationPct)) c.inflationPct = Math.max(0, Math.min(10, s.inflationPct));
      if (typeof s.applyTax === "boolean") c.applyTax = s.applyTax;
    } catch (e) { /* ignore */ }
  }
  function saveCompound() {
    safeSet(STORAGE_COMPOUND, JSON.stringify(state.compound));
  }

  function cloneJSON(o) { return JSON.parse(JSON.stringify(o)); }

  function loadAvgDown() {
    var raw = safeGet(STORAGE_AVGDOWN);
    if (!raw) return;
    try {
      var s = JSON.parse(raw);
      if (!s || typeof s !== "object") return;
      var a = state.avgdown;
      if (C.AVGDOWN_PRESETS[s.market]) a.market = s.market;
      if (isFinite(s.feePct)) a.feePct = Math.max(0, Math.min(10, s.feePct));
      if (isFinite(s.taxPct)) a.taxPct = Math.max(0, Math.min(10, s.taxPct));
      if (typeof s.includeFee === "boolean") a.includeFee = s.includeFee;
      if (isFinite(s.avgPrice) && s.avgPrice >= 0) a.avgPrice = Math.min(1e9, s.avgPrice);
      if (isFinite(s.qty) && s.qty >= 0) a.qty = Math.min(1e12, s.qty);
      if (isFinite(s.currentPrice) && s.currentPrice >= 0) a.currentPrice = Math.min(1e9, s.currentPrice);
      if (isFinite(s.targetAvg) && s.targetAvg >= 0) a.targetAvg = Math.min(1e9, s.targetAvg);
      if (Array.isArray(s.buys)) {
        var buys = [];
        for (var i = 0; i < Math.min(C.AVGDOWN_MAX_BUYS, s.buys.length); i++) {
          var b = s.buys[i] || {};
          buys.push({
            price: isFinite(b.price) ? Math.max(0, Math.min(1e9, b.price)) : 0,
            qty: isFinite(b.qty) ? Math.max(0, Math.min(1e12, b.qty)) : 0
          });
        }
        if (buys.length) a.buys = buys;
      }
    } catch (e) { /* ignore */ }
  }
  function saveAvgDown() {
    safeSet(STORAGE_AVGDOWN, JSON.stringify(state.avgdown));
  }

  function loadDividend() {
    var raw = safeGet(STORAGE_DIVIDEND);
    if (!raw) return;
    try {
      var s = JSON.parse(raw);
      if (!s || typeof s !== "object") return;
      var d = state.dividend;
      if (isFinite(s.fxRate) && s.fxRate >= 1) d.fxRate = Math.min(100000, s.fxRate);
      if (isFinite(s.extraIncome) && s.extraIncome >= 0) d.extraIncome = Math.min(1e15, s.extraIncome);
      if (isFinite(s.targetMonthly) && s.targetMonthly >= 0) d.targetMonthly = Math.min(1e12, s.targetMonthly);
      if (Array.isArray(s.holdings) && s.holdings.length) {
        var list = [];
        for (var i = 0; i < Math.min(C.DIVIDEND_MAX_HOLDINGS, s.holdings.length); i++) {
          var h = s.holdings[i] || {};
          list.push({
            name: typeof h.name === "string" ? h.name.slice(0, 40) : "",
            kind: C.DIVIDEND_KINDS[h.kind] ? h.kind : "kr",
            principal: isFinite(h.principal) ? Math.max(0, Math.min(1e15, h.principal)) : 0,
            yieldPct: isFinite(h.yieldPct) ? Math.max(0, Math.min(50, h.yieldPct)) : 0,
            freq: C.DIVIDEND_FREQS[h.freq] ? h.freq : "quarterly",
            customRatePct: isFinite(h.customRatePct) ? Math.max(0, Math.min(100, h.customRatePct)) : 15.4
          });
        }
        if (list.length) d.holdings = list;
      }
    } catch (e) { /* ignore */ }
  }
  function saveDividend() {
    safeSet(STORAGE_DIVIDEND, JSON.stringify(state.dividend));
  }

  /* ---------------- tabs (Phase 6: 3×3 아이콘 메뉴 그리드) ---------------- */
  var TAB_IDS = ["cost", "compare", "tax", "review", "2027", "matching", "compound", "avgdown", "dividend"];
  // 탭 키 → 주소 해시: 기존 #2027 호환 유지, 5번 타일은 #event
  var TAB_HASH = { "cost": "cost", "compare": "compare", "tax": "tax", "review": "review", "2027": "event", "matching": "matching", "compound": "compound", "avgdown": "avgdown", "dividend": "dividend" };
  function tabFromHash(raw) {
    var h = String(raw || "").replace(/^#/, "").toLowerCase();
    if (h === "event") return "2027";
    if (TAB_IDS.indexOf(h) !== -1) return h;
    return null;
  }
  function hashForTab(tab) { return TAB_HASH[tab] || tab; }
  function scrollToEl(el, instant) {
    if (!el) return;
    var y = el.getBoundingClientRect().top + (window.pageYOffset || document.documentElement.scrollTop || 0) - 12;
    if (y < 0) y = 0;
    y = Math.round(y);
    if (instant) { try { window.scrollTo(0, y); } catch (e) { /* ignore */ } return; }
    try { window.scrollTo({ top: y, behavior: "smooth" }); } catch (e2) { try { window.scrollTo(0, y); } catch (e3) { /* ignore */ } }
  }
  function scrollToPanel(tab, instant) { scrollToEl($("panel-" + tab), instant); }
  function setTab(tab, opts) {
    if (TAB_IDS.indexOf(tab) === -1) tab = "cost";
    var prevTab = state.tab;
    state.tab = tab;
    if ((!opts || opts.track !== false) && prevTab !== tab) trackEvent("select_tab", { tab_id: tab });
    var buttons = document.querySelectorAll(".tab");
    for (var i = 0; i < buttons.length; i++) {
      var b = buttons[i];
      var on = b.dataset.tab === tab;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
      b.tabIndex = on ? 0 : -1;
    }
    for (var j = 0; j < TAB_IDS.length; j++) {
      var panel = $("panel-" + TAB_IDS[j]);
      if (panel) panel.hidden = TAB_IDS[j] !== tab;
    }
    var targetHash = "#" + hashForTab(tab);
    if (history.replaceState) {
      try { if (location.hash !== targetHash) history.replaceState(null, "", targetHash); } catch (e) { /* file:// */ }
    }
    // Phase 6: 타일·히어로 CTA 클릭 → 해당 패널 상단으로 부드럽게 스크롤
    if (opts && opts.scrollPanel) scrollToPanel(tab, !!opts.instant);
    // 이전 동작 호환: 맨 위로 이동 옵션
    if (opts && opts.scrollTop && window.scrollY > 120) {
      try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch (e5) { try { window.scrollTo(0, 0); } catch (e6) { /* ignore */ } }
    }
  }
  function updateTabsScrollHint() {
    var tabsEl = document.querySelector(".tabs");
    var navEl = document.querySelector(".tabs-nav");
    if (!tabsEl || !navEl) return;
    var can = tabsEl.scrollWidth > tabsEl.clientWidth + 1;
    navEl.classList.toggle("can-scroll", can);
    navEl.classList.toggle("is-scrolled-end", tabsEl.scrollLeft + tabsEl.clientWidth >= tabsEl.scrollWidth - 4);
  }
  function initTabs() {
    var buttons = document.querySelectorAll(".tab");
    for (var i = 0; i < buttons.length; i++) {
      (function (btn, idx) {
        btn.addEventListener("click", function () {
          setTab(btn.dataset.tab, { scrollPanel: true });
        });
        btn.addEventListener("keydown", function (ev) {
          var next = -1;
          if (ev.key === "ArrowRight") next = (idx + 1) % buttons.length;
          else if (ev.key === "ArrowLeft") next = (idx - 1 + buttons.length) % buttons.length;
          else if (ev.key === "Home") next = 0;
          else if (ev.key === "End") next = buttons.length - 1;
          if (next >= 0) {
            ev.preventDefault();
            buttons[next].focus();
            setTab(buttons[next].dataset.tab, { scrollPanel: true });
          }
        });
      })(buttons[i], i);
    }
    // 상단 띠배너 · 히어로 CTA · 브랜드 링크 (data-goto-tab)
    var jumpers = document.querySelectorAll("[data-goto-tab]");
    for (var k = 0; k < jumpers.length; k++) {
      (function (el) {
        el.addEventListener("click", function (ev) {
          ev.preventDefault();
          setTab(el.getAttribute("data-goto-tab") || "cost", { scrollPanel: true });
        });
      })(jumpers[k]);
    }
    // 모바일 우하단 FAB: 메뉴 그리드로 / 맨 위로 (첫 화면의 메뉴 타일을 가리지 않도록 스크롤 후 표시)
    var fabMenu = $("fab-menu"), fabTop = $("fab-top");
    var fabStack = document.querySelector(".fab-stack");
    function syncFab() {
      if (!fabStack) return;
      fabStack.classList.toggle("is-show", (window.pageYOffset || document.documentElement.scrollTop || 0) > 160);
    }
    window.addEventListener("scroll", syncFab, { passive: true });
    syncFab();
    if (fabMenu) fabMenu.addEventListener("click", function () { scrollToEl($("jm-menu") || $("jm-menu-title")); });
    if (fabTop) fabTop.addEventListener("click", function () {
      try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch (e7) { try { window.scrollTo(0, 0); } catch (e8) { /* ignore */ } }
    });
    var tabsEl = document.querySelector(".tabs");
    if (tabsEl) tabsEl.addEventListener("scroll", updateTabsScrollHint, { passive: true });
    window.addEventListener("resize", updateTabsScrollHint);
    var initial = tabFromHash(location.hash);
    setTab(initial || "cost", { track: false });
    if (initial) window.setTimeout(function () { scrollToPanel(initial, true); }, 40);
    updateTabsScrollHint();
    // 같은 페이지에서 해시만 바뀌는 이동(#compound · #avgdown · #dividend · #event · #2027)
    window.addEventListener("hashchange", function () {
      var h = tabFromHash(location.hash);
      if (h) setTab(h, { scrollPanel: true });
    });
  }

  /* =========================================================
   * 1. 실질 총비용 계산기
   * ========================================================= */
  function calcInput() {
    return {
      market: state.market,
      amountKRW: state.amountKRW,
      tradesPerMonth: state.trades,
      scenario: state.scenario,
      fxMode: state.fxMode,
      fxRate: state.fxRate,
      includeFx: state.includeFx,
      includeTax: state.includeTax
    };
  }

  function scenarioLabel(s) { return s === "base" ? "기본 요율" : "우대 적용"; }
  function marketLabel(m) { return m === "us" ? "미국주식" : "국내주식"; }

  function renderCalculator() {
    if (!data) return;
    var form = $("calc-form");
    if (form) form.dataset.market = state.market;

    // segmented controls + amount chips active state
    syncSeg("[data-market]", "market", state.market);
    syncSeg("[data-scenario]", "scenario", state.scenario);
    syncSeg("[data-fxmode]", "fxmode", state.fxMode);
    var amountChips = document.querySelectorAll("#calc-form .chip[data-amount]");
    for (var ac = 0; ac < amountChips.length; ac++) {
      amountChips[ac].classList.toggle("is-active", Number(amountChips[ac].dataset.amount) === state.amountKRW);
    }

    var input = calcInput();
    var results = C.evaluateAll(data, input);
    if (!results.length) return;

    // summary cards
    var summary = $("calc-summary");
    clear(summary);
    var cheapest = results[0];
    var priciest = results[results.length - 1];
    var spreadMonthly = priciest.monthly - cheapest.monthly;
    var cards = [
      { label: "1회 거래금액", value: won(state.amountKRW), sub: "월 " + state.trades + "회 왕복 기준" },
      { label: "가장 낮은 월 비용", value: won(cheapest.monthly), sub: cheapest.name + " · " + scenarioLabel(state.scenario) },
      { label: "최고 대비 차이", value: won(spreadMonthly), sub: "연 " + won(spreadMonthly * 12) + " 차이" },
      { label: "지금 조건", value: marketLabel(state.market), sub: state.market === "us"
        ? (state.fxMode === "offhours" ? "시간 외 환전" : "정규시간 환전") + " · 환율 " + comma(state.fxRate) + "원"
        : "매도 세금 " + (state.includeTax ? "포함" : "미포함") }
    ];
    for (var i = 0; i < cards.length; i++) {
      summary.appendChild(h("div", { class: "stat-card" }, [
        h("span", { class: "stat-label", text: cards[i].label }),
        h("b", { class: "stat-value", text: cards[i].value }),
        h("span", { class: "stat-sub", text: cards[i].sub })
      ]));
    }

    // chart subtitle + legend
    var sub = $("chart-sub");
    if (sub) {
      sub.textContent = "1회 " + comma(state.amountKRW) + "원 · 월 " + state.trades + "회 왕복 · " + marketLabel(state.market)
        + " · " + scenarioLabel(state.scenario)
        + (state.market === "us" ? " · " + (state.fxMode === "offhours" ? "시간 외" : "정규시간") + " 환전 · 환율 " + comma(state.fxRate) + "원" + (state.includeFx ? "" : " · 환전 미포함") : (state.includeTax ? "" : " · 매도세 미포함"));
    }

    var legend = $("chart-legend");
    clear(legend);
    var segDefs = state.market === "us"
      ? [
          { k: "fee", label: "위탁수수료", cls: "seg-fee" },
          { k: "sec", label: "SEC Fee", cls: "seg-sec" },
          { k: "fx", label: "환전 스프레드", cls: "seg-fx" },
          { k: "sub", label: "구독료", cls: "seg-sub" }
        ]
      : [
          { k: "fee", label: "위탁수수료", cls: "seg-fee" },
          { k: "related", label: "유관기관제비용", cls: "seg-related" },
          { k: "tax", label: "매도 세금(전 증권사 동일)", cls: "seg-tax" }
        ];
    for (var l = 0; l < segDefs.length; l++) {
      legend.appendChild(h("li", { class: "legend-item" }, [
        h("span", { class: "legend-dot " + segDefs[l].cls }),
        segDefs[l].label
      ]));
    }

    // chart hint (국내는 세금이 비중을 크게 차지해 읽기 힘들므로 안내)
    var chartHint = $("chart-hint");
    if (chartHint) {
      chartHint.textContent = state.market === "domestic"
        ? "매도 세금(0.20%)은 전 증권사 동일해서 막대의 대부분을 차지합니다. 수수료 차이만 보려면 ‘매도 세금 0.20% 포함’을 해제하세요. 우대 이벤트 4곳은 모두 유관기관제비용(0.0036396%)만 부담해 동일합니다."
        : "환전 스프레드는 매수·매도 각각 1회씩 반영했습니다. 미국주식에는 매도 세금이 없고 SEC Fee(0.00206%)만 붙습니다.";
    }

    // chart
    var chart = $("calc-chart");
    clear(chart);
    var max = Math.max.apply(null, results.map(function (r) { return r.monthly; })) || 1;
    var unit = state.trades;
    // Phase 12 — 미국주식 + 환전 포함 시 각 막대 아래에 정규시간 ↔ 시간 외·주말 1줄 비교 표시
    var fxCmp = (state.market === "us" && state.includeFx) ? C.sideBySideCompare(data, input, "fx") : null;
    var fxCmpById = {};
    if (fxCmp && fxCmp.active) {
      for (var fci = 0; fci < fxCmp.rows.length; fci++) fxCmpById[fxCmp.rows[fci].id] = fxCmp.rows[fci];
    }
    for (var r = 0; r < results.length; r++) {
      var res = results[r];
      var segs;
      if (state.market === "us") {
        segs = [
          { k: "fee", v: res.brokerFee * unit },
          { k: "sec", v: res.secFee * unit },
          { k: "fx", v: (res.fxBuy + res.fxSell) * unit },
          { k: "sub", v: res.subscription }
        ];
      } else {
        segs = [
          { k: "fee", v: res.brokerFee * unit },
          { k: "related", v: res.relatedFee * unit },
          { k: "tax", v: res.tax * unit }
        ];
      }
      var track = h("div", { class: "bar-track", role: "presentation" });
      for (var s = 0; s < segs.length; s++) {
        var w = (segs[s].v / max) * 100;
        if (w <= 0) continue;
        track.appendChild(h("div", {
          class: "bar-seg " + segs[s].k,
          style: { width: w.toFixed(3) + "%" },
          title: labelForSeg(segs[s].k, state.market) + " " + won(segs[s].v)
        }));
      }
      var barKids = [
        h("div", { class: "bar-head" }, [
          h("span", { class: "bar-rank", text: String(r + 1) }),
          h("span", { class: "bar-name", text: res.name + (res.subscription > 0 ? " (구독료 포함)" : "") }),
          h("span", { class: "bar-total", text: won(res.monthly) + " / 월" })
        ]),
        track
      ];
      if (fxCmpById[res.id]) {
        var fxRow = fxCmpById[res.id];
        barKids.push(h("div", {
          class: "bar-compare" + (Math.round(fxRow.diff) > 0 ? " is-up" : ""),
          "data-broker-id": fxRow.id,
          text: fxRow.line
        }));
      }
      chart.appendChild(h("div", { class: "bar-row" }, barKids));
    }

    // details
    var details = $("calc-details");
    clear(details);
    for (var d = 0; d < results.length; d++) {
      details.appendChild(buildBrokerDetail(results[d], d, input));
    }

    // Phase 11 — 구독료 손익분기 1줄 배지 (달고나랩 피드백)
    renderBreakevenBadge(input);

    // Phase 12 — 조건 나란히 비교 토글·힌트·비교 패널 (오늘의 생활노트 피드백)
    renderCompareModes(input);
  }

  /* Phase 12 — 조건 나란히 비교(오늘의 생활노트 피드백)
   * 기본 '현재만'은 Phase 11 화면 그대로. 미국주식이면 "밤·주말 환전 시 최대 +XX만 원 차이"
   * 힌트 배지를 띄우고, [정규 vs 시간 외] · [우대 vs 기본] 버튼을 누르면 증권사별 두 조건을
   * 나란히 놓은 카드(3열)를 렌더링한다. 국내주식은 환전 시간대 비교가 없어 fx 버튼을 비활성화한다. */
  function renderCompareModes(input) {
    var bar = $("calc-compare-bar");
    var panel = $("calc-compare-panel");
    var hint = $("calc-compare-hint");
    if (!bar || !panel) return;
    var isUs = state.market === "us";
    if (state.compareMode !== "fx" && state.compareMode !== "tier") state.compareMode = "current";
    if (!isUs && state.compareMode === "fx") state.compareMode = "current";

    var btns = bar.querySelectorAll("[data-compare-mode]");
    for (var i = 0; i < btns.length; i++) {
      var btn = btns[i];
      var mode = btn.getAttribute("data-compare-mode");
      var disabled = mode === "fx" && !isUs;
      btn.disabled = disabled;
      btn.classList.toggle("is-disabled", disabled);
      if (disabled) btn.setAttribute("title", "국내주식은 환전 시간대 비교가 없어 [우대 vs 기본]만 볼 수 있어요");
      else btn.removeAttribute("title");
      var on = !disabled && state.compareMode === mode;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    }

    var fx = isUs ? C.sideBySideCompare(data, input, "fx") : null;
    if (hint) {
      var showHint = state.compareMode === "current" && isUs && fx && fx.active && !!fx.hint;
      hint.hidden = !showHint;
      clear(hint);
      if (showHint) {
        hint.appendChild(h("span", { class: "ch-text", text: fx.hint }));
        hint.appendChild(h("span", { class: "ch-arrow", "aria-hidden": "true", text: "→" }));
      }
    }

    clear(panel);
    if (state.compareMode === "current") { panel.hidden = true; panel.removeAttribute("data-compare-panel"); return; }
    var cmp = C.sideBySideCompare(data, input, state.compareMode);
    if (!cmp.active) { panel.hidden = true; panel.removeAttribute("data-compare-panel"); return; }
    panel.hidden = false;
    panel.setAttribute("data-compare-panel", cmp.kind);
    panel.setAttribute("aria-label", cmp.kind === "fx" ? "정규시간 vs 시간 외·주말 나란히 비교" : "우대 적용 vs 기본 요율 나란히 비교");

    var subBits = [marketLabel(state.market)];
    if (cmp.kind === "fx") subBits.push(scenarioLabel(state.scenario));
    else subBits.push(state.fxMode === "offhours" ? "시간 외·주말 환전" : "정규시간 환전");
    subBits.push(comma(state.amountKRW) + "원 × 월 " + state.trades + "회 왕복");
    if (state.market === "us") {
      subBits.push("환전 스프레드 " + (state.includeFx ? "포함" : "미포함") + " · 환율 " + comma(state.fxRate) + "원/USD");
    } else {
      subBits.push("매도 세금 0.20% " + (state.includeTax ? "포함" : "미포함"));
    }
    panel.appendChild(h("div", { class: "cp-head" }, [
      h("h3", { text: cmp.kind === "fx" ? "⚖️ 정규시간 vs 시간 외·주말" : "⚖️ 우대 적용 vs 기본 요율" }),
      h("p", { class: "hint cp-sub", text: subBits.join(" · ") })
    ]));
    if (cmp.note) panel.appendChild(h("p", { class: "hint cp-note", text: cmp.note }));

    if (Math.round(cmp.maxDiff) > 0) {
      var maxRow = null;
      for (var x = 0; x < cmp.rows.length; x++) if (cmp.rows[x].isMax) { maxRow = cmp.rows[x]; break; }
      if (maxRow) {
        panel.appendChild(h("p", {
          class: "cp-top",
          text: "최대 차이: " + cmp.maxDiffName + " " + C.signedCompareWon(cmp.maxDiff) + " (" + maxRow.a.rankText + " → " + maxRow.b.rankText + ")"
        }));
      }
    }

    var list = h("div", { class: "compare-list", role: "list" });
    for (var r = 0; r < cmp.rows.length; r++) {
      var row = cmp.rows[r];
      var diffUp = Math.round(row.diff) > 0;
      list.appendChild(h("div", {
        class: "cmp-card" + (row.isMax ? " is-max" : ""),
        role: "listitem",
        "data-cmp-broker": row.id
      }, [
        h("div", { class: "cmp-card-head" }, [
          h("span", { class: "bar-rank", text: String(row.a.rank) }),
          h("b", { class: "cmp-name", text: row.name }),
          row.isMax ? h("span", { class: "cmp-max-tag", text: "최대 차이" }) : null
        ]),
        h("div", { class: "cmp-grid" }, [
          h("div", { class: "cmp-cell is-a" }, [
            h("span", { class: "cmp-cell-label", text: cmp.labelA }),
            h("b", { class: "cmp-cell-val", text: won(row.a.monthly) }),
            h("span", { class: "cmp-cell-sub", text: row.a.rankText })
          ]),
          h("div", { class: "cmp-cell is-b" }, [
            h("span", { class: "cmp-cell-label", text: cmp.labelB }),
            h("b", { class: "cmp-cell-val", text: won(row.b.monthly) }),
            h("span", { class: "cmp-cell-sub", text: row.b.rankText })
          ]),
          h("div", { class: "cmp-cell is-diff" }, [
            h("span", { class: "cmp-cell-label", text: "차이" }),
            h("b", { class: "cmp-cell-val " + (diffUp ? "is-up" : "is-zero"), text: C.signedCompareWon(row.diff) }),
            h("span", { class: "cmp-cell-sub", text: row.rankShift === 0 ? "순위 유지" : "순위 " + row.rankShiftText })
          ])
        ])
      ]));
    }
    panel.appendChild(list);
    panel.appendChild(h("p", {
      class: "hint cp-foot",
      text: "월 비용 기준 · 7곳 중 순위(동점은 공동 순위) · 차이 = " + cmp.labelB + " − " + cmp.labelA + " · 2027-01-01 공개 자료 기준 추정치"
    }));
  }

  /* 구독료가 있는 증권사(예: NH 나무 월 2,900원)와 구독료 0원 최저 비용 증권사를 비교해
   * 현재 조건의 월 거래액 손익분기를 계산한 1줄 문구를 결과 영역 상단에 표시한다. */
  function renderBreakevenBadge(input) {
    var el = $("calc-breakeven");
    if (!el) return;
    var be = C.subscriptionBreakeven(data, input);
    clear(el);
    if (!be.active || !be.message) {
      el.hidden = true;
      el.classList.remove("is-above", "is-below");
      return;
    }
    el.hidden = false;
    el.classList.toggle("is-above", !!be.aboveBreakeven);
    el.classList.toggle("is-below", !be.aboveBreakeven);
    el.appendChild(h("span", { class: "be-icon", "aria-hidden": "true", text: be.aboveBreakeven ? "✅" : "💡" }));
    el.appendChild(h("span", { class: "be-text", text: be.message }));
  }

  function labelForSeg(k, market) {
    if (k === "fee") return "위탁수수료";
    if (k === "related") return "유관기관제비용";
    if (k === "tax") return "매도 세금";
    if (k === "sec") return "SEC Fee";
    if (k === "fx") return "환전 스프레드";
    if (k === "sub") return "구독료";
    return k;
  }

  function findBroker(id) {
    var all = data.brokers.concat(data.reference_brokers || []);
    for (var i = 0; i < all.length; i++) if (all[i].id === id) return all[i];
    return null;
  }

  function buildBrokerDetail(result, rank, input) {
    var broker = findBroker(result.id);
    var scen = result.scenario;
    var isUs = result.market === "us";
    var rows = [];
    rows.push(["위탁수수료 (왕복)", won(result.brokerFee)]);

    if (!isUs) {
      rows.push(["유관기관제비용 (왕복)", result.relatedIncluded ? "수수료에 포함" : won(result.relatedFee)]);
      rows.push(["매도 세금 0.20% (매수·매도 동일 금액 기준)", input.includeTax ? won(result.tax) : "미포함"]);
    } else {
      rows.push(["SEC Fee (매도 0.00206%, 최소 $0.01)", won(result.secFee)]);
      rows.push(["환전 스프레드 · 매수", input.includeFx ? won(result.fxBuy) : "미포함"]);
      rows.push(["환전 스프레드 · 매도", input.includeFx ? won(result.fxSell) : "미포함"]);
    }
    rows.push(["구독료 (월)", result.subscription > 0 ? won(result.subscription) : "—"]);
    rows.push(["1회 왕복 합계", won(result.roundTrip)]);
    rows.push(["월간 합계", won(result.monthly)]);
    rows.push(["연간 합계", won(result.annual)]);

    var kv = h("dl", { class: "kv" });
    for (var i = 0; i < rows.length; i++) {
      kv.appendChild(h("div", { class: "kv-row" }, [
        h("dt", { text: rows[i][0] }),
        h("dd", { text: rows[i][1] })
      ]));
    }

    var body = h("div", { class: "bk-body" }, [kv]);

    var dom = broker.domestic[scen];
    var us = broker.us[scen];
    var fx = broker.fx[scen];
    var condList = h("ul", { class: "tight cond-list" });
    condList.appendChild(h("li", { text: "국내 " + (scen === "base" ? "기본" : "우대") + ": " + broker.domestic[scen === "base" ? "base_summary" : "event_summary"] + " — " + (scen === "base" ? (broker.domestic.event_condition || "") : broker.domestic.event_condition) }));
    condList.appendChild(h("li", { text: "미국 " + (scen === "base" ? "기본" : "우대") + ": " + broker.us[scen === "base" ? "base_summary" : "event_summary"] + (broker.us.event_condition && broker.us.event_condition !== "—" ? " — " + broker.us.event_condition : "") }));
    condList.appendChild(h("li", { text: "환전 " + (scen === "base" ? "기본" : "우대") + ": " + broker.fx[scen === "base" ? "base_summary" : "event_summary"] + " — " + broker.fx.condition }));
    body.appendChild(condList);

    var unv = [].concat(dom.unverified || [], us.unverified || [], fx.unverified || []);
    if (unv.length) {
      var u = h("ul", { class: "flag-list" });
      for (var k = 0; k < unv.length; k++) u.appendChild(h("li", { text: unv[k] }));
      body.appendChild(h("p", { class: "hint", text: "공식 앱 확인 필요 항목:" }));
      body.appendChild(u);
    }

    var links = h("p", { class: "bk-links" });
    for (var j = 0; j < broker.official_urls.length; j++) {
      links.appendChild(h("a", {
        href: broker.official_urls[j].url, target: "_blank", rel: "noopener noreferrer nofollow",
        text: broker.official_urls[j].label + " ↗"
      }));
      if (j < broker.official_urls.length - 1) links.appendChild(document.createTextNode(" · "));
    }
    body.appendChild(links);

    return h("details", { class: "bk-card", open: rank === 0 }, [
      h("summary", { class: "bk-summary" }, [
        h("span", { class: "bar-rank", text: String(rank + 1) }),
        h("span", { class: "bk-name", text: result.name }),
        h("span", { class: "bk-total", text: "월 " + won(result.monthly) }),
        h("span", { class: "bk-annual", text: "연 " + won(result.annual) })
      ]),
      body
    ]);
  }

  function syncSeg(selector, key, value) {
    var btns = document.querySelectorAll(selector);
    for (var i = 0; i < btns.length; i++) {
      var on = btns[i].dataset[key] === value;
      btns[i].classList.toggle("is-active", on);
      btns[i].setAttribute("aria-pressed", on ? "true" : "false");
    }
  }

  function initCalculator() {
    var form = $("calc-form");
    form.addEventListener("click", function (ev) {
      var t = ev.target;
      if (!t || !t.dataset) return;
      if (t.dataset.market) { state.market = t.dataset.market; saveSettings(); renderCalculator(); }
      else if (t.dataset.scenario) { state.scenario = t.dataset.scenario; saveSettings(); renderCalculator(); }
      else if (t.dataset.fxmode) { state.fxMode = t.dataset.fxmode; saveSettings(); renderCalculator(); }
      else if (t.dataset.amount) {
        state.amountKRW = Number(t.dataset.amount);
        $("in-amount").value = comma(state.amountKRW);
        saveSettings(); renderCalculator();
      }
    });

    var amountEl = $("in-amount");
    amountEl.value = comma(state.amountKRW);
    amountEl.addEventListener("input", function () {
      var v = parseDigits(amountEl.value);
      if (v > 0) { state.amountKRW = Math.min(v, 1e12); saveSettings(); renderCalculator(); }
    });
    amountEl.addEventListener("blur", function () {
      if (state.amountKRW > 0) amountEl.value = comma(state.amountKRW);
    });

    var tradesEl = $("in-trades");
    tradesEl.value = String(state.trades);
    tradesEl.addEventListener("input", function () {
      var v = Math.max(1, Math.min(500, Math.round(parseNumber(tradesEl.value) || 1)));
      state.trades = v; saveSettings(); renderCalculator();
    });
    tradesEl.addEventListener("blur", function () { tradesEl.value = String(state.trades); });

    var fxEl = $("in-fx");
    fxEl.value = String(state.fxRate);
    fxEl.addEventListener("input", function () {
      var v = Math.max(1, Math.min(100000, parseNumber(fxEl.value) || FX_DEFAULT));
      state.fxRate = v;
      state.fxUserEdited = true;
      saveSettings(); renderCalculator(); renderFxRefBars();
    });

    var fxInc = $("in-fxinclude");
    fxInc.checked = state.includeFx;
    fxInc.addEventListener("change", function () { state.includeFx = fxInc.checked; saveSettings(); renderCalculator(); });

    var taxInc = $("in-taxinclude");
    taxInc.checked = state.includeTax;
    taxInc.addEventListener("change", function () { state.includeTax = taxInc.checked; saveSettings(); renderCalculator(); });

    // Phase 12 — 조건 나란히 비교 토글([정규 vs 시간 외] · [우대 vs 기본] · [현재만]) + 힌트 배지 클릭
    var compareBar = $("calc-compare-bar");
    if (compareBar) {
      compareBar.addEventListener("click", function (ev) {
        var t = ev.target;
        while (t && t !== compareBar && !(t.getAttribute && t.getAttribute("data-compare-mode"))) t = t.parentNode;
        if (!t || t === compareBar || t.disabled) return;
        var mode = t.getAttribute("data-compare-mode");
        if (mode === "fx" && state.market !== "us") return;
        state.compareMode = (mode === "fx" || mode === "tier") ? mode : "current";
        renderCompareModes(calcInput());
      });
    }
    var compareHint = $("calc-compare-hint");
    if (compareHint) {
      compareHint.addEventListener("click", function () {
        if (state.market !== "us") return;
        state.compareMode = "fx";
        renderCompareModes(calcInput());
      });
    }
  }

  /* =========================================================
   * 2. 증권사 비교표
   * ========================================================= */
  function domPct(b, scen) {
    var c = b.domestic[scen];
    if (c.tiers && c.tiers.length) return c.tiers[0].rate;
    return (c.broker_fee_pct || 0) + (c.related_fee_pct || 0);
  }
  function usPct(b, scen) { return b.us[scen].fee_pct; }
  function fxCostPct(b, scen) {
    var f = b.fx[scen];
    if (f.mode === "krw_per_usd") return (f.regular.sell / FX_DEFAULT) * 100;
    var spread = f.spread_pct === undefined ? 1 : f.spread_pct;
    return spread * (1 - f.regular.sell / 100);
  }
  function sortValue(b, key) {
    if (key === "domestic_event") return domPct(b, "event");
    if (key === "domestic_base") return domPct(b, "base");
    if (key === "us_event") return usPct(b, "event");
    if (key === "us_base") return usPct(b, "base");
    if (key === "fx_event") return fxCostPct(b, "event");
    return 0;
  }

  function buildBadges(b) {
    var out = [];
    if (b.warning) out.push(h("span", { class: "tag tag-warn", text: b.warning }));
    if (b.domestic.recruit_ended_flag) out.push(h("span", { class: "tag tag-warn", text: "모집 종료(" + b.domestic.recruit_end + ") — 연장 확인 필요" }));
    return out;
  }

  function periodText(b) {
    var d = b.domestic;
    var parts = [];
    if (d.recruit_end) parts.push("모집 " + d.recruit_end);
    if (d.benefit_end) parts.push("우대 " + d.benefit_end);
    if (!parts.length) return "상시·별도 기간 없음";
    return parts.join(" / ");
  }

  function renderCompare() {
    if (!data) return;
    var all = data.brokers.concat(data.reference_brokers || []);
    var q = (state.compareQuery || "").trim().toLowerCase();
    var list = all.filter(function (b) {
      if (!q) return true;
      var hay = [b.name, b.short, b.app, b.domestic.base_summary, b.domestic.event_summary, b.us.base_summary, b.us.event_summary, b.fx.base_summary, b.fx.event_summary, b.domestic.event_condition].join(" ").toLowerCase();
      return hay.indexOf(q) !== -1;
    });
    var key = state.compareSort;
    list.sort(function (a, b) {
      if (key === "name") return a.name.localeCompare(b.name, "ko");
      var va = sortValue(a, key), vb = sortValue(b, key);
      if (va === vb) return a.name.localeCompare(b.name, "ko");
      return va - vb;
    });

    // ----- table -----
    var wrap = $("compare-table-wrap");
    clear(wrap);
    if (!list.length) {
      wrap.appendChild(h("p", { class: "hint", text: "검색 결과가 없습니다. 다른 검색어를 입력해 보세요." }));
    } else {
      var thead = h("thead", null, h("tr", null, [
        h("th", { scope: "col", text: "증권사 / 앱" }),
        h("th", { scope: "col", text: "국내 기본 (KRX)" }),
        h("th", { scope: "col", text: "국내 우대" }),
        h("th", { scope: "col", text: "미국 기본" }),
        h("th", { scope: "col", text: "미국 우대" }),
        h("th", { scope: "col", text: "USD 환전 (기본 → 우대)" }),
        h("th", { scope: "col", text: "모집 종료일 / 우대 종료일" }),
        h("th", { scope: "col", text: "공식 안내" })
      ]));
      var tbody = h("tbody");
      for (var i = 0; i < list.length; i++) {
        var b = list[i];
        var nameCell = h("th", { scope: "row", class: "cmp-name" }, [
          h("span", { class: "cmp-broker", text: b.name }),
          h("span", { class: "hint", text: b.app }),
          b.in_calculator === false ? h("span", { class: "tag tag-warn", text: "참고" }) : null
        ]);
        var links = h("div", { class: "cmp-links" });
        for (var u = 0; u < b.official_urls.length; u++) {
          links.appendChild(h("a", {
            href: b.official_urls[u].url, target: "_blank", rel: "noopener noreferrer nofollow",
            text: (u === 0 ? "공식 수수료 안내" : b.official_urls[u].label.replace(/ \(공식.*\)/, "").replace(/ \(.*공식.*\)/, "")) + " ↗"
          }));
        }
        tbody.appendChild(h("tr", { class: b.in_calculator === false ? "is-ref" : "" }, [
          nameCell,
          h("td", { text: b.domestic.base_summary }),
          h("td", null, [h("div", { text: b.domestic.event_summary }), h("div", { class: "hint", text: b.domestic.event_condition })]),
          h("td", { text: b.us.base_summary }),
          h("td", null, [h("div", { text: b.us.event_summary }), b.us.event_condition && b.us.event_condition !== "—" ? h("div", { class: "hint", text: b.us.event_condition }) : null]),
          h("td", null, [h("div", { text: "기본: " + b.fx.base_summary }), h("div", { text: "우대: " + b.fx.event_summary })]),
          h("td", { class: "cmp-period", text: periodText(b) }),
          h("td", null, links)
        ]));
      }
      wrap.appendChild(h("table", { class: "cmp-table" }, [thead, tbody]));
    }

    // ----- cards -----
    var cards = $("compare-cards");
    clear(cards);
    for (var c = 0; c < list.length; c++) {
      cards.appendChild(buildCompareCard(list[c]));
    }
  }

  function buildCompareCard(b) {
    var unv = [];
    var groups = [["국내", b.domestic.unverified], ["미국", b.us.unverified], ["환전", b.fx.unverified]];
    for (var g = 0; g < groups.length; g++) {
      var arr = groups[g][1] || [];
      for (var i = 0; i < arr.length; i++) unv.push("[" + groups[g][0] + "] " + arr[i]);
    }
    var srcList = h("ul", { class: "src-list" });
    for (var s = 0; s < b.sources.length; s++) {
      srcList.appendChild(h("li", null, [
        h("a", { href: b.sources[s].url, target: "_blank", rel: "noopener noreferrer nofollow", text: b.sources[s].label + " ↗" }),
        h("span", { class: "hint", text: " · 확인 " + b.sources[s].checked_on })
      ]));
    }
    var unvBlock = null;
    if (unv.length) {
      var ul = h("ul", { class: "flag-list" });
      for (var k = 0; k < unv.length; k++) ul.appendChild(h("li", { text: unv[k] }));
      unvBlock = h("div", { class: "unv-block" }, [
        h("span", { class: "tag tag-warn", text: "공식 앱 확인 필요" }),
        ul
      ]);
    }
    return h("article", { class: "card cmp-card" + (b.in_calculator === false ? " is-ref" : "") }, [
      h("div", { class: "card-head" }, [
        h("h4", { text: b.name + " · " + b.app }),
        h("div", { class: "badges" }, buildBadges(b))
      ]),
      h("dl", { class: "kv" }, [
        h("div", { class: "kv-row" }, [h("dt", { text: "국내 기본" }), h("dd", { text: b.domestic.base_summary })]),
        h("div", { class: "kv-row" }, [h("dt", { text: "국내 우대" }), h("dd", { text: b.domestic.event_summary + " — " + b.domestic.event_condition })]),
        h("div", { class: "kv-row" }, [h("dt", { text: "미국 기본" }), h("dd", { text: b.us.base_summary })]),
        h("div", { class: "kv-row" }, [h("dt", { text: "미국 우대" }), h("dd", { text: b.us.event_summary + (b.us.event_condition && b.us.event_condition !== "—" ? " — " + b.us.event_condition : "") })]),
        h("div", { class: "kv-row" }, [h("dt", { text: "USD 환전" }), h("dd", { text: "기본: " + b.fx.base_summary + " / 우대: " + b.fx.event_summary + " — " + b.fx.condition })]),
        h("div", { class: "kv-row" }, [h("dt", { text: "기간" }), h("dd", { text: periodText(b) })]),
        h("div", { class: "kv-row" }, [h("dt", { text: "메모" }), h("dd", { text: b.notes })])
      ]),
      unvBlock,
      srcList
    ]);
  }

  function initCompare() {
    var search = $("cmp-search");
    var sort = $("cmp-sort");
    sort.value = state.compareSort;
    search.addEventListener("input", function () { state.compareQuery = search.value; renderCompare(); });
    sort.addEventListener("change", function () { state.compareSort = sort.value; saveSettings(); renderCompare(); });
  }

  /* =========================================================
   * 2-1. 10초 스타일 증권사 진단 (Phase 6 — 아정당형 원탭 칩)
   * ========================================================= */
  var QUIZ_SCALES = {
    low: { label: "500만 이하", amountKRW: 1000000, trades: 2 },
    mid: { label: "500~3천만", amountKRW: 5000000, trades: 4 },
    high: { label: "3천만+", amountKRW: 10000000, trades: 6 }
  };
  var QUIZ_MARKETS = { domestic: "국내", us: "미국", mixed: "국내+미국 혼합" };
  var QUIZ_PRIORITIES = { cost: "총비용 최저", fx: "환전 우대", app: "앱 편의·소수점" };

  function quizBrokerUnverified(b, market) {
    var out = [];
    if (!b) return out;
    function push(arr) { if (arr && arr.length) for (var i = 0; i < arr.length; i++) if (out.indexOf(arr[i]) === -1) out.push(arr[i]); }
    if (market === "domestic" || market === "mixed") push(b.domestic && b.domestic.unverified);
    if (market === "us" || market === "mixed") push(b.us && b.us.unverified);
    push(b.fx && b.fx.unverified);
    return out;
  }

  function quizCompute() {
    var q = state.quiz;
    var sc = QUIZ_SCALES[q.scale] || QUIZ_SCALES.mid;
    var rows = [];
    if (!data || !data.brokers) return { rows: rows, scale: sc };
    var fxRate = FX_DEFAULT;
    for (var i = 0; i < data.brokers.length; i++) {
      var b = data.brokers[i];
      if (b.in_calculator === false) continue;
      var dom = null, us = null, total = 0;
      if (q.market === "domestic" || q.market === "mixed") {
        var tD = q.market === "mixed" ? Math.max(1, Math.round(sc.trades / 2)) : sc.trades;
        dom = C.evaluateBroker(b, { market: "domestic", amountKRW: sc.amountKRW, tradesPerMonth: tD, scenario: "event", includeTax: true, fxRate: fxRate });
        total += dom.monthly;
      }
      if (q.market === "us" || q.market === "mixed") {
        var tU = q.market === "mixed" ? Math.max(1, Math.round(sc.trades / 2)) : sc.trades;
        us = C.evaluateBroker(b, { market: "us", amountKRW: sc.amountKRW, tradesPerMonth: tU, scenario: "event", fxRate: fxRate, fxMode: "regular", includeFx: true });
        total += us.monthly;
      }
      // 환전 우대 참고: 같은 금액을 미국주식으로 1회 왕복 환전한다고 가정한 스프레드 실부담
      var fxRef = C.evaluateBroker(b, { market: "us", amountKRW: sc.amountKRW, tradesPerMonth: 0, scenario: "event", fxRate: fxRate, fxMode: "regular", includeFx: true });
      var fxCost = fxRef.fxBuy + fxRef.fxSell;
      var fxPct = sc.amountKRW > 0 ? (fxCost / sc.amountKRW) * 100 : 0;
      var fracText = JSON.stringify(b.us || {}) + JSON.stringify(b.domestic || {});
      rows.push({
        broker: b, dom: dom, us: us, total: total, fxRef: fxRef, fxCost: fxCost, fxPct: fxPct,
        frac: fracText.indexOf("소수점") !== -1
      });
    }
    var pr = q.priority;
    rows.sort(function (a, b2) {
      if (pr === "fx") {
        if (Math.abs(a.fxPct - b2.fxPct) > 0.00005) return a.fxPct - b2.fxPct;
        if (Math.abs(a.total - b2.total) > 0.01) return a.total - b2.total;
      } else if (pr === "app") {
        if (a.frac !== b2.frac) return a.frac ? -1 : 1;
        if (Math.abs(a.total - b2.total) > 0.01) return a.total - b2.total;
      } else {
        if (Math.abs(a.total - b2.total) > 0.01) return a.total - b2.total;
      }
      return a.broker.name.localeCompare(b2.broker.name, "ko");
    });
    return { rows: rows, scale: sc };
  }

  function quizBreakdown(row, market) {
    var parts = [];
    if (row.dom) {
      parts.push("국내 위탁·유관 " + won(row.dom.brokerFee + row.dom.relatedFee) + " + 매도세 " + won(row.dom.tax) + " · 1회 왕복 " + won(row.dom.roundTrip));
    }
    if (row.us) {
      parts.push("미국 수수료 " + won(row.us.brokerFee) + " + SEC " + won(row.us.secFee) + " + 환전 " + won(row.us.fxBuy + row.us.fxSell) + " · 1회 왕복 " + won(row.us.roundTrip));
    }
    if (row.dom && row.us) {
      parts.push("월 합산: 국내 " + won(row.dom.monthly) + " + 미국 " + won(row.us.monthly));
    }
    return parts.join(" / ");
  }

  function quizReason(row, rank, q, tieCount) {
    var b = row.broker;
    var tie = tieCount > 1 ? " · 동일 실부담 " + tieCount + "곳 공동" : "";
    if (q.priority === "fx") {
      var pct = row.fxPct.toFixed(3).replace(/0+$/, "").replace(/\.$/, "");
      return "미국주식 환전 왕복 실부담 약 " + pct + "% — " + b.fx.event_summary + " · 월 실부담 " + won(row.total) + tie;
    }
    if (q.priority === "app") {
      return (row.frac ? "공개 자료에서 소수점 매매 안내 확인 · " : "소수점 안내 미확인(앱 내 확인) · ") + "월 실부담 " + won(row.total) + " — 앱 편의·소수점 기준 " + rank + "순위" + tie;
    }
    return "월 실부담 " + won(row.total) + " — " + (q.market === "domestic" ? "국내" : q.market === "us" ? "미국" : "국내+미국 합산") + " 7곳 중 " + rank + "순위" + tie;
  }

  function quizAssumptionText(q, sc) {
    var half = Math.max(1, Math.round(sc.trades / 2));
    var base = "계산 가정: " + (QUIZ_MARKETS[q.market] || "국내") + " · 1회 거래금액 " + won(sc.amountKRW) + " · ";
    if (q.market === "mixed") base += "국내 월 " + half + "회 + 미국 월 " + half + "회 왕복 (월 약 " + won(sc.amountKRW * (half * 2)) + " 거래)";
    else base += "월 " + sc.trades + "회 왕복 (월 약 " + won(sc.amountKRW * sc.trades) + " 거래)";
    base += " · 우대 요율 적용 · 환율 " + comma(FX_DEFAULT) + "원/USD";
    if (q.market !== "us") base += " · 국내 매도세 0.20% 포함";
    if (q.priority === "fx") base += " · ‘환전 우대’는 미국주식 정규시간 환전 왕복 실부담 기준으로 정렬합니다.";
    if (q.priority === "app") base += " · ‘앱 편의’는 주관적이라 공개 자료의 ‘소수점’ 안내 여부와 월 실부담만으로 정렬합니다(앱 UI·체결 편의는 앱 내 확인).";
    return base;
  }

  function renderQuizCompare() {
    if (!data) return;
    var q = state.quiz;
    var res = quizCompute();
    state.lastQuizResult = res;
    // 칩 활성 표시
    var chips = document.querySelectorAll("#quiz-compare [data-quiz-market], #quiz-compare [data-quiz-scale], #quiz-compare [data-quiz-priority]");
    for (var c = 0; c < chips.length; c++) {
      var chip = chips[c];
      var on = (chip.dataset.quizMarket !== undefined && chip.dataset.quizMarket === q.market) ||
               (chip.dataset.quizScale !== undefined && chip.dataset.quizScale === q.scale) ||
               (chip.dataset.quizPriority !== undefined && chip.dataset.quizPriority === q.priority);
      chip.classList.toggle("is-active", on);
      chip.setAttribute("aria-pressed", on ? "true" : "false");
    }
    setText("quiz-assumption", quizAssumptionText(q, res.scale));
    var box = $("quiz-result");
    if (!box) return;
    clear(box);
    var top = res.rows.slice(0, 3);
    for (var i = 0; i < top.length; i++) {
      (function (row, rank) {
        var b = row.broker;
        var tieCount = 0;
        for (var t = 0; t < res.rows.length; t++) {
          var o = res.rows[t];
          if (q.priority === "fx" ? Math.abs(o.fxPct - row.fxPct) < 0.00005 : Math.abs(o.total - row.total) < 0.01) tieCount++;
        }
        var unv = quizBrokerUnverified(b, q.market);
        var links = h("div", { class: "quiz-rank-links" });
        var urls = b.official_urls || [];
        if (urls.length) {
          links.appendChild(h("a", { href: urls[0].url, target: "_blank", rel: "noopener noreferrer nofollow", text: "증권사 공식 안내 ↗" }));
        }
        if (unv.length) {
          links.appendChild(h("span", { class: "tag tag-warn", title: unv[0], text: "앱 내 확인 " + unv.length + "건" }));
        }
        var card = h("article", { class: "quiz-rank" + (rank === 1 ? " is-top1" : ""), "data-quiz-broker": b.id }, [
          h("span", { class: "quiz-rank-no", text: rank === 1 ? "TOP 1 · 최저 실부담" : "TOP " + rank }),
          h("h4", { class: "quiz-rank-name", text: b.name }),
          h("span", { class: "quiz-rank-app", text: b.app }),
          h("span", { class: "quiz-rank-cost" }, [won(row.total), " ", h("small", { text: "/ 월 (우대 적용)" })]),
          h("p", { class: "quiz-rank-reason", text: quizReason(row, rank, q, tieCount) }),
          h("p", { class: "quiz-rank-break", text: quizBreakdown(row, q.market) }),
          links
        ]);
        box.appendChild(card);
      })(top[i], i + 1);
    }
  }

  function initQuizCompare() {
    var card = $("quiz-compare");
    if (!card) return;
    card.addEventListener("click", function (ev) {
      var t = ev.target;
      while (t && t !== card && (!t.getAttribute || (!t.getAttribute("data-quiz-market") && !t.getAttribute("data-quiz-scale") && !t.getAttribute("data-quiz-priority")))) t = t.parentNode;
      if (!t || t === card) return;
      if (t.getAttribute("data-quiz-market")) state.quiz.market = t.getAttribute("data-quiz-market");
      if (t.getAttribute("data-quiz-scale")) state.quiz.scale = t.getAttribute("data-quiz-scale");
      if (t.getAttribute("data-quiz-priority")) state.quiz.priority = t.getAttribute("data-quiz-priority");
      renderQuizCompare();
    });
    renderQuizCompare();
  }

  /* =========================================================
   * 3. 양도소득세 계산기 (Phase 11 — 매수·매도 환율 분리 + 환차익 분해)
   * ========================================================= */
  function fxText(v) {
    var n = Number(v);
    if (!isFinite(n)) return "0";
    return n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  }
  function fmtUsdPlain(v) {
    var n = typeof v === "number" && isFinite(v) ? v : 0;
    return "$" + n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  }
  function signedWonText(v) {
    var n = Math.round(Number(v) || 0);
    return (n > 0 ? "+" : "") + won(v);
  }
  function taxCalcInput() {
    return {
      profitUsd: state.taxProfitUsd,
      fxBuy: state.taxFxBuy,
      fxSell: state.taxFxSell,
      buyUsd: state.taxBuyUsd,
      costKRW: state.taxCostKRW
    };
  }

  function renderTax() {
    var r = C.capitalGainsTax(taxCalcInput());
    var summary = $("tax-summary");
    clear(summary);
    var profitText = fmtUsdPlain(r.profitUsd);
    var card1Sub;
    if (r.buyUsd > 0) {
      card1Sub = "매도 " + fmtUsdPlain(r.sellUsd) + " × " + fxText(r.fxSell) + "원 − 매수 " + fmtUsdPlain(r.buyUsd) + " × " + fxText(r.fxBuy) + "원" + (r.costKRW > 0 ? " − 경비 " + won(r.costKRW) : "");
    } else {
      card1Sub = profitText + " × " + fxText(r.fxSell) + "원" + (r.costKRW > 0 ? " − 필요경비 " + won(r.costKRW) : "");
    }
    var cards = [
      { label: "원화 양도차익", value: won(r.profitKRW), sub: card1Sub },
      { label: "기본공제 적용", value: won(r.deductionUsed), sub: "연 250만 원 한도" },
      { label: "과세표준", value: won(r.taxable), sub: "양도차익 − 250만 원 (0 이상)" },
      { label: "추정 세액 (22%)", value: won(r.tax), sub: "국세 20% " + won(r.nationalTax) + " + 지방 " + won(r.localTax) },
      { label: "세후 손익", value: won(r.afterTaxKRW), sub: "원화 양도차익 − 추정 세액" },
      { label: "실효세율", value: pctText(r.effectiveRatePct, 2), sub: "추정 세액 ÷ 원화 양도차익" }
    ];
    for (var i = 0; i < cards.length; i++) {
      summary.appendChild(h("div", { class: "stat-card" }, [
        h("span", { class: "stat-label", text: cards[i].label }),
        h("b", { class: "stat-value", text: cards[i].value }),
        h("span", { class: "stat-sub", text: cards[i].sub })
      ]));
    }

    // 환차익 분해 — 순수 주가 손익(달러 기준) vs 환차익/환차손(환율 변동분)
    var fxRows = $("tax-fx-rows");
    if (fxRows) {
      clear(fxRows);
      var addRow = function (k, v, cls) {
        fxRows.appendChild(h("div", { class: "kv-row" + (cls ? " " + cls : "") }, [
          h("dt", { text: k }),
          h("dd", { text: v })
        ]));
      };
      addRow("순수 주가 손익(달러 기준)", profitText + " × 매도 환율 " + fxText(r.fxSell) + "원 = " + won(r.stockGainKRW));
      if (!r.hasBuyAmount) {
        addRow("환차익 · 환차손(환율 변동분)", "0원 — 취득가액(매수 금액)을 입력하면 환율 변동분까지 반영돼요");
      } else if (r.fxGainKRW >= 0) {
        addRow("환차익(환율 변동분)", "취득 " + fmtUsdPlain(r.buyUsd) + " × (매도 " + fxText(r.fxSell) + "원 − 매수 " + fxText(r.fxBuy) + "원) = " + signedWonText(r.fxGainKRW));
      } else {
        addRow("환차손(환율 변동분)", "취득 " + fmtUsdPlain(r.buyUsd) + " × (매도 " + fxText(r.fxSell) + "원 − 매수 " + fxText(r.fxBuy) + "원) = " + signedWonText(r.fxGainKRW));
      }
      if (r.costKRW > 0) addRow("필요경비 차감", "− " + won(r.costKRW));
      addRow("= 원화 양도차익", won(r.profitKRW), "is-total");
    }

    // 환율 차이 안내 (입력 폼 아래 1줄)
    var diffEl = $("tax-fx-diff");
    if (diffEl) {
      if (r.fxBuy === r.fxSell) {
        diffEl.textContent = "매수·매도 환율이 같아 단일 환율로 계산합니다 (차이 0원).";
      } else {
        diffEl.textContent = "환율 차이 " + fxText(Math.abs(r.fxSell - r.fxBuy)) + "원 — 매수 " + fxText(r.fxBuy) + "원 → 매도 " + fxText(r.fxSell) + "원" +
          (r.hasBuyAmount ? " · 환차" + (r.fxGainKRW >= 0 ? "익 " : "손 ") + signedWonText(r.fxGainKRW) : " · 취득가액을 입력하면 환차익까지 반영");
      }
    }

    var steps = $("tax-steps");
    clear(steps);
    var lines = [];
    if (r.buyUsd > 0) {
      lines.push(["원화 매도금액", "매도 " + fmtUsdPlain(r.sellUsd) + " × 매도 환율 " + fxText(r.fxSell) + "원 = " + won(r.proceedsKRW)]);
      lines.push(["원화 매수금액", "매수 " + fmtUsdPlain(r.buyUsd) + " × 매수 환율 " + fxText(r.fxBuy) + "원 = " + won(r.costBasisKRW)]);
      lines.push(["원화 양도차익", "매도 " + won(r.proceedsKRW) + " − 매수 " + won(r.costBasisKRW) + (r.costKRW > 0 ? " − 필요경비 " + won(r.costKRW) : "") + " = " + won(r.profitKRW)]);
      lines.push(["환차익 분해", "순수 주가 손익 " + profitText + " × " + fxText(r.fxSell) + "원 = " + won(r.stockGainKRW) + " · " + (r.fxGainKRW >= 0 ? "환차익 " : "환차손 ") + signedWonText(r.fxGainKRW)]);
    } else {
      lines.push(["연간 실현손익 합산", profitText + " × " + fxText(r.fxSell) + "원 = " + won(r.stockGainKRW) + (r.costKRW > 0 ? " − 필요경비 " + won(r.costKRW) + " = " + won(r.profitKRW) : "")]);
    }
    lines.push(["기본공제 250만 원 차감", "과세표준 = max(0, " + won(r.profitKRW) + " − 2,500,000) = " + won(r.taxable)]);
    lines.push(["세율 적용", "국세 20% = " + won(r.nationalTax) + " + 지방소득세 2% = " + won(r.localTax) + " → 합계 " + won(r.tax)]);
    lines.push(["결과", r.hasTax ? "추정 세액 " + won(r.tax) + " · 세후 약 " + won(r.afterTaxKRW) : (r.profitKRW <= 0 ? "손실(또는 0)이므로 양도소득세는 0원입니다. 같은 해 다른 해외주식 이익과 손익통산하세요." : "250만 원 공제 이하이므로 양도소득세는 0원입니다.")]);
    for (var s = 0; s < lines.length; s++) {
      steps.appendChild(h("li", null, h("div", { class: "steps-text" }, [
        h("b", { text: lines[s][0] }),
        h("span", { class: "steps-sub", text: lines[s][1] })
      ])));
    }
  }

  function initTax() {
    var profitEl = $("in-profit");
    var fxBuyEl = $("in-taxfx-buy");
    var fxSellEl = $("in-taxfx");
    var buyEl = $("in-taxbuy");
    var costEl = $("in-taxcost");
    var syncBtn = $("tax-fx-sync");
    function clampFx(v) { return Math.max(1, Math.min(100000, v || FX_DEFAULT)); }
    if (profitEl) profitEl.value = String(state.taxProfitUsd);
    if (fxBuyEl) fxBuyEl.value = String(state.taxFxBuy);
    if (fxSellEl) fxSellEl.value = String(state.taxFxSell);
    if (buyEl) buyEl.value = String(state.taxBuyUsd);
    if (costEl) costEl.value = String(state.taxCostKRW);
    if (profitEl) profitEl.addEventListener("input", function () {
      state.taxProfitUsd = parseNumber(profitEl.value); saveSettings(); renderTax();
    });
    if (fxBuyEl) fxBuyEl.addEventListener("input", function () {
      state.taxFxBuy = clampFx(parseNumber(fxBuyEl.value)); saveSettings(); renderTax();
    });
    if (fxSellEl) fxSellEl.addEventListener("input", function () {
      state.taxFxSell = clampFx(parseNumber(fxSellEl.value));
      state.fxUserEdited = true;
      saveSettings(); renderTax(); renderFxRefBars();
    });
    if (buyEl) buyEl.addEventListener("input", function () {
      state.taxBuyUsd = Math.max(0, Math.min(1e12, parseNumber(buyEl.value) || 0)); saveSettings(); renderTax();
    });
    if (costEl) costEl.addEventListener("input", function () {
      state.taxCostKRW = Math.max(0, Math.min(1e15, parseNumber(costEl.value) || 0)); saveSettings(); renderTax();
    });
    if (syncBtn) syncBtn.addEventListener("click", function () {
      state.taxFxBuy = state.taxFxSell;
      if (fxBuyEl) fxBuyEl.value = String(state.taxFxBuy);
      saveSettings(); renderTax();
    });
    var chips = document.querySelectorAll(".tax-form .chip");
    for (var i = 0; i < chips.length; i++) {
      (function (btn) {
        btn.addEventListener("click", function () {
          state.taxProfitUsd = Number(btn.dataset.profit);
          if (profitEl) profitEl.value = String(state.taxProfitUsd);
          saveSettings(); renderTax();
        });
      })(chips[i]);
    }
  }

  /* =========================================================
   * 4. 매매 원칙 복기 체크리스트 + 리딩 필터
   * ========================================================= */
  function backupStampText(iso) {
    var d = new Date(iso || "");
    if (!iso || isNaN(d.getTime())) return "";
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0")
      + " " + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
  }

  /** Phase 14.1 / v1.4.1 — 오라이버 피드백: 상단 '기기 옮기기 · 백업 안내' 배너의 정직한 상태 표시.
   *  localStorage(jm_backup_last_at · jm_review_changed_at)만 읽고 서버로 아무것도 보내지 않는다. */
  function renderReviewSyncHint() {
    var el = $("review-sync-status");
    if (!el) return;
    var count = state.reviewEntries.length;
    var lastAt = safeGet(BACKUP_LAST_KEY) || "";
    var changedAt = safeGet(REVIEW_CHANGED_KEY) || "";
    var lastStamp = backupStampText(lastAt);
    var hasBackup = !!lastStamp;
    var changed = hasBackup && !!changedAt && changedAt > lastAt;
    var text;
    if (!hasBackup) text = "저장된 복기 " + count + "건 · 아직 백업 전";
    else if (changed) text = "저장된 복기 " + count + "건 · 백업 이후 변경됨 (마지막 백업 " + lastStamp + ")";
    else text = "저장된 복기 " + count + "건 · 마지막 백업 " + lastStamp;
    el.textContent = text;
    el.setAttribute("data-state", !hasBackup ? "never" : (changed ? "changed" : "synced"));
  }

  function renderReviewStats() {
    var s = C.checklistStats(state.reviewEntries);
    var wrap = $("review-stats");
    clear(wrap);
    var cards = [
      { label: "누적 원칙 준수율", value: pctText(s.compliancePct, 1), sub: s.checksKept + " / " + s.checksTotal + " 체크" },
      { label: "진입 근거 확인", value: pctText(s.entryRulePct, 1), sub: "사전 규칙 충족 비율" },
      { label: "손절 원칙 준수", value: pctText(s.stopKeptPct, 1), sub: "손절선 이탈·연장 없음" },
      { label: "평균 감정 점수", value: s.count ? s.avgEmotion.toFixed(1) : "—", sub: "1 냉정 ~ 5 충동" },
      { label: "평균 계획 손익비", value: s.count ? "1 : " + s.avgRR.toFixed(2) : "—", sub: "주문 전 계획 기준" },
      { label: "기록 수", value: String(s.count), sub: "이 브라우저에만 저장" }
    ];
    for (var i = 0; i < cards.length; i++) {
      wrap.appendChild(h("div", { class: "stat-card" }, [
        h("span", { class: "stat-label", text: cards[i].label }),
        h("b", { class: "stat-value", text: cards[i].value }),
        h("span", { class: "stat-sub", text: cards[i].sub })
      ]));
    }
    renderReviewSyncHint();
  }

  function renderReviewTable() {
    var wrap = $("review-table-wrap");
    clear(wrap);
    var list = state.reviewEntries.slice().sort(function (a, b) {
      if (a.date === b.date) return 0;
      return a.date < b.date ? 1 : -1;
    });
    if (!list.length) {
      wrap.appendChild(h("p", { class: "hint", text: "아직 기록이 없습니다. 첫 복기를 남겨 보세요. (수익 금액은 기록하지 않습니다)" }));
      return;
    }
    var thead = h("thead", null, h("tr", null, [
      h("th", { scope: "col", text: "날짜" }),
      h("th", { scope: "col", text: "진입 근거" }),
      h("th", { scope: "col", text: "손절 원칙" }),
      h("th", { scope: "col", text: "감정" }),
      h("th", { scope: "col", text: "손익비" }),
      h("th", { scope: "col", text: "메모" }),
      h("th", { scope: "col", text: "삭제" })
    ]));
    var tbody = h("tbody");
    for (var i = 0; i < list.length; i++) {
      (function (e) {
        tbody.appendChild(h("tr", null, [
          h("td", { text: e.date || "—" }),
          h("td", null, h("span", { class: "yn " + (e.entryRule ? "is-yes" : "is-no"), text: e.entryRule ? "예" : "아니오" })),
          h("td", null, h("span", { class: "yn " + (e.stopKept ? "is-yes" : "is-no"), text: e.stopKept ? "예" : "아니오" })),
          h("td", { text: e.emotion + "/5 · " + C.emotionLabel(e.emotion) }),
          h("td", { class: "num", text: "1 : " + e.rr.toFixed(2) }),
          h("td", { class: "rv-note-cell" }, h("span", { class: "rv-note-text", text: e.note || "—" })),
          h("td", null, h("button", {
            type: "button", class: "btn btn-small btn-danger", text: "삭제",
            "aria-label": (e.date || "") + " 기록 삭제",
            onclick: function () { deleteReview(e.id); }
          }))
        ]));
      })(list[i]);
    }
    wrap.appendChild(h("table", { class: "rv-table" }, [thead, tbody]));
  }

  function deleteReview(id) {
    state.reviewEntries = state.reviewEntries.filter(function (x) { return x.id !== id; });
    saveReview(); renderReviewStats(); renderReviewTable();
    setMsg("rv-form-msg", "기록 1건을 삭제했습니다.");
  }

  var lastGate = { allowed: true, result: { status: "pass", flags: [] } };

  function updateFilterStatus(text) {
    var box = $("rv-filter");
    var submitBtn = $("rv-submit");
    clear(box);
    box.classList.remove("is-flagged", "is-pass");
    if (!text || !text.trim()) {
      lastGate = { allowed: true, result: F.check("") };
      submitBtn.disabled = false;
      box.appendChild(h("span", { class: "hint", text: "리딩·추천·외부 채널 유도 표현이 없으면 통과(pass)됩니다." }));
      return;
    }
    var res = F.check(text);
    lastGate = { allowed: res.status === "pass", result: res };
    if (res.status === "flagged") {
      box.classList.add("is-flagged");
      submitBtn.disabled = true;
      box.appendChild(h("span", { class: "badge-flag", text: "flagged · 저장 차단" }));
      box.appendChild(h("span", { class: "flag-reason", text: "탐지 사유: " + F.summarize(res) }));
      var ul = h("ul", { class: "flag-list" });
      for (var i = 0; i < res.flags.length; i++) {
        ul.appendChild(h("li", { text: res.flags[i].label + " — " + res.flags[i].matches.join(", ") }));
      }
      box.appendChild(ul);
    } else {
      box.classList.add("is-pass");
      submitBtn.disabled = false;
      box.appendChild(h("span", { class: "badge-pass", text: "pass · 저장 가능" }));
    }
  }

  function setMsg(id, text) {
    var el = $(id);
    if (el) el.textContent = text || "";
  }

  function initReview() {
    state.reviewEntries = loadReview();
    var dateEl = $("rv-date");
    var entryEl = $("rv-entry");
    var stopEl = $("rv-stop");
    var emotionEl = $("rv-emotion");
    var emotionOut = $("rv-emotion-out");
    var rrEl = $("rv-rr");
    var rrOut = $("rv-rr-out");
    var noteEl = $("rv-note");
    var form = $("review-form");

    dateEl.value = todayISO();

    function syncOutputs() {
      var e = Number(emotionEl.value);
      emotionOut.textContent = e + " · " + C.emotionLabel(e);
      var rr = parseNumber(rrEl.value);
      rrOut.textContent = isFinite(rr) ? rr.toFixed(1) : "0.0";
    }
    emotionEl.addEventListener("input", syncOutputs);
    rrEl.addEventListener("input", syncOutputs);
    syncOutputs();

    noteEl.addEventListener("input", function () { updateFilterStatus(noteEl.value); });
    updateFilterStatus("");

    $("rv-demo").addEventListener("click", function () {
      noteEl.value = "삼성전자 목표가 9만원, 오픈채팅으로 매수가 공유합니다. 수익 보장 100% 무료 리딩방 초대"; // flagged-demo (필터 시연용 의도적 금칙어)
      updateFilterStatus(noteEl.value);
      setMsg("rv-form-msg", "예시 문장이 flagged로 차단되었습니다. 문장을 지우면 다시 저장할 수 있습니다.");
    });

    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var note = noteEl.value || "";
      var gate = F.gate(note);
      if (!gate.allowed) {
        updateFilterStatus(note);
        setMsg("rv-form-msg", gate.message);
        return;
      }
      if (!dateEl.value) { setMsg("rv-form-msg", "날짜를 입력하세요."); dateEl.focus(); return; }
      var entry = C.sanitizeEntry({
        id: uid(),
        date: dateEl.value,
        entryRule: entryEl.checked,
        stopKept: stopEl.checked,
        emotion: Number(emotionEl.value),
        rr: parseNumber(rrEl.value),
        note: note.trim()
      });
      state.reviewEntries.push(entry);
      saveReview();
      renderReviewStats();
      renderReviewTable();
      entryEl.checked = false;
      stopEl.checked = false;
      emotionEl.value = "3";
      rrEl.value = "1.5";
      noteEl.value = "";
      syncOutputs();
      updateFilterStatus("");
      setMsg("rv-form-msg", "기록을 추가했습니다. (원칙 준수율 " + pctText(C.checklistStats(state.reviewEntries).compliancePct, 1) + ")");
    });

    $("rv-clear").addEventListener("click", function () {
      if (!state.reviewEntries.length) { setMsg("rv-form-msg", "비울 기록이 없습니다."); return; }
      if (window.confirm("저장된 복기 기록 " + state.reviewEntries.length + "건을 모두 삭제할까요? 되돌릴 수 없습니다.")) {
        state.reviewEntries = [];
        saveReview();
        renderReviewStats();
        renderReviewTable();
        setMsg("rv-form-msg", "모든 기록을 비웠습니다.");
      }
    });

    $("rv-copy").addEventListener("click", function () {
      var md = C.checklistToMarkdown(state.reviewEntries);
      copyText(md, function (ok) {
        if (ok) trackEvent("share_click", { action: "copy_result", tab_id: "review" });
        setMsg("rv-copy-msg", ok ? "마크다운을 클립보드에 복사했습니다." : "복사에 실패했습니다. 열린 창의 문장을 직접 선택해 복사해 주세요.");
      }, this);
    });

    renderReviewStats();
    renderReviewTable();
  }

  var copyToastTimer = null;
  function showCopyToast(ok) {
    var el = $("copy-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "copy-toast";
      el.className = "copy-toast";
      el.setAttribute("role", "status");
      el.setAttribute("aria-live", "polite");
      document.body.appendChild(el);
    }
    el.textContent = ok ? "복사 완료!" : "복사 실패 — 직접 복사해 주세요";
    el.classList.toggle("is-error", !ok);
    el.classList.add("is-show");
    if (copyToastTimer) clearTimeout(copyToastTimer);
    copyToastTimer = setTimeout(function () { el.classList.remove("is-show"); }, 2000);
  }
  function flashCopyButton(btn, ok) {
    if (!btn || !btn.dataset || btn.textContent === undefined) return;
    if (!btn.dataset.origLabel) btn.dataset.origLabel = btn.textContent;
    btn.textContent = ok ? "복사 완료 ✓" : "직접 복사 필요";
    btn.classList.toggle("is-copied", !!ok);
    if (btn.dataset.flashTimer) { try { clearTimeout(Number(btn.dataset.flashTimer)); } catch (e0) { /* ignore */ } }
    btn.dataset.flashTimer = String(setTimeout(function () {
      if (btn.dataset.origLabel) btn.textContent = btn.dataset.origLabel;
      btn.classList.remove("is-copied");
      delete btn.dataset.flashTimer;
    }, 2000));
  }
  function selectElText(el) {
    try {
      var range = document.createRange();
      range.selectNodeContents(el);
      var sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
    } catch (e) { /* ignore */ }
  }
  function showCopyFallback(text) {
    var old = $("copy-fallback");
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var ta = h("textarea", { id: "copy-fallback-text", class: "copy-fallback-text", readonly: true, "aria-label": "직접 복사용 텍스트" });
    ta.value = text;
    var box = h("div", { id: "copy-fallback", class: "copy-fallback", role: "dialog", "aria-modal": "true", "aria-label": "직접 복사" }, [
      h("div", { class: "copy-fallback-inner" }, [
        h("p", { class: "copy-fallback-title", text: "자동 복사가 차단되었습니다. 아래 텍스트를 길게 눌러 직접 복사해 주세요." }),
        ta,
        h("div", { class: "form-actions" }, h("button", {
          type: "button", class: "btn btn-small", text: "닫기",
          onclick: function () {
            var o = $("copy-fallback");
            if (o && o.parentNode) o.parentNode.removeChild(o);
          }
        }))
      ])
    ]);
    document.body.appendChild(box);
    try { ta.focus(); ta.select(); ta.setSelectionRange(0, ta.value.length); } catch (e) { /* ignore */ }
  }
  function copyText(text, cb, btn, selectEl) {
    var str = text === null || text === undefined ? "" : String(text);
    function finish(ok) {
      flashCopyButton(btn, ok);
      showCopyToast(ok);
      if (!ok) {
        if (selectEl) selectElText(selectEl);
        else showCopyFallback(str);
      }
      if (typeof cb === "function") cb(ok);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        navigator.clipboard.writeText(str).then(function () { finish(true); }, function () { finish(fallbackCopy(str)); });
        return;
      } catch (e) { /* fall through */ }
    }
    finish(fallbackCopy(str));
  }
  function fallbackCopy(text) {
    var ta = null;
    var ok = false;
    try {
      ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.top = "0";
      ta.style.left = "-9999px";
      ta.style.opacity = "0";
      ta.style.fontSize = "12pt";
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      try { ta.setSelectionRange(0, ta.value.length); } catch (e2) { /* ignore */ }
      ok = document.execCommand("copy");
    } catch (e) { ok = false; }
    if (ta && ta.parentNode) ta.parentNode.removeChild(ta);
    return !!ok;
  }

  /* =========================================================
   * 7. 복리·적립식 계산기
   * ========================================================= */
  function setText(id, text) {
    var el = $(id);
    if (el) el.textContent = text;
  }

  function syncCompoundChips() {
    var c = state.compound;
    var groups = [
      ["#compound-form .chip[data-initial]", "initial", c.initial],
      ["#compound-form .chip[data-monthly]", "monthly", c.monthly],
      ["#compound-form .chip[data-rate]", "rate", c.ratePct],
      ["#compound-form .chip[data-years]", "years", c.years]
    ];
    for (var g = 0; g < groups.length; g++) {
      var chips = document.querySelectorAll(groups[g][0]);
      for (var i = 0; i < chips.length; i++) {
        var on = Number(chips[i].dataset[groups[g][1]]) === Number(groups[g][2]);
        chips[i].classList.toggle("is-active", on);
        chips[i].setAttribute("aria-pressed", on ? "true" : "false");
      }
    }
  }

  function renderCompound() {
    var s = state.compound;
    var r = C.compoundGrowth({
      initial: s.initial, monthly: s.monthly, annualRatePct: s.ratePct, years: s.years,
      compounding: s.compounding, reflectInflation: s.reflectInflation,
      inflationPct: s.inflationPct, applyTax: s.applyTax
    });
    state.lastCompoundMarkdown = C.compoundToMarkdown(r);
    state.lastCompoundResult = r;

    syncCompoundChips();
    syncSeg("[data-compounding]", "compounding", s.compounding);

    // ----- KPI 4장 -----
    var summary = $("cp-summary");
    clear(summary);
    var modeText = r.compounding === "monthly" ? "월 복리" : "연 복리";
    var shownFinal = r.applyTax ? r.afterTaxBalance : r.finalBalance;
    var realSub = "연 물가 " + r.inflationPct.toFixed(1) + "% 가정 · 명목 대비 −" + r.realDropPct.toFixed(1) + "%" + (r.applyTax ? " · 세후 기준" : "");
    var cards = [
      {
        label: r.applyTax ? "최종 평가금액 (세후 추정)" : "최종 평가금액",
        value: won(shownFinal),
        sub: r.applyTax ? ("세전 " + won(r.finalBalance) + " − 양도세 " + won(r.tax)) : (modeText + " · " + r.years + "년 (" + r.months + "개월)")
      },
      {
        label: "총 납입 원금",
        value: won(r.totalPrincipal),
        sub: "초기 " + won(r.initial) + " + 월 " + won(r.monthly) + " × " + r.months + "개월"
      },
      {
        label: "누적 복리 수익",
        value: won(r.totalProfit),
        sub: "×" + r.multiple.toFixed(2) + " 배 · 수익률 +" + r.profitPct.toFixed(1) + "%" + (r.applyTax ? " · 세후 " + won(r.afterTaxProfit) : "")
      },
      r.reflectInflation
        ? { label: "물가 반영 실질가치", value: won(r.realValue), sub: realSub }
        : (r.applyTax
          ? { label: "양도세 차감 후 추정치", value: won(r.afterTaxBalance), sub: "세전 " + won(r.finalBalance) + " − 양도세 " + won(r.tax) + " · 물가 반영 꺼짐" }
          : { label: "실질가치 (물가 미반영)", value: won(r.finalBalance), sub: "물가 반영이 꺼져 있어 명목 평가금과 같습니다" })
    ];
    for (var i = 0; i < cards.length; i++) {
      summary.appendChild(h("div", { class: "stat-card" }, [
        h("span", { class: "stat-label", text: cards[i].label }),
        h("b", { class: "stat-value", text: cards[i].value }),
        h("span", { class: "stat-sub", text: cards[i].sub })
      ]));
    }

    // ----- 연도별 누적 막대 차트 (순수 HTML/CSS, 외부 라이브러리 0) -----
    var rows = r.rows;
    var maxBal = rows.length ? rows[rows.length - 1].balance : 0;
    var scaleMax = maxBal > 0 ? maxBal : 1;
    var chart = $("cp-chart");
    clear(chart);
    var bars = h("div", { class: "cp-bars" });
    for (var j = 0; j < rows.length; j++) {
      var row = rows[j];
      var pPct = (row.principal / scaleMax) * 100;
      var cH = row.profit > 0 ? Math.max((row.profit / scaleMax) * 100, 0.6) : 0;
      var col = h("div", {
        class: "cp-col",
        title: row.year + "년차 · 평가금 " + won(row.balance) + " (원금 " + won(row.principal) + " + 복리 수익 " + won(row.profit) + (r.reflectInflation ? " · 실질 " + won(row.realValue) : "") + ")"
      }, [
        h("i", { class: "cp-seg cp-principal", style: { height: pPct.toFixed(2) + "%" } }),
        h("i", { class: "cp-seg cp-profit", style: { height: cH.toFixed(2) + "%" } })
      ]);
      if (r.reflectInflation) {
        col.appendChild(h("i", { class: "cp-real-dot", style: { bottom: ((row.realValue / scaleMax) * 100).toFixed(2) + "%" } }));
      }
      bars.appendChild(col);
    }
    chart.appendChild(bars);
    var step = r.years <= 10 ? 1 : r.years <= 20 ? 2 : r.years <= 30 ? 5 : 10;
    var axis = h("div", { class: "cp-axis", "aria-hidden": "true" });
    for (var y = 1; y <= r.years; y++) {
      var showLbl = (y === 1) || (y % step === 0) || (y === r.years);
      axis.appendChild(h("span", { class: "cp-axis-cell", text: showLbl ? y + "년" : "" }));
    }
    chart.appendChild(axis);
    setText("cp-chart-sub", maxBal > 0
      ? "최대 " + won(maxBal) + " (" + r.years + "년차) · 아래(원금) + 위(복리 수익) 누적" + (r.reflectInflation ? " · 점 = 실질가치" : "")
      : "초기 투자금과 적립금이 모두 0원이라 표시할 막대가 없습니다.");
    var chartEl = $("cp-chart");
    if (chartEl) chartEl.setAttribute("aria-label", r.years + "년 동안의 연도별 누적 원금과 복리 수익 막대 차트. " + (maxBal > 0 ? "최종 " + won(maxBal) + "." : ""));
    var legendReal = document.querySelector("#cp-legend .cp-legend-real");
    if (legendReal) legendReal.style.display = r.reflectInflation ? "" : "none";

    // ----- 핵심 마일스톤 4장 -----
    var ms = $("cp-milestones");
    clear(ms);
    var m72 = r.rule72Years !== null ? "약 " + r.rule72Years.toFixed(1) + "년" : "—";
    var crossText, crossSub;
    if (r.crossingYear !== null) {
      var crow = r.rows[r.crossingYear - 1];
      crossText = r.crossingYear + "년차";
      crossSub = "누적 수익 " + won(crow.profit) + " ≥ 누적 원금 " + won(crow.principal);
    } else {
      crossText = "기간 내 미도달";
      crossSub = "적립식은 원금이 계속 커져 추월이 늦습니다 · " + r.years + "년까지";
    }
    var tiles = [
      { label: "72법칙 · 원금 2배", value: m72, sub: r.annualRatePct > 0 ? "72 ÷ " + r.annualRatePct.toFixed(1) + "% (고정 원금·복리 가정)" : "수익률 0%면 2배가 되지 않습니다" },
      { label: "복리 수익 > 원금 시점", value: crossText, sub: crossSub },
      { label: r.years + "년차 한 해 복리 수익", value: won(r.lastYearInterest), sub: r.firstYearInterest > 0 ? "1년차 이자 " + won(r.firstYearInterest) + " 대비 " + (r.lastYearInterest / r.firstYearInterest).toFixed(1) + "배" : "1년차 이자 0원" },
      {
        label: "실질 수익 (물가 반영)",
        value: (r.realProfit < 0 ? "−" : "+") + won(Math.abs(r.realProfit)),
        sub: r.reflectInflation ? ("실질가치 − 납입 원금" + (r.applyTax ? " (세후 기준)" : "")) : "물가 반영 꺼짐 · 명목 수익과 같음"
      }
    ];
    for (var t = 0; t < tiles.length; t++) {
      ms.appendChild(h("div", { class: "stat-card cp-mile" }, [
        h("span", { class: "stat-label", text: tiles[t].label }),
        h("b", { class: "stat-value cp-mile-value", text: tiles[t].value }),
        h("span", { class: "stat-sub", text: tiles[t].sub })
      ]));
    }

    // ----- 연도별 상세 표 -----
    var wrap = $("cp-table-wrap");
    clear(wrap);
    var thead = h("thead", null, h("tr", null, [
      h("th", { scope: "col", text: "연차" }),
      h("th", { scope: "col", class: "num", text: "누적 원금" }),
      h("th", { scope: "col", class: "num", text: "연 수익(이자)" }),
      h("th", { scope: "col", class: "num", text: "총 평가금" }),
      h("th", { scope: "col", class: "num", text: "실질가치" }),
      h("th", { scope: "col", class: "num", text: "수익 비중" })
    ]));
    var tbody = h("tbody");
    for (var k = 0; k < rows.length; k++) {
      var tr = rows[k];
      var cells = [
        h("th", { scope: "row", class: "num", text: tr.year + "년차" }),
        h("td", { class: "num", text: won(tr.principal) }),
        h("td", { class: "num", text: won(tr.yearInterest) }),
        h("td", { class: "num", text: won(tr.balance) }),
        h("td", { class: "num", text: won(tr.realValue) }),
        h("td", { class: "num", text: tr.profitSharePct.toFixed(1) + "%" })
      ];
      tbody.appendChild(h("tr", k === rows.length - 1 ? { class: "cp-row-final" } : null, cells));
    }
    wrap.appendChild(h("table", { class: "cp-table" }, [thead, tbody]));
    setText("cp-table-summary", "연도별 상세 표 · " + r.years + "개년 (연차·누적 원금·연 수익·총 평가금·실질가치·수익 비중)");
    var fold = $("cp-table-fold");
    if (fold && state.compoundFoldYears !== r.years) {
      state.compoundFoldYears = r.years;
      fold.open = r.years <= 10;
    }
    var note = r.reflectInflation
      ? "실질가치 = 평가금 ÷ (1 + " + r.inflationPct.toFixed(1) + "%)^연차. 표의 평가금·실질가치는 세전 기준"
      : "물가 반영이 꺼져 있어 실질가치 = 명목 평가금입니다. 표는 세전 기준";
    if (r.applyTax) note += "이며, 양도세 간이 차감(" + won(r.tax) + ")은 위 최종 평가금액에만 반영";
    setText("cp-table-note", note + " · 수익 비중 = 누적 복리 수익 ÷ 총 평가금");
  }

  function initCompound() {
    var form = $("compound-form");
    if (!form) return;
    var s = state.compound;
    var initialEl = $("cp-initial"), monthlyEl = $("cp-monthly"), rateEl = $("cp-rate"), yearsEl = $("cp-years"), inflEl = $("cp-infl");
    var inflToggle = $("cp-infl-toggle"), taxToggle = $("cp-tax-toggle");

    function syncInputs() {
      initialEl.value = comma(s.initial);
      monthlyEl.value = comma(s.monthly);
      rateEl.value = String(s.ratePct);
      yearsEl.value = String(s.years);
      inflEl.value = String(s.inflationPct);
      inflEl.disabled = !s.reflectInflation;
      inflToggle.checked = s.reflectInflation;
      taxToggle.checked = s.applyTax;
    }

    form.addEventListener("click", function (ev) {
      var t = ev.target;
      if (!t || !t.dataset) return;
      if (t.dataset.initial !== undefined) {
        s.initial = Number(t.dataset.initial); initialEl.value = comma(s.initial);
      } else if (t.dataset.monthly !== undefined) {
        s.monthly = Number(t.dataset.monthly); monthlyEl.value = comma(s.monthly);
      } else if (t.dataset.rate !== undefined) {
        s.ratePct = Number(t.dataset.rate); rateEl.value = String(s.ratePct);
      } else if (t.dataset.years !== undefined) {
        s.years = Number(t.dataset.years); yearsEl.value = String(s.years);
      } else if (t.dataset.compounding) {
        s.compounding = t.dataset.compounding === "annual" ? "annual" : "monthly";
      } else {
        return;
      }
      saveCompound();
      renderCompound();
    });

    initialEl.addEventListener("input", function () {
      s.initial = Math.min(parseDigits(initialEl.value), 1e12);
      saveCompound(); renderCompound();
    });
    initialEl.addEventListener("blur", function () { initialEl.value = comma(s.initial); });

    monthlyEl.addEventListener("input", function () {
      s.monthly = Math.min(parseDigits(monthlyEl.value), 1e12);
      saveCompound(); renderCompound();
    });
    monthlyEl.addEventListener("blur", function () { monthlyEl.value = comma(s.monthly); });

    rateEl.addEventListener("input", function () {
      var v = parseNumber(rateEl.value);
      if (rateEl.value === "" || !isFinite(v)) return;
      s.ratePct = Math.max(0, Math.min(30, v));
      saveCompound(); renderCompound();
    });
    rateEl.addEventListener("blur", function () { rateEl.value = String(s.ratePct); });

    yearsEl.addEventListener("input", function () {
      var v = parseNumber(yearsEl.value);
      if (yearsEl.value === "" || !isFinite(v)) return;
      s.years = Math.round(Math.max(1, Math.min(40, v)));
      saveCompound(); renderCompound();
    });
    yearsEl.addEventListener("blur", function () { yearsEl.value = String(s.years); });

    inflEl.addEventListener("input", function () {
      var v = parseNumber(inflEl.value);
      if (inflEl.value === "" || !isFinite(v)) return;
      s.inflationPct = Math.max(0, Math.min(10, v));
      saveCompound(); renderCompound();
    });
    inflEl.addEventListener("blur", function () { inflEl.value = String(s.inflationPct); });

    inflToggle.addEventListener("change", function () {
      s.reflectInflation = inflToggle.checked;
      inflEl.disabled = !s.reflectInflation;
      saveCompound(); renderCompound();
    });
    taxToggle.addEventListener("change", function () {
      s.applyTax = taxToggle.checked;
      saveCompound(); renderCompound();
    });

    var resetBtn = $("cp-reset");
    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        s.initial = COMPOUND_DEFAULTS.initial; s.monthly = COMPOUND_DEFAULTS.monthly;
        s.ratePct = COMPOUND_DEFAULTS.ratePct; s.years = COMPOUND_DEFAULTS.years;
        s.compounding = COMPOUND_DEFAULTS.compounding; s.reflectInflation = COMPOUND_DEFAULTS.reflectInflation;
        s.inflationPct = COMPOUND_DEFAULTS.inflationPct; s.applyTax = COMPOUND_DEFAULTS.applyTax;
        syncInputs();
        saveCompound(); renderCompound();
        setMsg("cp-copy-msg", "기본 가정치(1,000만 원 · 월 50만 원 · 연 7% · 10년 · 월 복리)로 되돌렸습니다.");
      });
    }

    var copyBtn = $("cp-copy");
    if (copyBtn) {
      copyBtn.addEventListener("click", function () {
        copyText(state.lastCompoundMarkdown, function (ok) {
          if (ok) trackEvent("share_click", { action: "copy_result", tab_id: "compound" });
          setMsg("cp-copy-msg", ok ? "결과를 마크다운으로 클립보드에 복사했습니다." : "복사에 실패했습니다. 브라우저 클립보드 권한을 확인하세요.");
        }, this);
      });
    }

    syncInputs();
    renderCompound();
  }

  /* =========================================================
   * 8. 물타기·평단가 계산기
   * ========================================================= */
  function fmtSignedPct(v, digits) {
    if (v === null || v === undefined || !isFinite(v)) return "—";
    var d = digits === undefined ? 2 : digits;
    return (v > 0 ? "+" : "") + Number(v).toFixed(d) + "%";
  }

  function avgDownInput() {
    var a = state.avgdown;
    return {
      market: a.market, feePct: a.feePct, taxPct: a.taxPct, includeFee: a.includeFee,
      avgPrice: a.avgPrice, qty: a.qty, buys: a.buys,
      currentPrice: a.currentPrice, targetAvg: a.targetAvg
    };
  }

  function buildBuyRows() {
    var wrap = $("ad-buys");
    if (!wrap) return;
    clear(wrap);
    var a = state.avgdown;
    for (var i = 0; i < a.buys.length; i++) {
      (function (idx) {
        var b = a.buys[idx];
        var removeBtn = h("button", { type: "button", class: "btn btn-small ad-buy-remove", dataset: { index: String(idx) }, "aria-label": (idx + 1) + "차 추가 매수 삭제", text: "✕" });
        if (a.buys.length <= 1) removeBtn.disabled = true;
        wrap.appendChild(h("div", { class: "ad-buy-row", dataset: { index: String(idx) } }, [
          h("span", { class: "ad-buy-no", text: (idx + 1) + "차" }),
          h("div", { class: "field" }, [
            h("label", { for: "ad-buy-price-" + idx, text: "단가" }),
            h("input", { id: "ad-buy-price-" + idx, class: "ad-buy-price", type: "number", step: "any", min: "0", inputmode: "decimal", value: String(b.price), "aria-label": (idx + 1) + "차 추가 매수 단가" })
          ]),
          h("div", { class: "field" }, [
            h("label", { for: "ad-buy-qty-" + idx, text: "수량" }),
            h("input", { id: "ad-buy-qty-" + idx, class: "ad-buy-qty", type: "number", step: "any", min: "0", inputmode: "decimal", value: String(b.qty), "aria-label": (idx + 1) + "차 추가 매수 수량" })
          ]),
          removeBtn
        ]));
      })(i);
    }
    var addBtn = $("ad-add-buy");
    if (addBtn) {
      var max = C.AVGDOWN_MAX_BUYS;
      addBtn.disabled = a.buys.length >= max;
      addBtn.textContent = a.buys.length >= max ? "최대 " + max + "회차" : "+ 차수 추가 (" + a.buys.length + "/" + max + ")";
    }
  }

  function resetAvgDown() {
    var d = C.AVGDOWN_DEFAULTS;
    var a = state.avgdown;
    a.market = d.market; a.feePct = d.feePct; a.taxPct = d.taxPct; a.includeFee = d.includeFee;
    a.avgPrice = d.avgPrice; a.qty = d.qty; a.buys = cloneJSON(d.buys);
    a.currentPrice = d.currentPrice; a.targetAvg = d.targetAvg;
  }

  function syncAvgDownInputs() {
    var a = state.avgdown;
    var avgEl = $("ad-avg"), qtyEl = $("ad-qty"), feeEl = $("ad-fee"), taxEl = $("ad-tax"), curEl = $("ad-current"), tgtEl = $("ad-target");
    if (avgEl) avgEl.value = String(a.avgPrice);
    if (qtyEl) qtyEl.value = String(a.qty);
    if (feeEl) feeEl.value = String(a.feePct);
    if (taxEl) taxEl.value = String(a.taxPct);
    if (curEl) curEl.value = a.currentPrice > 0 ? String(a.currentPrice) : "";
    if (tgtEl) tgtEl.value = a.targetAvg > 0 ? String(a.targetAvg) : "";
    var includeEl = $("ad-include-fee");
    if (includeEl) includeEl.checked = a.includeFee;
    buildBuyRows();
  }

  function renderAvgDown() {
    var a = state.avgdown;
    var r = C.avgDownCalc(avgDownInput());
    state.lastAvgDownMarkdown = C.avgDownToMarkdown(r);
    state.lastAvgDownResult = r;
    var cur = r.currency;
    var price = function (v) { return C.formatPrice(v, cur); };
    var money = function (v) { return cur === "USD" ? C.formatUSD(v) : C.formatKRW(v); };

    var chips = document.querySelectorAll("#avgdown-form [data-ad-market]");
    for (var i = 0; i < chips.length; i++) {
      var on = chips[i].dataset.adMarket === a.market;
      chips[i].classList.toggle("is-active", on);
      chips[i].setAttribute("aria-pressed", on ? "true" : "false");
    }
    setText("ad-rate-note", r.marketNote);
    setText("ad-avg-label", cur === "USD" ? "기존 평균 단가 ($)" : "기존 평균 단가 (원)");
    setText("ad-current-label", cur === "USD" ? "현재가 ($, 선택)" : "현재가 (원, 선택)");
    setText("ad-target-label", cur === "USD" ? "목표 평단가 ($, 선택)" : "목표 평단가 (원, 선택)");
    var srcText = r.currentPriceSource === "input" ? "입력한 현재가" : r.currentPriceSource === "lastBuy" ? "마지막 추가 매수 단가" : r.currentPriceSource === "avgPrice" ? "기존 평균단가" : "—";
    setText("ad-current-hint", r.currentPrice > 0
      ? "현재가로 " + price(r.currentPrice) + " 사용 중 (" + srcText + "). 칸을 비우면 마지막 추가 매수 단가를 사용합니다."
      : "평균 단가·추가 매수 단가·현재가를 입력하면 손익률을 계산합니다.");

    // ----- KPI 4장 -----
    var summary = $("ad-summary");
    clear(summary);
    var cards = [
      { label: "새 평균단가 (수수료 제외)", value: price(r.newAvg),
        sub: r.totalQty > 0 ? "기존 " + price(r.avgPrice) + " 대비 " + fmtSignedPct(r.avgChangePct) + " · 총 " + C.formatQty(r.totalQty) + "주" : "평균 단가와 수량을 입력하세요" },
      { label: "실질 본전가 (수수료·세금 반영)", value: price(r.breakevenPrice),
        sub: r.includeFee ? "편도 " + r.feePct + "% + 매도세 " + r.taxPct + "% → 순수 평단 대비 " + fmtSignedPct(r.breakevenUpliftPct) : "수수료·세금 미반영 — 순수 평단과 동일" },
      { label: "현재가 기준 손익률", value: r.currentPrice > 0 ? fmtSignedPct(r.returnPct) : "—",
        sub: r.currentPrice > 0 ? "현재가 " + price(r.currentPrice) + " · 평가손익 " + money(r.pnlAmount) + " · 평가금 " + money(r.evalAmount) : "현재가를 입력하거나 추가 매수 단가를 넣으세요",
        tone: r.currentPrice > 0 ? (r.returnPct > 0 ? "up" : (r.returnPct < 0 ? "down" : "")) : "" },
      { label: "본전 회복 필요 상승률", value: r.currentPrice > 0 ? (r.recoverToBreakevenPct <= 0 ? "회복 완료" : fmtSignedPct(r.recoverToBreakevenPct)) : "—",
        sub: r.currentPrice > 0
          ? (r.recoverToBreakevenPct <= 0
            ? "현재가가 실질 본전가 이상(" + fmtSignedPct(r.recoverToBreakevenPct) + ") · 순수 평단까지 " + fmtSignedPct(r.recoverToAvgPct)
            : "현재가 → 실질 본전가 · 순수 평단까지 " + fmtSignedPct(r.recoverToAvgPct) + " · 하락폭 −" + r.dropPct.toFixed(2) + "% (비대칭" + (r.asymmetryRatio !== null ? " ×" + r.asymmetryRatio.toFixed(2) : "") + ")")
          : "현재가를 입력하세요" }
    ];
    for (var c = 0; c < cards.length; c++) {
      var valClass = "stat-value" + (cards[c].tone === "up" ? " ad-tone-up" : cards[c].tone === "down" ? " ad-tone-down" : "");
      summary.appendChild(h("div", { class: "stat-card" }, [
        h("span", { class: "stat-label", text: cards[c].label }),
        h("b", { class: valClass, text: cards[c].value }),
        h("span", { class: "stat-sub", text: cards[c].sub })
      ]));
    }

    // ----- 평단 위치 맵 -----
    var rangeEl = $("ad-range");
    clear(rangeEl);
    var legendEl = $("ad-range-legend");
    clear(legendEl);
    var span = r.maxPrice - r.minPrice;
    var markers = [];
    if (r.avgPrice > 0) markers.push({ cls: "ad-dot-avg", label: "기존 평단", value: r.avgPrice });
    for (var bi = 0; bi < r.buys.length; bi++) markers.push({ cls: "ad-dot-buy", label: "추가 " + r.buys[bi].step + "차 매수가", value: r.buys[bi].price });
    if (r.newAvg > 0) markers.push({ cls: "ad-dot-new", label: "새 평단", value: r.newAvg });
    if (r.breakevenPrice > 0) markers.push({ cls: "ad-dot-be", label: "실질 본전가", value: r.breakevenPrice });
    if (r.currentPrice > 0) markers.push({ cls: "ad-dot-cur", label: "현재가", value: r.currentPrice });
    if (!markers.length) {
      setText("ad-range-sub", "평균 단가·추가 매수·현재가를 입력하면 가격 위치가 표시됩니다.");
      rangeEl.appendChild(h("p", { class: "hint", text: "표시할 가격이 없습니다." }));
    } else {
      var track = h("div", { class: "ad-range-track" });
      for (var mi = 0; mi < markers.length; mi++) {
        var mk = markers[mi];
        var pos = span > 0 ? ((mk.value - r.minPrice) / span) * 100 : 50;
        pos = Math.max(0, Math.min(100, pos));
        track.appendChild(h("span", {
          class: "ad-marker " + mk.cls,
          style: { left: pos.toFixed(2) + "%" },
          title: mk.label + " " + price(mk.value),
          "aria-hidden": "true"
        }));
      }
      rangeEl.appendChild(track);
      rangeEl.appendChild(h("div", { class: "ad-range-scale", "aria-hidden": "true" }, [
        h("span", { text: price(r.minPrice) }),
        h("span", { text: price(r.maxPrice) })
      ]));
      for (var li = 0; li < markers.length; li++) {
        legendEl.appendChild(h("li", { class: "legend-item" }, [
          h("span", { class: "legend-dot " + markers[li].cls }),
          markers[li].label + " " + price(markers[li].value)
        ]));
      }
      setText("ad-range-sub", "가격 범위 " + price(r.minPrice) + " ~ " + price(r.maxPrice) + " · 점 위치는 가격에 비례 · 현재가 " + (r.currentPrice > 0 ? price(r.currentPrice) : "—"));
    }

    // ----- 하락폭 vs 본전 회복 필요 상승률 비대칭 바 -----
    var asymEl = $("ad-asym");
    clear(asymEl);
    if (r.currentPrice <= 0 || r.newAvg <= 0) {
      setText("ad-asym-sub", "현재가와 평균 단가가 있어야 계산됩니다.");
      asymEl.appendChild(h("p", { class: "hint", text: "현재가를 입력하거나 추가 매수 단가를 넣으면 비대칭 바가 표시됩니다." }));
    } else {
      var barsDef = [
        { cls: "ad-bar-drop", label: "하락폭 (새 평단 대비)", value: r.dropPct, text: "−" + r.dropPct.toFixed(2) + "%", sub: "현재가 " + price(r.currentPrice) + " vs 새 평단 " + price(r.newAvg) },
        { cls: "ad-bar-up", label: "본전까지 필요 상승률 (순수 평단)", value: Math.max(0, r.recoverToAvgPct), text: fmtSignedPct(r.recoverToAvgPct), sub: "현재가 → 새 평단 " + price(r.newAvg) },
        { cls: "ad-bar-be", label: "본전까지 필요 상승률 (실질 본전가)", value: Math.max(0, r.recoverToBreakevenPct), text: fmtSignedPct(r.recoverToBreakevenPct), sub: "현재가 → 실질 본전가 " + price(r.breakevenPrice) }
      ];
      var maxVal = 1;
      for (var bi2 = 0; bi2 < barsDef.length; bi2++) maxVal = Math.max(maxVal, barsDef[bi2].value);
      for (var bj = 0; bj < barsDef.length; bj++) {
        var bd = barsDef[bj];
        var w = bd.value > 0 ? Math.max(1.5, (bd.value / maxVal) * 100) : 0;
        asymEl.appendChild(h("div", { class: "ad-bar-row" }, [
          h("div", { class: "ad-bar-head" }, [
            h("span", { class: "ad-bar-label", text: bd.label }),
            h("b", { class: "ad-bar-val", text: bd.text })
          ]),
          h("div", { class: "ad-bar-track" }, h("i", { class: "ad-bar-fill " + bd.cls, style: { width: w.toFixed(2) + "%" } })),
          h("span", { class: "hint", text: bd.sub })
        ]));
      }
      setText("ad-asym-sub", r.dropPct > 0
        ? "손실률 −" + r.dropPct.toFixed(2) + "% → 본전까지 +" + r.recoverToAvgPct.toFixed(2) + "% (실질 본전가 기준 +" + r.recoverToBreakevenPct.toFixed(2) + "%) · 비대칭 배율 ×" + (r.asymmetryRatio !== null ? r.asymmetryRatio.toFixed(2) : "—")
        : "현재가가 새 평단 이상이라 회복 필요 상승률이 0% 이하입니다.");
    }

    // ----- 목표 평단가 역산 -----
    var tgtEl = $("ad-target-result");
    clear(tgtEl);
    var tg = r.target;
    if (tg.status === "none") {
      tgtEl.appendChild(h("p", { class: "hint", text: "목표 평단가를 입력하면 기존 보유 기준 · 현재가로 추가 매수 시 필요한 수량·금액을 계산합니다." }));
    } else if (tg.status === "ok") {
      tgtEl.appendChild(h("div", { class: "ad-target-grid" }, [
        h("div", { class: "ad-target-item" }, [h("span", { class: "stat-label", text: "필요 추가 수량" }), h("b", { class: "stat-value", text: C.formatQty(tg.needQty) + "주" })]),
        h("div", { class: "ad-target-item" }, [h("span", { class: "stat-label", text: "필요 추가 금액" }), h("b", { class: "stat-value", text: money(tg.needAmount) })]),
        h("div", { class: "ad-target-item" }, [h("span", { class: "stat-label", text: "매수 수수료 (가정)" }), h("b", { class: "stat-value", text: money(tg.needFee) })])
      ]));
      tgtEl.appendChild(h("p", { class: "hint", text: tg.message + " · 목표 " + price(tg.targetAvg) + " · 현재가 " + price(r.currentPrice) }));
    } else {
      tgtEl.appendChild(h("p", { class: "ad-target-msg", text: tg.message }));
    }

    // ----- 차수별 누적 표 -----
    var wrap = $("ad-table-wrap");
    clear(wrap);
    var thead = h("thead", null, h("tr", null, [
      h("th", { scope: "col", text: "차수" }),
      h("th", { scope: "col", class: "num", text: "단가" }),
      h("th", { scope: "col", class: "num", text: "수량" }),
      h("th", { scope: "col", class: "num", text: "매수금" }),
      h("th", { scope: "col", class: "num", text: "누적 수량" }),
      h("th", { scope: "col", class: "num", text: "누적 평단" }),
      h("th", { scope: "col", class: "num", text: "현재 평가손익%" })
    ]));
    var tbody = h("tbody");
    for (var ri = 0; ri < r.rows.length; ri++) {
      var row = r.rows[ri];
      tbody.appendChild(h("tr", ri === r.rows.length - 1 && r.rows.length > 2 ? { class: "ad-row-final" } : null, [
        h("th", { scope: "row", text: row.label }),
        h("td", { class: "num", text: price(row.price) }),
        h("td", { class: "num", text: C.formatQty(row.qty) }),
        h("td", { class: "num", text: money(row.amount) }),
        h("td", { class: "num", text: C.formatQty(row.cumQty) }),
        h("td", { class: "num", text: price(row.cumAvg) }),
        h("td", { class: "num", text: row.pnlPct === null ? "—" : fmtSignedPct(row.pnlPct) })
      ]));
    }
    wrap.appendChild(h("table", { class: "ad-table" }, [thead, tbody]));
    setText("ad-table-note", r.includeFee
      ? "현재 평가손익% = 현재가 ÷ 누적 평단 − 1 (수수료·세금 제외) · 수수료·세금 반영 실현 가정 손익은 KPI 부가설명 참고"
      : "현재 평가손익% = 현재가 ÷ 누적 평단 − 1 (수수료·세금 미반영)");
  }

  function initAvgDown() {
    var form = $("avgdown-form");
    if (!form) return;
    var a = state.avgdown;

    form.addEventListener("click", function (ev) {
      var t = ev.target;
      if (!t || !t.dataset) return;
      if (t.dataset.adMarket) {
        var preset = C.AVGDOWN_PRESETS[t.dataset.adMarket];
        if (!preset) return;
        a.market = preset.id;
        a.feePct = preset.feePct;
        a.taxPct = preset.taxPct;
        var feeEl = $("ad-fee"), taxEl = $("ad-tax");
        if (feeEl) feeEl.value = String(a.feePct);
        if (taxEl) taxEl.value = String(a.taxPct);
        saveAvgDown(); renderAvgDown();
        return;
      }
      if (t.id === "ad-add-buy") {
        if (a.buys.length >= C.AVGDOWN_MAX_BUYS) return;
        a.buys.push({ price: 0, qty: 0 });
        buildBuyRows(); saveAvgDown(); renderAvgDown();
        return;
      }
      if (t.classList.contains("ad-buy-remove")) {
        if (a.buys.length <= 1) return;
        var idx = Number(t.dataset.index);
        a.buys.splice(idx, 1);
        buildBuyRows(); saveAvgDown(); renderAvgDown();
        return;
      }
      if (t.id === "ad-reset") {
        resetAvgDown();
        syncAvgDownInputs(); saveAvgDown(); renderAvgDown();
        setMsg("ad-copy-msg", "기본 가정치(코스피 · 평단 10,000원 × 100주 · 1차 8,000원 × 100주)로 되돌렸습니다.");
        return;
      }
    });

    form.addEventListener("input", function (ev) {
      var t = ev.target;
      if (!t) return;
      if (t.id === "ad-fee") {
        var v = parseNumber(t.value);
        if (t.value !== "" && isFinite(v)) { a.feePct = Math.max(0, Math.min(10, v)); saveAvgDown(); renderAvgDown(); }
        return;
      }
      if (t.id === "ad-tax") {
        var v2 = parseNumber(t.value);
        if (t.value !== "" && isFinite(v2)) { a.taxPct = Math.max(0, Math.min(10, v2)); saveAvgDown(); renderAvgDown(); }
        return;
      }
      if (t.id === "ad-avg") {
        var v3 = parseNumber(t.value);
        if (t.value !== "" && isFinite(v3)) { a.avgPrice = Math.max(0, Math.min(1e9, v3)); saveAvgDown(); renderAvgDown(); }
        return;
      }
      if (t.id === "ad-qty") {
        var v4 = parseNumber(t.value);
        if (t.value !== "" && isFinite(v4)) { a.qty = Math.max(0, Math.min(1e12, v4)); saveAvgDown(); renderAvgDown(); }
        return;
      }
      if (t.id === "ad-current") {
        a.currentPrice = t.value === "" ? 0 : Math.max(0, Math.min(1e9, parseNumber(t.value) || 0));
        saveAvgDown(); renderAvgDown();
        return;
      }
      if (t.id === "ad-target") {
        a.targetAvg = t.value === "" ? 0 : Math.max(0, Math.min(1e9, parseNumber(t.value) || 0));
        saveAvgDown(); renderAvgDown();
        return;
      }
      if (t.classList.contains("ad-buy-price") || t.classList.contains("ad-buy-qty")) {
        var row = t.closest(".ad-buy-row");
        var idx2 = row ? Number(row.dataset.index) : -1;
        if (idx2 >= 0 && a.buys[idx2]) {
          var val = t.value === "" ? 0 : (parseNumber(t.value) || 0);
          if (t.classList.contains("ad-buy-price")) a.buys[idx2].price = Math.max(0, Math.min(1e9, val));
          else a.buys[idx2].qty = Math.max(0, Math.min(1e12, val));
          saveAvgDown(); renderAvgDown();
        }
        return;
      }
    });

    var inc = $("ad-include-fee");
    if (inc) {
      inc.addEventListener("change", function () {
        a.includeFee = inc.checked;
        saveAvgDown(); renderAvgDown();
      });
    }

    var copyBtn = $("ad-copy");
    if (copyBtn) {
      copyBtn.addEventListener("click", function () {
        copyText(state.lastAvgDownMarkdown, function (ok) {
          if (ok) trackEvent("share_click", { action: "copy_result", tab_id: "avgdown" });
          setMsg("ad-copy-msg", ok ? "결과를 마크다운으로 클립보드에 복사했습니다." : "복사에 실패했습니다. 브라우저 클립보드 권한을 확인하세요.");
        }, this);
      });
    }

    syncAvgDownInputs();
    renderAvgDown();
  }

  /* =========================================================
   * 9. 배당·월배당 계산기
   * ========================================================= */
  function dividendInput() {
    var d = state.dividend;
    return { fxRate: d.fxRate, extraIncome: d.extraIncome, targetMonthly: d.targetMonthly, holdings: d.holdings };
  }

  function dvSelect(id, cls, orderList, defs, selected) {
    var sel = h("select", { id: id, class: cls });
    for (var i = 0; i < orderList.length; i++) {
      var def = defs[orderList[i]];
      sel.appendChild(h("option", { value: def.id, text: def.label }));
    }
    sel.value = selected;
    return sel;
  }

  var DV_KIND_ORDER = ["kr", "us", "cn", "custom"];
  var DV_FREQ_ORDER = ["monthly", "quarterly", "semiannual", "annual"];

  function buildHoldingRows() {
    var wrap = $("dv-holdings");
    if (!wrap) return;
    clear(wrap);
    var d = state.dividend;
    for (var i = 0; i < d.holdings.length; i++) {
      (function (idx) {
        var hd = d.holdings[idx];
        var kindSel = dvSelect("dv-kind-" + idx, "dv-kind", DV_KIND_ORDER, C.DIVIDEND_KINDS, hd.kind);
        var freqSel = dvSelect("dv-freq-" + idx, "dv-freq", DV_FREQ_ORDER, C.DIVIDEND_FREQS, hd.freq);
        var removeBtn = h("button", { type: "button", class: "btn btn-small dv-remove", dataset: { index: String(idx) }, "aria-label": (hd.name || (idx + 1) + "번 종목") + " 삭제", text: "삭제" });
        if (d.holdings.length <= 1) removeBtn.disabled = true;
        wrap.appendChild(h("div", { class: "dv-row", dataset: { index: String(idx), kind: hd.kind } }, [
          h("div", { class: "field dv-f-name" }, [
            h("label", { for: "dv-name-" + idx, text: "종목명 (자유 메모)" }),
            h("input", { id: "dv-name-" + idx, class: "dv-name", type: "text", maxlength: "40", autocomplete: "off", placeholder: "예: 배당 포트폴리오 A", value: hd.name })
          ]),
          h("div", { class: "field dv-f-kind" }, [
            h("label", { for: "dv-kind-" + idx, text: "구분 (원천징수)" }),
            kindSel
          ]),
          h("div", { class: "field dv-f-principal" }, [
            h("label", { for: "dv-principal-" + idx, text: "투자 원금 (원)" }),
            h("input", { id: "dv-principal-" + idx, class: "dv-principal", type: "text", inputmode: "numeric", autocomplete: "off", value: comma(hd.principal) })
          ]),
          h("div", { class: "field dv-f-yield" }, [
            h("label", { for: "dv-yield-" + idx, text: "예상 연 배당률 (%)" }),
            h("input", { id: "dv-yield-" + idx, class: "dv-yield", type: "number", step: "0.1", min: "0", max: "50", inputmode: "decimal", value: String(hd.yieldPct) })
          ]),
          h("div", { class: "field dv-f-freq" }, [
            h("label", { for: "dv-freq-" + idx, text: "지급 주기" }),
            freqSel
          ]),
          h("div", { class: "dv-f-actions" }, [removeBtn]),
          h("div", { class: "field dv-extra dv-f-custom" }, [
            h("label", { for: "dv-custom-" + idx, text: "직접 입력 세율 (%) — 원천징수 세율" }),
            h("input", { id: "dv-custom-" + idx, class: "dv-custom", type: "number", step: "0.1", min: "0", max: "100", inputmode: "decimal", value: String(hd.customRatePct) })
          ]),
          h("div", { class: "dv-extra dv-us-helper" }, [
            h("div", { class: "field dv-usd-field" }, [
              h("label", { for: "dv-usd-" + idx, text: "달러 금액 ($) — 원화 환산 도우미" }),
              h("input", { id: "dv-usd-" + idx, class: "dv-usd", type: "number", step: "any", min: "0", inputmode: "decimal", placeholder: "예: 10000" })
            ]),
            h("button", { type: "button", class: "btn btn-small dv-usd-apply", dataset: { index: String(idx) }, text: "원화로 넣기" }),
            h("span", { class: "hint dv-usd-hint", text: "$1 = " + comma(state.dividend.fxRate) + "원 기준 (참고 환율, 실제 환율과 다를 수 있음)" })
          ])
        ]));
      })(i);
    }
    var addBtn = $("dv-add-row");
    if (addBtn) {
      var max = C.DIVIDEND_MAX_HOLDINGS;
      addBtn.disabled = d.holdings.length >= max;
      addBtn.textContent = d.holdings.length >= max ? "최대 " + max + "종목" : "+ 종목 추가 (" + d.holdings.length + "/" + max + ")";
    }
    setText("dv-count-hint", "현재 " + d.holdings.length + " / " + C.DIVIDEND_MAX_HOLDINGS + "종목 · 종목명은 자유 메모(특정 종목 추천 아님) · 모든 금액은 원화 환산 입력");
  }

  function resetDividend() {
    var d = C.DIVIDEND_DEFAULTS;
    var s = state.dividend;
    s.fxRate = d.fxRate; s.extraIncome = d.extraIncome; s.targetMonthly = d.targetMonthly;
    s.holdings = cloneJSON(d.holdings);
  }

  function syncDividendInputs() {
    var d = state.dividend;
    var fxEl = $("dv-fx"), exEl = $("dv-extra"), tgEl = $("dv-target");
    if (fxEl) fxEl.value = comma(d.fxRate);
    if (exEl) exEl.value = comma(d.extraIncome);
    if (tgEl) tgEl.value = comma(d.targetMonthly);
    buildHoldingRows();
  }

  function renderDividend() {
    var d = state.dividend;
    var r = C.dividendCalc(dividendInput());
    state.lastDividendMarkdown = C.dividendToMarkdown(r);
    state.lastDividendResult = r;

    // ----- KPI 4장 -----
    var summary = $("dv-summary");
    clear(summary);
    var cards = [
      { label: "세전 연 배당 (가정)", value: C.formatKRW(r.totalGross), sub: "투자 원금 " + C.formatKRW(r.totalPrincipal) + " · 가중평균 배당률 " + r.grossYieldPct.toFixed(2) + "%" },
      { label: "세후 연 배당", value: C.formatKRW(r.totalNet), sub: "평균 세후 배당률 " + r.netYieldPct.toFixed(2) + "% · 원천징수 차감 후" },
      { label: "세후 월 평균", value: C.formatKRW(r.totalNetMonthly), sub: "세후 연 배당 ÷ 12 · 지급 주기와 무관한 월평균" },
      { label: "예상 원천징수 세액", value: C.formatKRW(r.totalTax), sub: "실효세율 " + r.effectiveTaxRatePct.toFixed(2) + "% · 국내 15.4% / 미국 15.0% / 중국 14.4%" }
    ];
    for (var c = 0; c < cards.length; c++) {
      summary.appendChild(h("div", { class: "stat-card" }, [
        h("span", { class: "stat-label", text: cards[c].label }),
        h("b", { class: "stat-value", text: cards[c].value }),
        h("span", { class: "stat-sub", text: cards[c].sub })
      ]));
    }

    // ----- 2단계 세금·건보료 경계선 게이지 -----
    var badge = $("dv-status-badge");
    if (badge) {
      badge.textContent = r.statusLabel;
      badge.className = "tag dv-badge dv-badge-" + r.status;
      badge.setAttribute("data-status", r.status);
    }
    var fill = $("dv-gauge-fill");
    if (fill) {
      fill.className = "dv-gauge-fill dv-gauge-" + r.status;
      fill.style.width = Math.max(r.financialIncome > 0 ? 1.5 : 0, r.gaugePct).toFixed(2) + "%";
    }
    setText("dv-gauge-value", "현재 총 금융소득 " + C.formatKRW(r.financialIncome) + " / 기준선 2,000만 원");
    var gText = $("dv-gauge-text");
    clear(gText);
    gText.appendChild(h("p", { class: "body-text" }, [
      "현재 총 금융소득 = 배당 세전 " + C.formatKRW(r.totalGross) + " + 추가 이자 " + C.formatKRW(r.extraIncome) + " = ",
      h("b", { text: C.formatKRW(r.financialIncome) })
    ]));
    if (r.status === "safe") {
      gText.appendChild(h("p", { class: "hint", text: "1,000만 원까지 " + C.formatKRW(r.headroom1) + " 여유 · 2,000만 원까지 " + C.formatKRW(r.headroom2) + " 여유 — 현재는 피부양자 자격·금융소득종합과세 기준 아래입니다(참고)." }));
    } else if (r.status === "careful") {
      gText.appendChild(h("p", { class: "hint", text: "1,000만 원 초과 +" + C.formatKRW(r.over1) + " — 건강보험 피부양자 자격 탈락 주의 구간. 2,000만 원까지 " + C.formatKRW(r.headroom2) + " 여유." }));
    } else {
      gText.appendChild(h("p", { class: "hint", text: "2,000만 원 초과 +" + C.formatKRW(r.over2) + " — 금융소득종합과세 대상(5월 확정신고). 1,000만 원 초과 누적 " + C.formatKRW(r.over1) + " · 타 소득 합산 누진세율·직장가입자 건보료 소득월액 주의." }));
    }

    // ----- 12개월 월별 세후 배당금 달력 차트 -----
    var chart = $("dv-chart");
    clear(chart);
    var maxNet = r.maxMonthNet > 0 ? r.maxMonthNet : 1;
    var bars = h("div", { class: "dv-bars" });
    for (var m = 0; m < 12; m++) {
      var mo = r.months[m];
      var hPct = mo.net > 0 ? Math.max((mo.net / maxNet) * 100, 3) : 0;
      var isMax = mo.net > 0 && Math.abs(mo.net - r.maxMonthNet) < 1e-9;
      bars.appendChild(h("div", {
        class: "dv-col" + (isMax ? " dv-col-max" : ""),
        title: mo.month + "월 · 세후 " + C.formatKRW(mo.net) + " (세전 " + C.formatKRW(mo.gross) + " − 원천징수 " + C.formatKRW(mo.tax) + ")"
      }, h("i", { class: "dv-bar", style: { height: hPct.toFixed(2) + "%" } })));
    }
    chart.appendChild(bars);
    var axis = h("div", { class: "dv-axis", "aria-hidden": "true" });
    for (var m2 = 0; m2 < 12; m2++) axis.appendChild(h("span", { class: "dv-axis-cell", text: (m2 + 1) + "월" }));
    chart.appendChild(axis);
    var maxIdx = 0;
    for (var m3 = 1; m3 < 12; m3++) if (r.months[m3].net > r.months[maxIdx].net) maxIdx = m3;
    setText("dv-chart-sub", r.maxMonthNet > 0
      ? "최대 지급월: " + r.months[maxIdx].month + "월 " + C.formatKRW(r.maxMonthNet) + " · 분기(3·6·9·12)·반기(6·12)·연 1회(4월) 주기는 해당 지급월에 몰립니다."
      : "배당률(가정치)을 입력하면 12개월 배당 달력이 표시됩니다.");

    // ----- 목표 월 세후 배당금 역산 -----
    var targetEl = $("dv-target-result");
    clear(targetEl);
    var tg = r.target;
    if (tg.status === "none") {
      targetEl.appendChild(h("p", { class: "hint", text: "목표 월 세후 배당금을 입력하면 평균 세후 배당률 기준 필요한 투자금을 역산합니다." }));
    } else if (tg.status === "no_yield") {
      targetEl.appendChild(h("p", { class: "ad-target-msg", text: tg.message }));
    } else {
      targetEl.appendChild(h("div", { class: "ad-target-grid" }, [
        h("div", { class: "ad-target-item" }, [h("span", { class: "stat-label", text: "필요 투자 원금" }), h("b", { class: "stat-value", text: C.formatKRW(tg.requiredPrincipal) })]),
        h("div", { class: "ad-target-item" }, [h("span", { class: "stat-label", text: tg.alreadyReached ? "현재 대비 추가" : "현재 대비 추가 투자금" }), h("b", { class: "stat-value", text: C.formatKRW(tg.additionalPrincipal) })]),
        h("div", { class: "ad-target-item" }, [h("span", { class: "stat-label", text: "평균 세후 배당률(가정)" }), h("b", { class: "stat-value", text: tg.netYieldPct.toFixed(2) + "%" })])
      ]));
      var line = tg.alreadyReached
        ? "이미 목표 달성 — 현재 세후 월평균 " + C.formatKRW(r.totalNetMonthly) + " ≥ 목표 " + C.formatKRW(tg.targetMonthly) + "."
        : "목표 " + C.formatKRW(tg.targetMonthly) + "/월 (세후)까지 현재 " + C.formatKRW(r.totalPrincipal) + " 대비 " + C.formatKRW(tg.additionalPrincipal) + " 추가 투자(가정).";
      targetEl.appendChild(h("p", { class: "hint", text: line }));
      var tgtLabel = tg.requiredStatus === "over" ? "종합과세 대상" : tg.requiredStatus === "careful" ? "피부양자 주의" : "안전";
      targetEl.appendChild(h("p", { class: "hint", text: "이때 세전 연 배당(가정) " + C.formatKRW(tg.requiredGrossAnnual) + " · 총 금융소득(추가 이자 포함) " + C.formatKRW(tg.requiredFinancialIncome) + " → " + tgtLabel + " 구간." }));
    }

    // ----- 종목별 상세 표 -----
    var wrap = $("dv-table-wrap");
    clear(wrap);
    var thead = h("thead", null, h("tr", null, [
      h("th", { scope: "col", text: "종목" }),
      h("th", { scope: "col", text: "구분" }),
      h("th", { scope: "col", class: "num", text: "투자 원금" }),
      h("th", { scope: "col", class: "num", text: "예상 배당률(가정)" }),
      h("th", { scope: "col", text: "지급 주기" }),
      h("th", { scope: "col", class: "num", text: "세전 연 배당" }),
      h("th", { scope: "col", class: "num", text: "원천징수" }),
      h("th", { scope: "col", class: "num", text: "세후 연 배당" }),
      h("th", { scope: "col", class: "num", text: "세후 월평균" })
    ]));
    var tbody = h("tbody");
    for (var hi = 0; hi < r.holdings.length; hi++) {
      var x = r.holdings[hi];
      tbody.appendChild(h("tr", null, [
        h("th", { scope: "row", text: x.name }),
        h("td", { text: x.kindText }),
        h("td", { class: "num", text: C.formatKRW(x.principal) }),
        h("td", { class: "num", text: x.yieldPct.toFixed(2) + "%" }),
        h("td", { text: x.freqLabel }),
        h("td", { class: "num", text: C.formatKRW(x.grossAnnual) }),
        h("td", { class: "num", text: C.formatKRW(x.taxAnnual) }),
        h("td", { class: "num", text: C.formatKRW(x.netAnnual) }),
        h("td", { class: "num", text: C.formatKRW(x.netMonthlyAvg) })
      ]));
    }
    var tfoot = h("tfoot", null, h("tr", null, [
      h("th", { scope: "row", colspan: "2", text: "합계" }),
      h("td", { class: "num", text: C.formatKRW(r.totalPrincipal) }),
      h("td", { class: "num", text: r.grossYieldPct.toFixed(2) + "%" }),
      h("td", { text: "—" }),
      h("td", { class: "num", text: C.formatKRW(r.totalGross) }),
      h("td", { class: "num", text: C.formatKRW(r.totalTax) }),
      h("td", { class: "num", text: C.formatKRW(r.totalNet) }),
      h("td", { class: "num", text: C.formatKRW(r.totalNetMonthly) })
    ]));
    wrap.appendChild(h("table", { class: "dv-table" }, [thead, tbody, tfoot]));

    // 목표 월 세후 배당금 칩 활성 · USD 도우미 환율 문구
    var tchips = document.querySelectorAll("#dividend-form [data-dv-target]");
    for (var tc = 0; tc < tchips.length; tc++) {
      var ton = Number(tchips[tc].dataset.dvTarget) === Number(d.targetMonthly);
      tchips[tc].classList.toggle("is-active", ton);
      tchips[tc].setAttribute("aria-pressed", ton ? "true" : "false");
    }
    var hints = document.querySelectorAll(".dv-usd-hint");
    for (var uh = 0; uh < hints.length; uh++) {
      hints[uh].textContent = "$1 = " + comma(d.fxRate) + "원 기준 (참고 환율, 실제 환율과 다를 수 있음)";
    }
  }

  function initDividend() {
    var form = $("dividend-form");
    if (!form) return;
    var d = state.dividend;

    form.addEventListener("click", function (ev) {
      var t = ev.target;
      if (!t || !t.dataset) return;
      if (t.id === "dv-add-row") {
        if (d.holdings.length >= C.DIVIDEND_MAX_HOLDINGS) return;
        d.holdings.push({ name: "", kind: "kr", principal: 0, yieldPct: 4.0, freq: "quarterly", customRatePct: 15.4 });
        buildHoldingRows(); saveDividend(); renderDividend();
        return;
      }
      if (t.classList.contains("dv-remove")) {
        if (d.holdings.length <= 1) return;
        var idx = Number(t.dataset.index);
        d.holdings.splice(idx, 1);
        buildHoldingRows(); saveDividend(); renderDividend();
        return;
      }
      if (t.classList.contains("dv-usd-apply")) {
        var i2 = Number(t.dataset.index);
        var row = t.closest(".dv-row");
        var usdEl = row ? row.querySelector(".dv-usd") : null;
        var usd = usdEl ? parseNumber(usdEl.value) : 0;
        if (i2 >= 0 && d.holdings[i2] && usd > 0) {
          d.holdings[i2].principal = Math.min(1e15, Math.round(usd * d.fxRate));
          var pel = $("dv-principal-" + i2);
          if (pel) pel.value = comma(d.holdings[i2].principal);
          usdEl.value = "";
          saveDividend(); renderDividend();
          setMsg("dv-form-msg", "$" + comma(usd) + " × " + comma(d.fxRate) + "원 = " + C.formatKRW(d.holdings[i2].principal) + "을 투자 원금에 넣었습니다.");
        } else {
          setMsg("dv-form-msg", "달러 금액을 입력한 뒤 눌러 주세요.");
        }
        return;
      }
      if (t.dataset.dvTarget !== undefined) {
        d.targetMonthly = Number(t.dataset.dvTarget);
        var tel = $("dv-target");
        if (tel) tel.value = comma(d.targetMonthly);
        saveDividend(); renderDividend();
        return;
      }
      if (t.id === "dv-reset") {
        resetDividend();
        syncDividendInputs(); saveDividend(); renderDividend();
        setMsg("dv-form-msg", "기본 가정치(배당 포트폴리오 A · ETF B · 목표 월 100만 원)로 되돌렸습니다.");
        return;
      }
    });

    form.addEventListener("input", function (ev) {
      var t = ev.target;
      if (!t) return;
      var rowEl = t.closest(".dv-row");
      var idx = rowEl ? Number(rowEl.dataset.index) : -1;
      if (t.classList.contains("dv-name")) {
        if (idx >= 0 && d.holdings[idx]) d.holdings[idx].name = t.value.slice(0, 40);
        saveDividend(); renderDividend();
        return;
      }
      if (t.classList.contains("dv-principal")) {
        if (idx >= 0 && d.holdings[idx]) d.holdings[idx].principal = Math.min(1e15, parseDigits(t.value));
        saveDividend(); renderDividend();
        return;
      }
      if (t.classList.contains("dv-yield")) {
        var yv = parseNumber(t.value);
        if (t.value !== "" && isFinite(yv) && idx >= 0 && d.holdings[idx]) {
          d.holdings[idx].yieldPct = Math.max(0, Math.min(50, yv));
          saveDividend(); renderDividend();
        }
        return;
      }
      if (t.classList.contains("dv-custom")) {
        var cv = parseNumber(t.value);
        if (t.value !== "" && isFinite(cv) && idx >= 0 && d.holdings[idx]) {
          d.holdings[idx].customRatePct = Math.max(0, Math.min(100, cv));
          saveDividend(); renderDividend();
        }
        return;
      }
      if (t.id === "dv-extra") {
        d.extraIncome = Math.min(1e15, parseDigits(t.value));
        saveDividend(); renderDividend();
        return;
      }
      if (t.id === "dv-target") {
        d.targetMonthly = Math.min(1e12, parseDigits(t.value));
        saveDividend(); renderDividend();
        return;
      }
      if (t.id === "dv-fx") {
        var fv = parseDigits(t.value);
        if (fv >= 1) {
          d.fxRate = Math.min(100000, fv);
          state.fxUserEdited = true;
          saveDividend(); saveSettings(); renderDividend(); renderFxRefBars();
        }
        return;
      }
    });

    form.addEventListener("change", function (ev) {
      var t = ev.target;
      if (!t) return;
      var rowEl = t.closest(".dv-row");
      var idx = rowEl ? Number(rowEl.dataset.index) : -1;
      if (t.classList.contains("dv-kind")) {
        if (idx >= 0 && d.holdings[idx]) {
          d.holdings[idx].kind = C.DIVIDEND_KINDS[t.value] ? t.value : "kr";
          rowEl.setAttribute("data-kind", d.holdings[idx].kind);
          saveDividend(); renderDividend();
        }
        return;
      }
      if (t.classList.contains("dv-freq")) {
        if (idx >= 0 && d.holdings[idx]) {
          d.holdings[idx].freq = C.DIVIDEND_FREQS[t.value] ? t.value : "quarterly";
          saveDividend(); renderDividend();
        }
        return;
      }
    });

    form.addEventListener("focusout", function (ev) {
      var t = ev.target;
      if (!t) return;
      var rowEl = t.closest(".dv-row");
      var idx = rowEl ? Number(rowEl.dataset.index) : -1;
      if (t.classList.contains("dv-principal") && idx >= 0 && d.holdings[idx]) {
        t.value = comma(d.holdings[idx].principal);
      } else if (t.id === "dv-extra") {
        t.value = comma(d.extraIncome);
      } else if (t.id === "dv-target") {
        t.value = comma(d.targetMonthly);
      } else if (t.id === "dv-fx") {
        t.value = comma(d.fxRate);
      }
    });

    var copyBtn = $("dv-copy");
    if (copyBtn) {
      copyBtn.addEventListener("click", function () {
        copyText(state.lastDividendMarkdown, function (ok) {
          if (ok) trackEvent("share_click", { action: "copy_result", tab_id: "dividend" });
          setMsg("dv-copy-msg", ok ? "결과를 마크다운으로 클립보드에 복사했습니다." : "복사에 실패했습니다. 브라우저 클립보드 권한을 확인하세요.");
        }, this);
      });
    }

    syncDividendInputs();
    renderDividend();
  }

  /* =========================================================
   * 6. 도구 제작·매칭 (디렉토리 + 견적 요청서 빌더 + 입점 신청서 빌더)
   * ========================================================= */
  function categoryLabel(id) {
    if (!marketplace || !marketplace.categories) return id || "";
    for (var i = 0; i < marketplace.categories.length; i++) {
      if (marketplace.categories[i].id === id) return marketplace.categories[i].label;
    }
    return id || "";
  }

  function mktTools() {
    return (marketplace && Array.isArray(marketplace.tools)) ? marketplace.tools : [];
  }

  function closestAction(el, root) {
    while (el && el !== root) {
      if (el.getAttribute && el.getAttribute("data-action")) return el;
      el = el.parentNode;
    }
    return null;
  }

  function renderPills() {
    var wrap = $("mkt-pills");
    if (!wrap) return;
    clear(wrap);
    var cats = [{ id: "all", label: "전체" }].concat((marketplace && marketplace.categories) || []);
    for (var i = 0; i < cats.length; i++) {
      (function (c) {
        wrap.appendChild(h("button", {
          type: "button",
          class: "chip" + (state.mktCategory === c.id ? " is-active" : ""),
          "data-cat": c.id,
          "aria-pressed": state.mktCategory === c.id ? "true" : "false",
          text: c.label
        }));
      })(cats[i]);
    }
  }

  function mktPriceValue(t) {
    if (t.is_free) return 0;
    if (typeof t.price_min_usd === "number") return t.price_min_usd;
    return null;
  }

  function renderMarketplaceGrid() {
    var grid = $("mkt-grid");
    if (!grid) return;
    clear(grid);
    var q = (state.mktQuery || "").trim().toLowerCase();
    var list = mktTools().filter(function (t) {
      if (state.mktCategory !== "all" && t.category !== state.mktCategory) return false;
      if (!q) return true;
      var hay = [t.title, t.short_desc, t.platform, categoryLabel(t.category), (t.tags || []).join(" "), t.disclosure_badge, t.price_label].join(" ").toLowerCase();
      return hay.indexOf(q) !== -1;
    });

    var kindOrder = { own_listing: 0, internal_tool: 1, recruiting_slot: 2 };
    list = list.slice().sort(function (a, b) {
      if (state.mktSort === "free") {
        var fa = a.is_free ? 0 : 1, fb = b.is_free ? 0 : 1;
        if (fa !== fb) return fa - fb;
      } else if (state.mktSort === "price_asc") {
        var pa = mktPriceValue(a), pb = mktPriceValue(b);
        if (pa === null && pb !== null) return 1;
        if (pb === null && pa !== null) return -1;
        if (pa !== null && pb !== null && pa !== pb) return pa - pb;
      }
      var ka = kindOrder[a.kind] === undefined ? 9 : kindOrder[a.kind];
      var kb = kindOrder[b.kind] === undefined ? 9 : kindOrder[b.kind];
      if (ka !== kb) return ka - kb;
      if (a.title === b.title) return 0;
      return a.title < b.title ? -1 : 1;
    });

    var count = $("mkt-count");
    if (count) {
      count.textContent = "총 " + list.length + "개 표시 중 · 전체 " + mktTools().length + "개 (운영자 검증 상품 + 입점 모집 슬롯 + 무료 내장 도구)";
    }

    if (!list.length) {
      grid.appendChild(h("p", { class: "hint", text: "조건에 맞는 도구가 없습니다. 검색어나 카테고리를 바꿔 보세요." }));
      return;
    }
    for (var i = 0; i < list.length; i++) grid.appendChild(buildMktCard(list[i]));
  }

  function buildMktCard(t) {
    var isRecruit = t.kind === "recruiting_slot";
    var isInternal = t.kind === "internal_tool";
    var cardCls = "card mkt-card" + (isRecruit ? " is-recruiting" : "") + (isInternal ? " is-internal" : "");

    var priceSub = isRecruit ? "· 실제 제작자 확정 시 가격 확정" : (isInternal ? "· 이 사이트 내장" : "· 플랫폼 기준 결제 시점 가격");
    var priceNode = h("p", { class: "mkt-price" }, [
      h("strong", { text: t.price_label || "가격 문의" }), " ", h("span", { class: "hint", text: priceSub })
    ]);

    var badges = [
      h("span", { class: "tag tag-info", text: categoryLabel(t.category) }),
      h("span", { class: "tag " + (isRecruit ? "tag-recruit" : "tag-own"), text: t.disclosure_badge }),
      h("span", { class: "tag " + (isRecruit ? "tag-recruit" : "tag-good"), text: t.settlement_badge })
    ];

    var actions = h("div", { class: "mkt-actions" });
    if (isRecruit) {
      actions.appendChild(h("button", {
        type: "button", class: "btn btn-primary", text: "입점 신청서 작성하기 →",
        "data-action": "goto-creator", "data-tool-id": t.id
      }));
    } else if (isInternal) {
      actions.appendChild(h("button", {
        type: "button", class: "btn btn-primary", text: "계산기 열기 →",
        "data-action": "open-internal", "data-tab": t.internal_tab || "cost", "data-tool-id": t.id
      }));
    } else {
      actions.appendChild(h("a", {
        class: "btn btn-primary",
        href: t.url, target: "_blank", rel: "noopener noreferrer",
        "data-action": "outbound", "data-tool-id": t.id,
        text: (t.platform || "외부 플랫폼") + "에서 보기 ↗"
      }));
    }

    return h("article", { class: cardCls, "data-tool-id": t.id, "data-kind": t.kind, "data-category": t.category }, [
      h("div", { class: "mkt-card-top" }, badges),
      h("h3", { class: "mkt-title", text: t.title }),
      h("p", { class: "mkt-desc", text: t.short_desc }),
      priceNode,
      h("p", { class: "hint mkt-disclosure", text: (t.affiliate_disclosure || "") + " · 확인일 " + (t.checked_on || "-") }),
      actions
    ]);
  }

  function initMktDirectory() {
    var grid = $("mkt-grid");
    var search = $("mkt-search");
    var sort = $("mkt-sort");
    var pills = $("mkt-pills");
    renderPills();
    if (pills) {
      pills.addEventListener("click", function (ev) {
        var t = ev.target;
        if (!t || !t.getAttribute) return;
        var cat = t.getAttribute("data-cat");
        if (!cat) return;
        state.mktCategory = cat;
        renderPills();
        renderMarketplaceGrid();
      });
    }
    if (search) search.addEventListener("input", function () { state.mktQuery = search.value; renderMarketplaceGrid(); });
    if (sort) sort.addEventListener("change", function () { state.mktSort = sort.value; renderMarketplaceGrid(); });

    if (grid) {
      grid.addEventListener("click", function (ev) {
        var btn = closestAction(ev.target, grid);
        if (!btn) return;
        var action = btn.getAttribute("data-action");
        var toolId = btn.getAttribute("data-tool-id");
        if (action === "goto-creator") {
          var cr = $("creator-builder");
          if (cr && cr.scrollIntoView) cr.scrollIntoView({ behavior: "smooth", block: "start" });
          var nn = $("cr-nickname");
          if (nn) nn.focus();
        } else if (action === "open-internal") {
          setTab(btn.getAttribute("data-tab") || "cost", { scrollPanel: true });
        } else if (action === "outbound") {
          if (BE && BE.logToolClick) BE.logToolClick("tool", toolId, "partner_tool");
          if (toolId === "own_littly_jusikmate_sheet") trackSheetCtaClick("tab6");
          renderKpiLocal();
        }
      });
    }
  }

  function showFilterBox(boxId, res, passText) {
    var box = $(boxId);
    if (!box) return;
    clear(box);
    box.classList.remove("is-flagged", "is-pass");
    if (res && res.status === "flagged") {
      box.classList.add("is-flagged");
      box.appendChild(h("span", { class: "badge-flag", text: "flagged · 생성 차단" }));
      box.appendChild(h("span", { class: "flag-reason", text: "탐지 사유: " + MB.summarizeFlags(res) }));
      var ul = h("ul", { class: "flag-list" });
      for (var i = 0; i < res.flags.length; i++) {
        ul.appendChild(h("li", { text: res.flags[i].label + " — " + res.flags[i].matches.join(", ") }));
      }
      box.appendChild(ul);
    } else {
      box.classList.add("is-pass");
      box.appendChild(h("span", { class: "badge-pass", text: "pass · " + (passText || "통과") }));
    }
  }

  function specFields() {
    return {
      category: $("spec-category") ? $("spec-category").value : "",
      categoryLabel: categoryLabel($("spec-category") ? $("spec-category").value : ""),
      budget: $("spec-budget") ? $("spec-budget").value : "",
      deadline: $("spec-deadline") ? $("spec-deadline").value : "",
      platform: $("spec-platform") ? $("spec-platform").value : "",
      memo: $("spec-memo") ? $("spec-memo").value : "",
      date: todayISO()
    };
  }

  function renderSpec() {
    if (!MB) return;
    var f = specFields();
    var v = MB.validateSpec(f);
    var flagged = v.filter.status === "flagged";
    var copyBtn = $("spec-copy");
    var saveBtn = $("spec-save");

    if (flagged) showFilterBox("spec-filter", v.filter);
    else showFilterBox("spec-filter", v.filter, v.ok ? "견적 요청서 생성 가능" : (v.errors[0] || "요구사항 메모를 입력하세요"));

    var out = $("spec-output");
    if (flagged) {
      state.lastSpecMarkdown = "";
      if (out) {
        out.textContent = "⛔ flagged · 생성 차단 — 리딩·종목추천·목표가·수익 보장 문구 또는 개인 연락처가 감지되어 견적 요청서를 만들 수 없습니다. 위 탐지 사유를 수정하세요.";
        out.classList.add("is-blocked");
      }
    } else if (f.memo.trim().length < 2) {
      state.lastSpecMarkdown = "";
      if (out) {
        out.textContent = "요구사항 메모를 입력하면 복사 가능한 견적 요청서가 여기에 생성됩니다. (외부 서버 전송 없음)";
        out.classList.remove("is-blocked");
      }
    } else {
      var md = MB.buildSpecMarkdown(f);
      state.lastSpecMarkdown = md;
      if (out) { out.textContent = md; out.classList.remove("is-blocked"); }
    }

    if (copyBtn) copyBtn.disabled = !v.ok;
    if (saveBtn) saveBtn.disabled = !v.ok;
  }

  function renderSavedSpecs() {
    var wrap = $("spec-saved-list");
    var count = $("spec-saved-count");
    if (!wrap) return;
    clear(wrap);
    var arr = state.savedSpecs || [];
    if (count) count.textContent = "(" + arr.length + "건 · 이 브라우저에만 저장)";
    if (!arr.length) {
      wrap.appendChild(h("p", { class: "hint", text: "아직 임시 저장한 의뢰가 없습니다. 요청서를 만든 뒤 ‘의뢰 목록에 임시 저장’을 누르면 여기에 쌓입니다. 실제 전송은 되지 않습니다." }));
      return;
    }
    for (var i = 0; i < arr.length; i++) {
      (function (s) {
        wrap.appendChild(h("div", { class: "saved-spec-item" }, [
          h("span", { class: "saved-meta", text: "[" + (s.created_at || "-") + "] " + (s.categoryLabel || s.category) + " · " + s.budget + " · " + s.deadline + " · " + s.platform }),
          h("button", {
            type: "button", class: "btn btn-small", text: "복사",
            onclick: function () {
              copyText(s.markdown || "", function (ok) {
                setMsg("spec-msg", ok ? "임시 저장한 요청서를 복사했습니다." : "복사에 실패했습니다.");
              }, this);
            }
          }),
          h("button", {
            type: "button", class: "btn btn-small btn-danger", text: "삭제",
            onclick: function () {
              state.savedSpecs = state.savedSpecs.filter(function (x) { return x.id !== s.id; });
              saveSpecs();
              renderSavedSpecs();
              setMsg("spec-msg", "임시 저장한 의뢰 1건을 삭제했습니다.");
            }
          })
        ]));
      })(arr[i]);
    }
  }

  function initSpecBuilder() {
    var ids = ["spec-category", "spec-budget", "spec-deadline", "spec-platform", "spec-memo"];
    for (var i = 0; i < ids.length; i++) {
      var el = $(ids[i]);
      if (!el) continue;
      el.addEventListener("input", renderSpec);
      el.addEventListener("change", renderSpec);
    }
    var copyBtn = $("spec-copy");
    if (copyBtn) copyBtn.addEventListener("click", function () {
      var f = specFields();
      var v = MB.validateSpec(f);
      if (!v.ok) { renderSpec(); setMsg("spec-msg", v.errors[0] || "요청서를 생성할 수 없습니다."); return; }
      copyText(state.lastSpecMarkdown, function (ok) {
        if (ok) trackEvent("share_click", { action: "copy_result", tab_id: "matching" });
        setMsg("spec-msg", ok ? "견적 요청서 마크다운을 클립보드에 복사했습니다. 외부 플랫폼 의뢰 시 붙여넣어 사용하세요." : "복사에 실패했습니다. 브라우저 권한을 확인하세요.");
      }, this, $("spec-output"));
    });
    var saveBtn = $("spec-save");
    if (saveBtn) saveBtn.addEventListener("click", function () {
      var f = specFields();
      var v = MB.validateSpec(f);
      if (!v.ok) { renderSpec(); setMsg("spec-msg", v.errors[0] || "임시 저장할 수 없습니다."); return; }
      state.savedSpecs.push({
        id: uid(), created_at: f.date,
        category: f.category, categoryLabel: f.categoryLabel,
        budget: f.budget, deadline: f.deadline, platform: f.platform,
        memo: f.memo.trim(), markdown: MB.buildSpecMarkdown(f)
      });
      saveSpecs();
      if (BE && BE.recordMatchingRequest) BE.recordMatchingRequest();
      renderSavedSpecs();
      renderKpiLocal();
      setMsg("spec-msg", "의뢰 목록에 임시 저장했습니다. (localStorage · 서버 전송 없음)");
    });
    state.savedSpecs = loadSpecs();
    renderSavedSpecs();
    renderSpec();
  }

  function creatorFields() {
    return {
      nickname: $("cr-nickname") ? $("cr-nickname").value : "",
      category: $("cr-category") ? $("cr-category").value : "",
      categoryLabel: categoryLabel($("cr-category") ? $("cr-category").value : ""),
      platform: $("cr-platform") ? $("cr-platform").value : "",
      portfolioUrl: $("cr-portfolio") ? $("cr-portfolio").value : "",
      settleAck: $("cr-settle") ? $("cr-settle").checked : false,
      bio: $("cr-bio") ? $("cr-bio").value : "",
      date: todayISO()
    };
  }

  function renderCreator() {
    if (!MB) return;
    var f = creatorFields();
    var v = MB.validateCreator(f);
    var bioLen = (f.bio || "").trim().length;
    showFilterBox("cr-filter", v.filter, bioLen >= 5 ? "소개글 금칙어 없음" : "금칙어 없음 (소개글 5자 이상 입력)");

    var urlBox = $("cr-url-status");
    if (urlBox) {
      clear(urlBox);
      urlBox.classList.remove("is-flagged", "is-pass");
      var rawUrl = (f.portfolioUrl || "").trim();
      if (!rawUrl) {
        urlBox.appendChild(h("span", { class: "hint", text: "https:// 로 시작하는 포트폴리오 URL만 허용합니다. (단축링크·오픈채팅·텔레그램 불가)" }));
      } else if (v.url.ok) {
        urlBox.classList.add("is-pass");
        urlBox.appendChild(h("span", { class: "badge-pass", text: "pass · " + v.url.reason }));
      } else {
        urlBox.classList.add("is-flagged");
        urlBox.appendChild(h("span", { class: "badge-flag", text: "flagged · URL 차단" }));
        urlBox.appendChild(h("span", { class: "flag-reason", text: v.url.reason }));
      }
    }

    var out = $("cr-output");
    var copyBtn = $("cr-copy");
    if (v.ok) {
      var md = MB.buildCreatorApplicationMarkdown(f);
      state.lastCreatorMarkdown = md;
      if (out) { out.textContent = md; out.classList.remove("is-blocked"); }
    } else {
      state.lastCreatorMarkdown = "";
      if (out) {
        out.textContent = v.filter.status === "flagged"
          ? "⛔ flagged · 생성 차단 — 리딩·종목추천·목표가·수익 보장 문구 또는 개인 연락처가 감지되어 입점 신청서를 만들 수 없습니다."
          : "모든 항목을 정확히 입력하면 복사 가능한 입점 신청서가 여기에 생성됩니다.\n" + v.errors.map(function (e) { return "· " + e; }).join("\n");
        out.classList.toggle("is-blocked", v.filter.status === "flagged" || v.url.code === "blocked" || v.url.code === "scheme");
      }
    }
    if (copyBtn) copyBtn.disabled = !v.ok;
  }

  function initCreatorBuilder() {
    var ids = ["cr-nickname", "cr-category", "cr-platform", "cr-portfolio", "cr-settle", "cr-bio"];
    for (var i = 0; i < ids.length; i++) {
      var el = $(ids[i]);
      if (!el) continue;
      el.addEventListener("input", renderCreator);
      el.addEventListener("change", renderCreator);
    }
    var copyBtn = $("cr-copy");
    if (copyBtn) copyBtn.addEventListener("click", function () {
      var f = creatorFields();
      var v = MB.validateCreator(f);
      if (!v.ok) { renderCreator(); setMsg("cr-msg", v.errors[0] || "입점 신청서를 생성할 수 없습니다."); return; }
      copyText(state.lastCreatorMarkdown, function (ok) {
        setMsg("cr-msg", ok ? "입점 신청서 마크다운을 클립보드에 복사했습니다. 실제 입점 승인은 수동 검수 후 반영됩니다." : "복사에 실패했습니다. 브라우저 권한을 확인하세요.");
      }, this, $("cr-output"));
    });
    renderCreator();
  }

  function initBackendStatus() {
    var el = $("backend-status");
    if (!el || !BE) return;
    var st = BE.status();
    el.textContent = st.label;
    el.classList.toggle("is-live", !!st.live);
  }

  function renderKpiLocal() {
    var el = $("kpi-local-text");
    if (!el || !BE) return;
    var k = BE.getLocalKpi();
    el.textContent = "도구 아웃바운드 클릭 " + k.tool_outbound_clicks + "회 · 견적 요청 저장 " + k.matching_requests + "건 — 이 브라우저에만 저장되며 서버로 전송되지 않습니다.";
  }

  function initKpiLocal() {
    renderKpiLocal();
    var btn = $("kpi-csv");
    // 공개 페이지에서 로컬 KPI 카운터가 제거된 경우 조용히 건너뜀
    if (!btn) return;
    btn.addEventListener("click", function () {
      var csv = BE ? BE.kpiCsv(todayISO()) : "";
      var ok = false;
      try {
        var blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
        var url = URL.createObjectURL(blob);
        var a = document.createElement("a");
        a.href = url;
        a.download = "kpi_local_" + todayISO() + ".csv";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) { /* ignore */ } }, 1000);
        ok = true;
      } catch (e) { ok = false; }
      setMsg("kpi-csv-msg", ok
        ? "KPI 클릭 통계 CSV를 내려받기 시작했습니다. (kpi_tracker_mna.csv와 같은 17개 컬럼 · 로컬 익명 카운터)"
        : "CSV 다운로드에 실패했습니다. 브라우저 다운로드 권한을 확인하세요.");
    });
  }

  function initMatching() {
    if (!marketplace) {
      var grid = $("mkt-grid");
      if (grid) grid.appendChild(h("p", { class: "hint", text: "도구 디렉토리 데이터를 불러오지 못했습니다. data/marketplace_tools.js 파일을 확인하세요." }));
      return;
    }
    initBackendStatus();
    initMktDirectory();
    initSpecBuilder();
    initCreatorBuilder();
    initKpiLocal();
    initMatchWizard();
    renderMarketplaceGrid();
  }

  /* =========================================================
   * 6-1. 3문항 자동화·도구 맞춤 매칭 (Phase 6 — 숨고형 원탭 칩)
   * ========================================================= */
  var WIZ_PURPOSES = {
    review: { label: "매매 복기·일지", categories: ["notion_journal", "sheets_excel"] },
    automation: { label: "알림·자동화 봇", categories: ["automation_alert"] },
    tax: { label: "세금·배당 시트", categories: ["tax_calc", "sheets_excel"] }
  };
  var WIZ_BUDGETS = {
    free: { label: "무료 0원", maxUsd: 0, specBudget: "5만 원 미만" },
    low: { label: "5~10만 원", maxUsd: 70, specBudget: "5~15만" },
    mid: { label: "10~30만 원", maxUsd: 210, specBudget: "15~30만" }
  };
  var WIZ_TOOLS = {
    sheets: { label: "엑셀·구글시트", safe: "엑셀·구글시트", categories: ["sheets_excel", "tax_calc"] },
    notion: { label: "노션·Make", safe: "노션·Make", categories: ["notion_journal", "consulting", "automation_alert"] },
    telegram: { label: "텔레그램·TradingView", safe: "TradingView 웹훅과 메신저 알림", categories: ["automation_alert", "tax_calc"] }
  };
  var WIZ_MEMO_BY_PURPOSE = {
    review: "진입 근거 확인·손절 원칙 준수 체크리스트, 감정 점수(1~5), 계획 손익비를 한 화면에서 기록하고 월간 원칙 준수율을 자동 집계하는 매매 복기·일지 템플릿을 원합니다. 종목명·수익 금액은 기록하지 않으며, 종목 추천이나 매매 시점 안내는 필요 없습니다.",
    automation: "사용자가 직접 지정한 조건(가격 알림, 공시·배당 일정 등)을 메신저 봇으로 중계하는 비리딩 알림 자동화를 원합니다. 중복 차단·쿨다운·실행 로그·재시도 기능이 포함되면 좋습니다. 종목 추천·매매 신호 생성은 제외합니다.",
    tax: "해외주식 양도소득세(250만 원 공제·22%)와 증권사 수수료·환전 우대를 항목별로 비교하고, 배당금·원천징수(15.4%/15.0%)를 월별로 집계하는 세무·비용 정리 시트를 원합니다. 사용 환경은 스프레드시트나 노션을 생각하고 있습니다."
  };

  function wizBudgetFit(t, budgetKey) {
    if (budgetKey === "free") return !!t.is_free;
    if (t.is_free) return true;
    var bud = WIZ_BUDGETS[budgetKey] || WIZ_BUDGETS.low;
    return typeof t.price_min_usd === "number" && t.price_min_usd > 0 && t.price_min_usd <= bud.maxUsd;
  }
  function wizUsdToMan(usd) {
    if (typeof usd !== "number") return "";
    var man = (usd * FX_DEFAULT) / 10000;
    return (man >= 10 ? man.toFixed(0) : man.toFixed(1).replace(/\.0$/, "")) + "만 원";
  }
  function wizCompute() {
    var w = state.wizard;
    var purpose = WIZ_PURPOSES[w.purpose] || WIZ_PURPOSES.review;
    var tool = WIZ_TOOLS[w.tool] || WIZ_TOOLS.sheets;
    var list = mktTools().filter(function (t) { return t.kind !== "recruiting_slot"; });
    var rows = [];
    for (var i = 0; i < list.length; i++) {
      var t = list[i];
      var score = 0, why = [];
      if (purpose.categories.indexOf(t.category) !== -1) { score += 3; why.push("목적 ‘" + purpose.label + "’에 맞는 " + categoryLabel(t.category)); }
      if (tool.categories.indexOf(t.category) !== -1) { score += 2; why.push("사용 도구 ‘" + tool.label + "’와 일치"); }
      var fit = wizBudgetFit(t, w.budget);
      if (fit) { score += 3; why.push(w.budget === "free" ? "무료 0원" : (t.is_free ? "무료 도구" : "예산 내(약 " + wizUsdToMan(t.price_min_usd) + ")")); }
      rows.push({ tool: t, score: score, why: why, fit: fit });
    }
    rows.sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      var fa = a.tool.is_free ? 0 : 1, fb = b.tool.is_free ? 0 : 1;
      if (fa !== fb) return fa - fb;
      var pa = typeof a.tool.price_min_usd === "number" ? a.tool.price_min_usd : 99999;
      var pb = typeof b.tool.price_min_usd === "number" ? b.tool.price_min_usd : 99999;
      if (pa !== pb) return pa - pb;
      return String(a.tool.title).localeCompare(String(b.tool.title), "ko");
    });
    return rows;
  }

  function wizDraftFields(w, topTool) {
    var purpose = WIZ_PURPOSES[w.purpose] || WIZ_PURPOSES.review;
    var bud = WIZ_BUDGETS[w.budget] || WIZ_BUDGETS.free;
    var tool = WIZ_TOOLS[w.tool] || WIZ_TOOLS.sheets;
    var cat = topTool && topTool.category ? topTool.category : purpose.categories[0];
    var memo = WIZ_MEMO_BY_PURPOSE[w.purpose] + " 사용 환경: " + tool.safe + ".";
    if (topTool) memo += " 참고 상품: " + topTool.title + " (" + topTool.price_label + ").";
    var platform = topTool && topTool.platform && topTool.platform !== "내장 도구" ? topTool.platform : "크몽";
    return {
      category: cat, categoryLabel: categoryLabel(cat), budget: bud.specBudget,
      deadline: "1주", platform: platform, memo: memo, date: todayISO()
    };
  }

  function renderMatchWizard() {
    if (!marketplace) return;
    var w = state.wizard;
    var chips = document.querySelectorAll("#match-wizard [data-wiz-purpose], #match-wizard [data-wiz-budget], #match-wizard [data-wiz-tool]");
    for (var c = 0; c < chips.length; c++) {
      var chip = chips[c];
      var on = (chip.getAttribute("data-wiz-purpose") !== null && chip.getAttribute("data-wiz-purpose") === w.purpose) ||
               (chip.getAttribute("data-wiz-budget") !== null && chip.getAttribute("data-wiz-budget") === w.budget) ||
               (chip.getAttribute("data-wiz-tool") !== null && chip.getAttribute("data-wiz-tool") === w.tool);
      chip.classList.toggle("is-active", on);
      chip.setAttribute("aria-pressed", on ? "true" : "false");
    }
    var rows = wizCompute();
    var box = $("wiz-result");
    if (box) {
      clear(box);
      var top = rows.slice(0, 3);
      var noFreeFit = w.budget === "free" && !rows.some(function (r) {
        if (!r.tool.is_free) return false;
        if (r.tool.kind === "internal_tool" && w.purpose !== "automation") return true; // 내장 계산기(비용·양도세·복기 체크리스트)
        return WIZ_PURPOSES[w.purpose].categories.indexOf(r.tool.category) !== -1;
      });
      if (noFreeFit) {
        box.appendChild(h("p", { class: "quiz-assumption quiz-result-note", text: "무료 0원 조건에 맞는 ‘" + WIZ_PURPOSES[w.purpose].label + "’ 도구가 아직 없습니다. 무료 내장 계산기와 가까운 유료 대안을 가격과 함께 표시합니다." }));
      }
      for (var i = 0; i < top.length; i++) {
        (function (row, rank) {
          var t = row.tool;
          var links = h("div", { class: "quiz-rank-links" });
          if (t.kind === "internal_tool") {
            links.appendChild(h("button", {
              type: "button", class: "btn btn-small btn-primary", text: "계산기 열기 →",
              "data-wiz-open-tab": t.internal_tab || "cost"
            }));
          } else if (t.url) {
            links.appendChild(h("a", {
              class: "btn btn-small btn-primary", href: t.url, target: "_blank", rel: "noopener noreferrer",
              "data-action": "outbound", "data-tool-id": t.id,
              text: (t.platform || "외부 플랫폼") + "에서 보기 ↗"
            }));
          }
          links.appendChild(h("span", { class: "tag " + (row.fit ? "tag-good" : "tag-warn"), text: row.fit ? "예산 내" : "예산 범위 밖" }));
          box.appendChild(h("article", { class: "quiz-rank wiz-rank" + (rank === 1 ? " is-top1" : ""), "data-wiz-tool-id": t.id }, [
            h("span", { class: "quiz-rank-no", text: rank === 1 ? "추천 1순위" : "추천 " + rank + "순위" }),
            h("h4", { class: "quiz-rank-name", text: t.title }),
            h("span", { class: "quiz-rank-app", text: (t.platform || "내장 도구") + " · " + categoryLabel(t.category) + " · " + (t.disclosure_badge || "") }),
            h("span", { class: "quiz-rank-cost", text: t.price_label || "가격 문의" }),
            h("p", { class: "quiz-rank-reason", text: (row.why.length ? row.why.join(" · ") : "조건 일치 항목 없음 — 참고용") }),
            h("p", { class: "quiz-rank-break", text: t.short_desc || "" }),
            links
          ]));
        })(top[i], i + 1);
      }
    }
    // 복붙용 의뢰서
    var topTool = rows.length ? rows[0].tool : null;
    var fields = wizDraftFields(w, topTool);
    var v = MB.validateSpec(fields);
    var out = $("wiz-draft");
    var copyBtn = $("wiz-copy");
    if (v.ok && v.filter.status !== "flagged") {
      state.lastWizDraft = MB.buildSpecMarkdown(fields);
      state.lastWizDraftFields = fields;
      if (out) { out.textContent = state.lastWizDraft; out.classList.remove("is-blocked"); }
      showFilterBox("wiz-filter", v.filter, "filter_leading.js 통과 · 복사 가능");
    } else {
      state.lastWizDraft = "";
      if (out) { out.textContent = "의뢰서를 만들 수 없습니다: " + (v.errors[0] || "필터 차단"); out.classList.add("is-blocked"); }
      showFilterBox("wiz-filter", v.filter);
    }
    if (copyBtn) copyBtn.disabled = !state.lastWizDraft;
  }

  function initMatchWizard() {
    var card = $("match-wizard");
    if (!card) return;
    card.addEventListener("click", function (ev) {
      var t = ev.target;
      while (t && t !== card && (!t.getAttribute || (t.getAttribute("data-wiz-purpose") === null && t.getAttribute("data-wiz-budget") === null && t.getAttribute("data-wiz-tool") === null && t.getAttribute("data-wiz-open-tab") === null && t.getAttribute("data-action") === null))) t = t.parentNode;
      if (!t || t === card) return;
      if (t.getAttribute("data-wiz-purpose") !== null) { state.wizard.purpose = t.getAttribute("data-wiz-purpose"); renderMatchWizard(); return; }
      if (t.getAttribute("data-wiz-budget") !== null) { state.wizard.budget = t.getAttribute("data-wiz-budget"); renderMatchWizard(); return; }
      if (t.getAttribute("data-wiz-tool") !== null) { state.wizard.tool = t.getAttribute("data-wiz-tool"); renderMatchWizard(); return; }
      if (t.getAttribute("data-wiz-open-tab") !== null) { setTab(t.getAttribute("data-wiz-open-tab") || "cost", { scrollPanel: true }); return; }
      if (t.getAttribute("data-action") === "outbound") {
        if (BE && BE.logToolClick) BE.logToolClick("tool", t.getAttribute("data-tool-id"), "partner_tool");
        if (t.getAttribute("data-tool-id") === "own_littly_jusikmate_sheet") trackSheetCtaClick("tab6");
        renderKpiLocal();
      }
    });
    var copyBtn = $("wiz-copy");
    if (copyBtn) copyBtn.addEventListener("click", function () {
      if (!state.lastWizDraft) { setMsg("wiz-msg", "의뢰서가 생성되지 않았습니다. 문항을 다시 선택하세요."); return; }
      copyText(state.lastWizDraft, function (ok) {
        if (ok) {
          trackEvent("share_click", { action: "copy_result", tab_id: "matching" });
          copyBtn.textContent = "결과 복사 ✓";
          copyBtn.classList.add("is-copied");
          setMsg("wiz-msg", "의뢰서를 클립보드에 복사했습니다. 외부 플랫폼 의뢰 시 붙여넣어 사용하세요.");
          if (copyBtn._wizTimer) clearTimeout(copyBtn._wizTimer);
          copyBtn._wizTimer = setTimeout(function () { copyBtn.textContent = "결과 복사"; copyBtn.classList.remove("is-copied"); }, 2200);
        } else {
          setMsg("wiz-msg", "복사에 실패했습니다. 브라우저 권한을 확인하세요.");
        }
      }, null, $("wiz-draft"));
    });
    var openBuilder = $("wiz-open-builder");
    if (openBuilder) openBuilder.addEventListener("click", function () {
      var f = state.lastWizDraftFields || wizDraftFields(state.wizard, wizCompute()[0] ? wizCompute()[0].tool : null);
      var map = { "spec-category": f.category, "spec-budget": f.budget, "spec-deadline": f.deadline, "spec-platform": f.platform, "spec-memo": f.memo };
      for (var id in map) {
        if (!Object.prototype.hasOwnProperty.call(map, id)) continue;
        var el = $(id);
        if (el) { el.value = map[id]; }
      }
      var memoEl = $("spec-memo");
      if (memoEl) { try { memoEl.dispatchEvent(new Event("input", { bubbles: true })); } catch (e) { /* ignore */ } }
      var builder = $("spec-builder");
      if (builder) builder.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    renderMatchWizard();
  }

  /* =========================================================
   * 결제 채널 손익분기 계산 (접이식 섹션)
   * ========================================================= */
  function renderPayCalc() {
    var input = $("in-payvolume");
    var body = $("pay-calc-body");
    var note = $("pay-calc-note");
    if (!input || !body) return;
    input.value = comma(state.payVolume);
    clear(body);
    var volume = Math.max(0, state.payVolume);
    var cmp = C.paymentComparison(volume, true);
    for (var i = 0; i < cmp.results.length; i++) {
      var r = cmp.results[i];
      var diff = r.savingsVsLittlyBase;
      var diffText = r.id === "littly" ? "기준선" : (diff > 0 ? "−" + won(diff) + " 절감" : (diff < 0 ? "+" + won(-diff) + " 더 비쌈" : "동일"));
      var beText = "";
      if (r.id !== "littly") {
        beText = r.breakEvenVsLittlyBase === Infinity || volume === 0
          ? ""
          : (r.breakEvenVsLittlyBase > 0 ? " (손익분기 " + (r.breakEvenVsLittlyBase >= 100000000 ? (r.breakEvenVsLittlyBase / 100000000).toFixed(1) + "억" : Math.round(r.breakEvenVsLittlyBase / 10000).toLocaleString("ko-KR") + "만 원") + ")" : "");
      }
      body.appendChild(h("tr", null, [
        h("th", { scope: "row", text: r.name }),
        h("td", { class: "num" }, [won(r.fee), beText ? h("span", { class: "hint", text: beText }) : null]),
        h("td", { class: "num", text: pctText(r.effectiveRatePct, 2) }),
        h("td", { class: "num", text: won(r.net) }),
        h("td", { class: "num", text: diffText })
      ]));
    }
    note.textContent = volume === 0
      ? "연 거래액을 입력하면 첫해 고정비를 포함한 채널별 비용이 계산됩니다."
      : "첫해 고정비 포함 기준입니다. 리틀리 기본(8.69%) 대비 절감액이 +면 리틀리가 더 비쌉니다. 리틀리는 누적 거래액 구간(1천만/1억/10억/30억)에서 요율이 내려갑니다. 포트원 패키지 조건은 변동 가능하므로 실제 포트원에 확인하세요.";
  }

  function initPayCalc() {
    var input = $("in-payvolume");
    // 공개 페이지에서 내부 운영 참고(결제 채널) 섹션이 제거된 경우 조용히 건너뜀
    if (!input) return;
    renderPayCalc();
    input.addEventListener("input", function () {
      state.payVolume = parseDigits(input.value);
      saveSettings();
      renderPayCalc();
    });
    input.addEventListener("blur", function () { input.value = comma(state.payVolume); });
  }

  /* =========================================================
   * 출처 / 미확인 항목
   * ========================================================= */
  function renderSources() {
    if (!data) return;
    var list = $("sources-list");
    clear(list);
    for (var i = 0; i < data.sources.length; i++) {
      var s = data.sources[i];
      list.appendChild(h("li", null, [
        h("a", { href: s.url, target: "_blank", rel: "noopener noreferrer nofollow", text: s.label + " ↗" }),
        " · 확인 " + s.checked_on
      ]));
    }
    var meta = $("sources-meta");
    if (meta) meta.textContent = "데이터 기준일 " + data.meta.as_of + " · 매월 첫째 주 갱신 · 증권사 공지 변경 시 수시 반영";
    var pill = $("asof-pill");
    if (pill) pill.textContent = data.meta.as_of + " 기준";

    var unv = $("unverified-list");
    if (unv) {
      clear(unv);
      for (var k = 0; k < data.unverified.length; k++) {
        unv.appendChild(h("li", { text: data.unverified[k] }));
      }
    }
  }

  /* =========================================================
   * 로컬 JSON 백업 · 복원 (탭 4 · 서버 전송 없음)
   * ========================================================= */
  function isPlainObject(v) {
    return !!v && typeof v === "object" && !Array.isArray(v);
  }
  function backupNumber(v, fallback, lo, hi, integer) {
    var n = typeof v === "number" && isFinite(v) ? v : fallback;
    n = Math.max(lo, Math.min(hi, n));
    return integer ? Math.round(n) : n;
  }
  function backupString(v, maxLen) {
    return typeof v === "string" ? v.slice(0, maxLen) : "";
  }
  function backupEnum(v, allowed, fallback) {
    return allowed.indexOf(v) !== -1 ? v : fallback;
  }
  function normalizeBackupSettings(s) {
    var legacyFx = (typeof s.taxFxRate === "number" && isFinite(s.taxFxRate)) ? Math.max(1, Math.min(100000, s.taxFxRate)) : null;
    var taxFxBuy = backupNumber(s.taxFxBuy, legacyFx !== null ? legacyFx : state.taxFxBuy, 1, 100000, false);
    var taxFxSell = backupNumber(s.taxFxSell, legacyFx !== null ? legacyFx : state.taxFxSell, 1, 100000, false);
    return {
      market: backupEnum(s.market, ["us", "domestic"], state.market),
      amountKRW: backupNumber(s.amountKRW, state.amountKRW, 1, 1e12, false),
      trades: backupNumber(s.trades, state.trades, 1, 10000, true),
      scenario: backupEnum(s.scenario, ["base", "event"], state.scenario),
      fxMode: backupEnum(s.fxMode, ["offhours", "regular"], state.fxMode),
      fxRate: backupNumber(s.fxRate, state.fxRate, 1, 100000, false),
      fxUserEdited: typeof s.fxUserEdited === "boolean" ? s.fxUserEdited : state.fxUserEdited,
      includeFx: typeof s.includeFx === "boolean" ? s.includeFx : state.includeFx,
      includeTax: typeof s.includeTax === "boolean" ? s.includeTax : state.includeTax,
      compareSort: backupEnum(s.compareSort, ["name", "domestic_event", "domestic_base", "us_event", "us_base", "fx_event"], state.compareSort),
      taxProfitUsd: backupNumber(s.taxProfitUsd, state.taxProfitUsd, -1e12, 1e12, false),
      taxFxBuy: taxFxBuy,
      taxFxSell: taxFxSell,
      taxBuyUsd: backupNumber(s.taxBuyUsd, 0, 0, 1e12, false),
      taxCostKRW: backupNumber(s.taxCostKRW, 0, 0, 1e15, false),
      taxFxRate: taxFxSell, // 옛 백업 형식 호환용 별칭
      payVolume: backupNumber(s.payVolume, state.payVolume, 0, 1e15, false)
    };
  }
  function normalizeBackupReview(arr) {
    var out = [];
    var flaggedNotes = 0;
    var seen = {};
    var list = arr.slice(0, BACKUP_LIMITS.review);
    for (var i = 0; i < list.length; i++) {
      var e = C.sanitizeEntry(list[i]);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(e.date)) e.date = "";
      if (e.note) {
        var check = F.check(e.note);
        if (check.status === "flagged") { e.note = ""; flaggedNotes++; }
      }
      if (!e.id || seen[e.id]) e.id = uid();
      seen[e.id] = true;
      out.push(e);
    }
    return { entries: out, flaggedNotes: flaggedNotes };
  }
  function normalizeBackupSpecs(arr) {
    var out = [];
    var list = arr.slice(0, BACKUP_LIMITS.specs);
    for (var i = 0; i < list.length; i++) {
      var s = list[i];
      if (!isPlainObject(s)) continue;
      out.push({
        id: backupString(s.id, 60) || uid(),
        created_at: /^\d{4}-\d{2}-\d{2}$/.test(s.created_at) ? s.created_at : "",
        category: backupString(s.category, 40),
        categoryLabel: backupString(s.categoryLabel, 60),
        budget: backupString(s.budget, 60),
        deadline: backupString(s.deadline, 60),
        platform: backupString(s.platform, 60),
        memo: backupString(s.memo, 1000),
        markdown: backupString(s.markdown, 20000)
      });
    }
    return out;
  }
  function normalizeBackupCompound(c) {
    return {
      initial: backupNumber(c.initial, COMPOUND_DEFAULTS.initial, 0, 1e15, false),
      monthly: backupNumber(c.monthly, COMPOUND_DEFAULTS.monthly, 0, 1e15, false),
      ratePct: backupNumber(c.ratePct, COMPOUND_DEFAULTS.ratePct, 0, 30, false),
      years: backupNumber(c.years, COMPOUND_DEFAULTS.years, 1, 40, true),
      compounding: backupEnum(c.compounding, ["monthly", "annual"], COMPOUND_DEFAULTS.compounding),
      reflectInflation: typeof c.reflectInflation === "boolean" ? c.reflectInflation : COMPOUND_DEFAULTS.reflectInflation,
      inflationPct: backupNumber(c.inflationPct, COMPOUND_DEFAULTS.inflationPct, 0, 10, false),
      applyTax: typeof c.applyTax === "boolean" ? c.applyTax : COMPOUND_DEFAULTS.applyTax
    };
  }
  function normalizeBackupAvgdown(a) {
    var presetId = C.AVGDOWN_PRESETS[a.market] ? a.market : "kospi";
    var preset = C.AVGDOWN_PRESETS[presetId];
    var buys = [];
    if (Array.isArray(a.buys)) {
      for (var i = 0; i < Math.min(C.AVGDOWN_MAX_BUYS, a.buys.length); i++) {
        var b = isPlainObject(a.buys[i]) ? a.buys[i] : {};
        buys.push({
          price: backupNumber(b.price, 0, 0, 1e9, false),
          qty: backupNumber(b.qty, 0, 0, 1e12, false)
        });
      }
    }
    if (!buys.length) buys = [{ price: 0, qty: 0 }];
    return {
      market: presetId,
      feePct: backupNumber(a.feePct, preset.feePct, 0, 10, false),
      taxPct: backupNumber(a.taxPct, preset.taxPct, 0, 10, false),
      includeFee: typeof a.includeFee === "boolean" ? a.includeFee : true,
      avgPrice: backupNumber(a.avgPrice, C.AVGDOWN_DEFAULTS.avgPrice, 0, 1e9, false),
      qty: backupNumber(a.qty, C.AVGDOWN_DEFAULTS.qty, 0, 1e12, false),
      buys: buys,
      currentPrice: backupNumber(a.currentPrice, 0, 0, 1e9, false),
      targetAvg: backupNumber(a.targetAvg, 0, 0, 1e9, false)
    };
  }
  function normalizeBackupDividend(d) {
    var list = [];
    if (Array.isArray(d.holdings)) {
      for (var i = 0; i < Math.min(C.DIVIDEND_MAX_HOLDINGS, d.holdings.length); i++) {
        var hh = isPlainObject(d.holdings[i]) ? d.holdings[i] : {};
        list.push({
          name: backupString(hh.name, 40),
          kind: C.DIVIDEND_KINDS[hh.kind] ? hh.kind : "kr",
          principal: backupNumber(hh.principal, 0, 0, 1e15, false),
          yieldPct: backupNumber(hh.yieldPct, 0, 0, 50, false),
          freq: C.DIVIDEND_FREQS[hh.freq] ? hh.freq : "quarterly",
          customRatePct: backupNumber(hh.customRatePct, 15.4, 0, 100, false)
        });
      }
    }
    if (!list.length) list = cloneJSON(C.DIVIDEND_DEFAULTS.holdings);
    return {
      fxRate: backupNumber(d.fxRate, C.DIVIDEND_DEFAULTS.fxRate, 1, 100000, false),
      extraIncome: backupNumber(d.extraIncome, 0, 0, 1e15, false),
      targetMonthly: backupNumber(d.targetMonthly, C.DIVIDEND_DEFAULTS.targetMonthly, 0, 1e12, false),
      holdings: list
    };
  }

  function buildBackupPayload() {
    return {
      schema: BACKUP_SCHEMA,
      app: BACKUP_APP,
      exportedAt: new Date().toISOString(),
      data: {
        settings: {
          market: state.market, amountKRW: state.amountKRW, trades: state.trades,
          scenario: state.scenario, fxMode: state.fxMode, fxRate: state.fxRate,
          fxUserEdited: !!state.fxUserEdited,
          includeFx: state.includeFx, includeTax: state.includeTax,
          compareSort: state.compareSort, taxProfitUsd: state.taxProfitUsd,
          taxFxBuy: state.taxFxBuy, taxFxSell: state.taxFxSell, taxBuyUsd: state.taxBuyUsd, taxCostKRW: state.taxCostKRW,
          taxFxRate: state.taxFxSell, payVolume: state.payVolume
        },
        review: state.reviewEntries,
        specs: state.savedSpecs,
        compound: state.compound,
        avgdown: state.avgdown,
        dividend: state.dividend
      }
    };
  }

  var backupToastTimer = null;
  function showBackupToast(text, isError) {
    var el = $("backup-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "backup-toast";
      el.className = "copy-toast";
      el.setAttribute("role", "status");
      el.setAttribute("aria-live", "polite");
      document.body.appendChild(el);
    }
    el.textContent = text;
    el.classList.toggle("is-error", !!isError);
    el.classList.add("is-show");
    if (backupToastTimer) clearTimeout(backupToastTimer);
    backupToastTimer = setTimeout(function () { el.classList.remove("is-show"); }, 2800);
  }
  function showBackupStatus(text, isError) {
    var msg = $("backup-msg");
    if (msg) {
      msg.textContent = text || "";
      msg.classList.toggle("is-error", !!isError);
      msg.classList.toggle("is-good", !isError && !!text);
    }
    if (text) showBackupToast(text, isError);
  }

  function exportBackup() {
    var payload = buildBackupPayload();
    var json = JSON.stringify(payload, null, 2);
    var blob = new Blob([json], { type: "application/json;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "stock-compare-hub-backup-" + todayISO() + ".json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) { /* ignore */ } }, 1000);
    // Phase 14.1 — 마지막 백업 시각을 로컬에 기록 → 상단 배너에 '마지막 백업 YYYY-MM-DD HH:MM' 표시 (서버 전송 없음)
    safeSet(BACKUP_LAST_KEY, payload.exportedAt);
    renderReviewSyncHint();
    showBackupStatus("백업 파일을 내려받았습니다. (복기 " + state.reviewEntries.length + "건 · 의뢰 초안 " + state.savedSpecs.length + "건)", false);
  }

  function validateAndNormalizeBackup(obj) {
    if (!isPlainObject(obj)) return { ok: false, error: "백업 파일 형식이 올바르지 않습니다." };
    if (obj.app !== BACKUP_APP) return { ok: false, error: "이 사이트의 백업 파일이 아닙니다." };
    if (obj.schema !== BACKUP_SCHEMA) return { ok: false, error: "지원하지 않는 백업 버전입니다. (schema v1 필요)" };
    if (!isPlainObject(obj.data)) return { ok: false, error: "백업 데이터가 비어 있거나 손상되었습니다." };
    var src = obj.data;
    var out = { settings: null, review: null, specs: null, compound: null, avgdown: null, dividend: null };
    var flaggedNotes = 0;
    if (src.settings !== undefined) {
      if (!isPlainObject(src.settings)) return { ok: false, error: "설정 데이터 형식이 올바르지 않습니다." };
      out.settings = normalizeBackupSettings(src.settings);
    }
    if (src.review !== undefined) {
      if (!Array.isArray(src.review)) return { ok: false, error: "복기 기록 데이터 형식이 올바르지 않습니다." };
      var nr = normalizeBackupReview(src.review);
      out.review = nr.entries;
      flaggedNotes = nr.flaggedNotes;
    }
    if (src.specs !== undefined) {
      if (!Array.isArray(src.specs)) return { ok: false, error: "의뢰 초안 데이터 형식이 올바르지 않습니다." };
      out.specs = normalizeBackupSpecs(src.specs);
    }
    if (src.compound !== undefined) {
      if (!isPlainObject(src.compound)) return { ok: false, error: "복리 데이터 형식이 올바르지 않습니다." };
      out.compound = normalizeBackupCompound(src.compound);
    }
    if (src.avgdown !== undefined) {
      if (!isPlainObject(src.avgdown)) return { ok: false, error: "물타기 데이터 형식이 올바르지 않습니다." };
      out.avgdown = normalizeBackupAvgdown(src.avgdown);
    }
    if (src.dividend !== undefined) {
      if (!isPlainObject(src.dividend)) return { ok: false, error: "배당 데이터 형식이 올바르지 않습니다." };
      out.dividend = normalizeBackupDividend(src.dividend);
    }
    if (!out.settings && !out.review && !out.specs && !out.compound && !out.avgdown && !out.dividend) {
      return { ok: false, error: "복원할 데이터 키가 없습니다." };
    }
    return { ok: true, data: out, flaggedNotes: flaggedNotes };
  }

  function syncSettingsInputs() {
    var amountEl = $("in-amount");
    var tradesEl = $("in-trades");
    var fxEl = $("in-fx");
    if (amountEl) amountEl.value = comma(state.amountKRW);
    if (tradesEl) tradesEl.value = String(state.trades);
    if (fxEl) fxEl.value = String(state.fxRate);
    var fxInc = $("in-fxinclude");
    if (fxInc) fxInc.checked = state.includeFx;
    var taxInc = $("in-taxinclude");
    if (taxInc) taxInc.checked = state.includeTax;
    syncSeg("[data-market]", "market", state.market);
    syncSeg("[data-scenario]", "scenario", state.scenario);
    syncSeg("[data-fxmode]", "fxmode", state.fxMode);
    var profitEl = $("in-profit");
    if (profitEl) profitEl.value = String(state.taxProfitUsd);
    var taxFxBuyEl = $("in-taxfx-buy");
    if (taxFxBuyEl) taxFxBuyEl.value = String(state.taxFxBuy);
    var taxFxEl = $("in-taxfx");
    if (taxFxEl) taxFxEl.value = String(state.taxFxSell);
    var taxBuyEl = $("in-taxbuy");
    if (taxBuyEl) taxBuyEl.value = String(state.taxBuyUsd);
    var taxCostEl = $("in-taxcost");
    if (taxCostEl) taxCostEl.value = String(state.taxCostKRW);
    var sortEl = $("cmp-sort");
    if (sortEl) sortEl.value = state.compareSort;
    var payEl = $("in-payvolume");
    if (payEl) payEl.value = comma(state.payVolume);
  }
  function syncCompoundInputsFromState() {
    var c = state.compound;
    var initialEl = $("cp-initial"), monthlyEl = $("cp-monthly"), rateEl = $("cp-rate"), yearsEl = $("cp-years"), inflEl = $("cp-infl");
    if (initialEl) initialEl.value = comma(c.initial);
    if (monthlyEl) monthlyEl.value = comma(c.monthly);
    if (rateEl) rateEl.value = String(c.ratePct);
    if (yearsEl) yearsEl.value = String(c.years);
    if (inflEl) { inflEl.value = String(c.inflationPct); inflEl.disabled = !c.reflectInflation; }
    var inflToggle = $("cp-infl-toggle");
    if (inflToggle) inflToggle.checked = c.reflectInflation;
    var taxToggle = $("cp-tax-toggle");
    if (taxToggle) taxToggle.checked = c.applyTax;
  }

  function applyBackupData(d) {
    if (d.settings) {
      var st = d.settings;
      state.market = st.market; state.amountKRW = st.amountKRW; state.trades = st.trades;
      state.scenario = st.scenario; state.fxMode = st.fxMode; state.fxRate = st.fxRate;
      state.fxUserEdited = !!st.fxUserEdited;
      state.includeFx = st.includeFx; state.includeTax = st.includeTax;
      state.compareSort = st.compareSort; state.taxProfitUsd = st.taxProfitUsd;
      state.taxFxBuy = st.taxFxBuy; state.taxFxSell = st.taxFxSell; state.taxBuyUsd = st.taxBuyUsd; state.taxCostKRW = st.taxCostKRW;
      state.payVolume = st.payVolume;
      saveSettings();
      syncSettingsInputs();
      renderCalculator();
      renderCompare();
      renderTax();
      renderPayCalc();
    }
    if (d.review) {
      state.reviewEntries = d.review;
      saveReview();
      renderReviewStats();
      renderReviewTable();
    }
    if (d.specs) {
      state.savedSpecs = d.specs;
      saveSpecs();
      renderSavedSpecs();
      renderKpiLocal();
    }
    if (d.compound) {
      var c = state.compound;
      c.initial = d.compound.initial; c.monthly = d.compound.monthly; c.ratePct = d.compound.ratePct;
      c.years = d.compound.years; c.compounding = d.compound.compounding;
      c.reflectInflation = d.compound.reflectInflation; c.inflationPct = d.compound.inflationPct;
      c.applyTax = d.compound.applyTax;
      saveCompound();
      syncCompoundInputsFromState();
      renderCompound();
    }
    if (d.avgdown) {
      var a = state.avgdown;
      a.market = d.avgdown.market; a.feePct = d.avgdown.feePct; a.taxPct = d.avgdown.taxPct;
      a.includeFee = d.avgdown.includeFee; a.avgPrice = d.avgdown.avgPrice; a.qty = d.avgdown.qty;
      a.buys = cloneJSON(d.avgdown.buys); a.currentPrice = d.avgdown.currentPrice; a.targetAvg = d.avgdown.targetAvg;
      saveAvgDown();
      syncAvgDownInputs();
      renderAvgDown();
    }
    if (d.dividend) {
      var dv = state.dividend;
      dv.fxRate = d.dividend.fxRate; dv.extraIncome = d.dividend.extraIncome;
      dv.targetMonthly = d.dividend.targetMonthly; dv.holdings = cloneJSON(d.dividend.holdings);
      saveDividend();
      syncDividendInputs();
      renderDividend();
    }
  }

  function processBackupText(text) {
    if (typeof text !== "string" || !text.trim()) {
      showBackupStatus("빈 파일입니다. 백업 JSON 파일을 선택해 주세요.", true);
      return;
    }
    var obj;
    try { obj = JSON.parse(text); } catch (e) {
      showBackupStatus("손상된 JSON 파일입니다. 백업 파일을 다시 내려받아 주세요.", true);
      return;
    }
    var v = validateAndNormalizeBackup(obj);
    if (!v.ok) { showBackupStatus(v.error, true); return; }
    var summary = "복기 " + (v.data.review ? v.data.review.length : 0) + "건 · 의뢰 초안 " + (v.data.specs ? v.data.specs.length : 0) + "건";
    if (typeof window.confirm === "function" && !window.confirm("현재 이 브라우저에 저장된 복기 기록·계산기 입력값을 백업 파일 내용으로 바꿉니다. 계속할까요?")) {
      showBackupStatus("백업 불러오기를 취소했습니다.", false);
      return;
    }
    try { applyBackupData(v.data); } catch (e2) { showBackupStatus("백업을 적용하는 중 문제가 발생했습니다.", true); return; }
    var after = "백업을 불러왔습니다. (" + summary + ")";
    if (v.flaggedNotes > 0) after += " · 금칙어 메모 " + v.flaggedNotes + "건 제거";
    showBackupStatus(after, false);
  }

  function handleBackupFile(file) {
    if (!file) return;
    if (file.size > BACKUP_MAX_BYTES) {
      showBackupStatus("파일이 너무 큽니다. 2MB 이하의 백업 JSON만 불러올 수 있습니다.", true);
      return;
    }
    if (typeof file.text === "function") {
      file.text().then(function (txt) { processBackupText(txt); }, function () {
        showBackupStatus("파일을 읽지 못했습니다.", true);
      });
    } else {
      var reader = new FileReader();
      reader.onload = function () { processBackupText(String(reader.result || "")); };
      reader.onerror = function () { showBackupStatus("파일을 읽지 못했습니다.", true); };
      reader.readAsText(file);
    }
  }

  function initBackup() {
    var exportBtn = $("backup-export");
    var importInput = $("backup-import");
    if (exportBtn) exportBtn.addEventListener("click", exportBackup);
    if (importInput) importInput.addEventListener("change", function () {
      var file = importInput.files && importInput.files[0];
      handleBackupFile(file);
      importInput.value = "";
    });
    // Phase 14.1 — 복기 상단 배너의 빠른 버튼 2개: 기존 백업 동작·파일 선택을 그대로 호출
    var quickExport = $("review-sync-export");
    var quickImport = $("review-sync-import");
    if (quickExport) quickExport.addEventListener("click", exportBackup);
    if (quickImport && importInput) quickImport.addEventListener("click", function () { importInput.click(); });
  }

  /* =========================================================
   * Phase 6 — 1클릭 공유 카드 PNG (HTML5 Canvas 1080×1080, 100% 로컬)
   * ========================================================= */
  var SHARE_SIZE = 1080;
  var SHARE_FONT = "'Noto Sans KR', 'Noto Sans CJK KR', 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif";
  function shareRoundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function shareFont(ctx, weight, size) { ctx.font = weight + " " + size + "px " + SHARE_FONT; }
  function shareFit(ctx, text, weight, size, maxW, minSize) {
    var s = size;
    while (s > (minSize || 24)) {
      shareFont(ctx, weight, s);
      if (ctx.measureText(text).width <= maxW) break;
      s -= 2;
    }
    shareFont(ctx, weight, s);
    return s;
  }
  function shareCardData(kind) {
    if (kind === "compound" && state.lastCompoundResult) {
      var r = state.lastCompoundResult;
      var shown = r.applyTax ? r.afterTaxBalance : r.finalBalance;
      return {
        file: "jusikmate-compound", title: "복리·적립식 시뮬레이션",
        sub: "초기 " + won(r.initial) + " + 월 " + won(r.monthly) + " · 연 " + r.annualRatePct.toFixed(1) + "% · " + r.years + "년 · " + (r.compounding === "monthly" ? "월 복리" : "연 복리"),
        heroLabel: r.applyTax ? "최종 평가금액 (세후 추정)" : "최종 평가금액",
        heroValue: won(shown),
        heroSub: r.applyTax ? ("세전 " + won(r.finalBalance) + " − 양도세 " + won(r.tax)) : ("총 납입 원금의 ×" + r.multiple.toFixed(2) + "배 · 수익률 +" + r.profitPct.toFixed(1) + "%"),
        stats: [
          { label: "총 납입 원금", value: won(r.totalPrincipal) },
          { label: "누적 복리 수익", value: won(r.totalProfit) },
          { label: r.reflectInflation ? "물가 반영 실질가치" : "실질가치 (물가 미반영)", value: r.reflectInflation ? won(r.realValue) : won(r.finalBalance) }
        ]
      };
    }
    if (kind === "avgdown" && state.lastAvgDownResult) {
      var a = state.lastAvgDownResult;
      var extra = a.buys.length ? " · 추가 매수 " + a.buys.length + "회" : "";
      return {
        file: "jusikmate-avgdown", title: "물타기·평단가 계산",
        sub: a.marketLabel + " · 기존 평단 " + C.formatPrice(a.avgPrice, a.currency) + " × " + C.formatQty(a.qty) + "주" + extra,
        heroLabel: "새 평균단가", heroValue: C.formatPrice(a.newAvg, a.currency),
        heroSub: "평단 변화 " + fmtSignedPct(a.avgChangePct) + " · 총 보유 " + C.formatQty(a.totalQty) + "주",
        stats: [
          { label: "실질 본전가", value: C.formatPrice(a.breakevenPrice, a.currency) },
          { label: "본전 회복 필요", value: a.currentPrice > 0 ? fmtSignedPct(a.recoverToBreakevenPct) : "—" },
          { label: "총 매수금", value: C.formatPrice(a.totalAmount, a.currency) }
        ]
      };
    }
    if (kind === "dividend" && state.lastDividendResult) {
      var d = state.lastDividendResult;
      return {
        file: "jusikmate-dividend", title: "배당·월배당 시뮬레이션",
        sub: "총 투자 원금 " + won(d.totalPrincipal) + " · 종목 " + d.holdings.length + "개 · 평균 세후 배당률 " + d.netYieldPct.toFixed(2) + "% (가정)",
        heroLabel: "세후 월평균 배당금 (가정)", heroValue: won(d.totalNetMonthly),
        heroSub: "세전 연 배당 " + won(d.totalGross) + " · 세후 연 배당 " + won(d.totalNet),
        stats: [
          { label: "원천징수 세액", value: won(d.totalTax) },
          { label: "금융소득 판정", value: d.statusLabel },
          { label: "1,000만 원까지 여유", value: won(d.headroom1) }
        ]
      };
    }
    return null;
  }
  function drawShareCard(kind) {
    var d = shareCardData(kind);
    if (!d) return null;
    var c = document.createElement("canvas");
    c.width = SHARE_SIZE; c.height = SHARE_SIZE;
    var ctx = c.getContext("2d");
    if (!ctx) return null;
    var g = ctx.createLinearGradient(0, 0, SHARE_SIZE, SHARE_SIZE);
    g.addColorStop(0, "#1B64DA"); g.addColorStop(1, "#0D47C8");
    ctx.fillStyle = g; ctx.fillRect(0, 0, SHARE_SIZE, SHARE_SIZE);
    var rg = ctx.createRadialGradient(930, 110, 10, 930, 110, 540);
    rg.addColorStop(0, "rgba(120,180,255,.42)"); rg.addColorStop(1, "rgba(120,180,255,0)");
    ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(930, 110, 540, 0, Math.PI * 2); ctx.fill();
    ctx.textBaseline = "middle";
    // 브랜드
    shareRoundRect(ctx, 64, 56, 76, 76, 20); ctx.fillStyle = "#ffffff"; ctx.fill();
    ctx.fillStyle = "#1B64DA"; ctx.font = "900 34px Arial, Helvetica, sans-serif"; ctx.textAlign = "center";
    ctx.fillText("JM", 64 + 38, 56 + 40);
    ctx.textAlign = "left"; ctx.fillStyle = "#ffffff"; shareFont(ctx, "900", 40);
    ctx.fillText("주식메이트", 158, 56 + 39);
    ctx.textAlign = "right"; ctx.fillStyle = "rgba(255,255,255,.86)"; shareFont(ctx, "600", 26);
    ctx.fillText("2027-01-01 기준", 1080 - 64, 56 + 39);
    // 제목 · 부제
    ctx.textAlign = "left"; ctx.fillStyle = "#ffffff";
    shareFit(ctx, d.title, "900", 68, 952, 40);
    ctx.fillText(d.title, 64, 206);
    ctx.fillStyle = "rgba(255,255,255,.88)";
    shareFit(ctx, d.sub, "600", 28, 952, 20);
    ctx.fillText(d.sub, 64, 276);
    // 메인 카드
    shareRoundRect(ctx, 64, 322, 952, 322, 40); ctx.fillStyle = "#ffffff"; ctx.fill();
    ctx.fillStyle = "#5A6572"; shareFont(ctx, "700", 30);
    ctx.fillText(d.heroLabel, 106, 376);
    ctx.fillStyle = "#0D47C8";
    shareFit(ctx, d.heroValue, "900", 96, 868, 44);
    ctx.fillText(d.heroValue, 106, 470);
    ctx.fillStyle = "#5A6572";
    shareFit(ctx, d.heroSub, "600", 28, 868, 20);
    ctx.fillText(d.heroSub, 106, 588);
    // 통계 3칸
    var bw = (952 - 48) / 3;
    for (var i = 0; i < 3 && i < d.stats.length; i++) {
      var x = 64 + i * (bw + 24), y = 674, bh = 162;
      shareRoundRect(ctx, x, y, bw, bh, 28);
      ctx.fillStyle = "rgba(255,255,255,.16)"; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = "rgba(255,255,255,.30)"; ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,.86)"; ctx.textAlign = "left";
      shareFit(ctx, d.stats[i].label, "600", 24, bw - 40, 16);
      ctx.fillText(d.stats[i].label, x + 24, y + 46);
      ctx.fillStyle = "#ffffff";
      shareFit(ctx, d.stats[i].value, "800", 38, bw - 40, 20);
      ctx.fillText(d.stats[i].value, x + 24, y + 108);
    }
    // 워터마크 · 고지
    ctx.textAlign = "left"; ctx.fillStyle = "#ffffff";
    shareFit(ctx, "주식메이트 · https://bodyengineerskr-sudo.github.io/stock-compare-hub/ · 정보 제공 목적(가정치)", "800", 28, 952, 18);
    ctx.fillText("주식메이트 · https://bodyengineerskr-sudo.github.io/stock-compare-hub/ · 정보 제공 목적(가정치)", 64, 928);
    ctx.fillStyle = "rgba(255,255,255,.82)";
    shareFit(ctx, "수익률/결과는 가정치이며 투자를 보장하지 않습니다", "500", 25, 952, 18);
    ctx.fillText("수익률/결과는 가정치이며 투자를 보장하지 않습니다", 64, 986);
    return c;
  }
  function downloadShareCard(kind) {
    var canvas = drawShareCard(kind);
    var d = shareCardData(kind);
    if (!canvas || !d) return "";
    var fname = d.file + "-" + todayISO() + ".png";
    state.lastShareCanvas = canvas;
    state.lastShareFile = fname;
    function trigger(url, revoke) {
      var a = document.createElement("a");
      a.href = url; a.download = fname; a.rel = "noopener";
      document.body.appendChild(a); a.click();
      setTimeout(function () {
        if (a.parentNode) a.parentNode.removeChild(a);
        if (revoke) { try { URL.revokeObjectURL(url); } catch (e) { /* ignore */ } }
      }, 1500);
    }
    if (canvas.toBlob) {
      canvas.toBlob(function (blob) {
        if (blob && window.URL && URL.createObjectURL) trigger(URL.createObjectURL(blob), true);
        else trigger(canvas.toDataURL("image/png"), false);
      }, "image/png");
    } else {
      trigger(canvas.toDataURL("image/png"), false);
    }
    return fname;
  }
  function initShareCards() {
    var map = [["cp-share", "compound", "cp-share-msg"], ["ad-share", "avgdown", "ad-share-msg"], ["dv-share", "dividend", "dv-share-msg"]];
    for (var i = 0; i < map.length; i++) {
      (function (btnId, kind, msgId) {
        var btn = $(btnId);
        if (!btn) return;
        btn.addEventListener("click", function () {
          var fname = downloadShareCard(kind);
          if (fname) {
            trackEvent("share_click", { action: "share_png", tab_id: kind });
            setMsg(msgId, "공유 카드 PNG를 저장했습니다 · " + fname + " (1080×1080)");
          } else setMsg(msgId, "계산 결과를 불러온 뒤 다시 시도하세요.");
        });
      })(map[i][0], map[i][1], map[i][2]);
    }
  }

  /* =========================================================
   * Phase 8 — 1클릭 결과 공유 링크 + 연말 양도세 마감 자동 스위치 띠배너
   * ========================================================= */
  var TAX_DEADLINE_CUTOFF_MS = Date.parse("2026-12-30T09:50:00+09:00");
  var SHARE_TABS = ["cost", "tax", "compound", "avgdown", "dividend"];
  var SHARE_MAX_BUYS = 5;

  // 순수 함수: 현재 시각(ms)이 마감 시각 전이면 "deadline", 같거나 이후면 "default".
  function topNoticeVariant(nowMs) {
    var t = typeof nowMs === "number" && isFinite(nowMs) ? nowMs : Date.now();
    return t < TAX_DEADLINE_CUTOFF_MS ? "deadline" : "default";
  }

  // 띠배너 문구 템플릿(신뢰된 상수 · 사용자 입력 없음)
  var TOP_NOTICE_DEADLINE = {
    bolt: "⏰",
    html: "미국주식 양도세 마감 12/29(화) · <b>12/30 오전 9:50 전후</b>",
    href: "guides/2026-us-stock-tax-deadline-dec29.html",
    gotoTab: null
  };
  var TOP_NOTICE_DEFAULT = {
    bolt: "⚡",
    html: "2027-01 해외주식 현금·경품<span class=\"hide-mobile\"> 이벤트</span> 기준 강화 · <b><span class=\"hide-mobile\">내 수수료·양도세 </span>10초 점검</b>",
    href: "#event",
    gotoTab: "2027"
  };

  function applyTopNoticeVariant(variant) {
    var v = variant === "deadline" ? "deadline" : "default";
    var def = v === "deadline" ? TOP_NOTICE_DEADLINE : TOP_NOTICE_DEFAULT;
    var bar = $("top-notice");
    var link = $("top-notice-link");
    var textEl = $("top-notice-text");
    var bolt = $("top-notice-bolt");
    if (bar) bar.setAttribute("data-variant", v);
    if (link) {
      link.setAttribute("href", def.href);
      if (def.gotoTab) link.setAttribute("data-goto-tab", def.gotoTab);
      else link.removeAttribute("data-goto-tab");
    }
    if (textEl) textEl.innerHTML = def.html;
    if (bolt) bolt.textContent = def.bolt;
  }

  // 홈 가이드 카드(GUIDE 07) 배지 — 마감 시각(2026-12-30 09:50 KST) 이후 '지난 안내 · 2026 귀속 마감'으로 자동 전환
  function applyDeadlineGuideCard() {
    var card = document.querySelector('.gs-card[href*="2026-us-stock-tax-deadline-dec29"]');
    if (!card) return;
    var badge = card.querySelector('.gs-badge');
    var past = topNoticeVariant(Date.now()) === "default";
    if (badge) badge.textContent = past ? "지난 안내 · 2026 귀속 마감" : "긴급 D-2 · 연말 마감";
    card.setAttribute("data-deadline-state", past ? "past" : "active");
    if (!past) {
      var wait = TAX_DEADLINE_CUTOFF_MS - Date.now() + 1000;
      if (wait > 0 && wait < 2147483000) {
        window.setTimeout(applyDeadlineGuideCard, wait);
      }
    }
  }

  function initTopNotice() {
    var now = Date.now();
    applyTopNoticeVariant(topNoticeVariant(now));
    applyDeadlineGuideCard();
    // 페이지를 열어 둔 채 마감 시각을 넘겨도 자동으로 기본 문구로 전환
    if (now < TAX_DEADLINE_CUTOFF_MS) {
      var wait = TAX_DEADLINE_CUTOFF_MS - now + 1000;
      if (wait > 0 && wait < 2147483000) {
        window.setTimeout(function () { applyTopNoticeVariant(topNoticeVariant(Date.now())); }, wait);
      }
    }
  }

  /* ---------- 공유 링크 생성 (현재 입력값만, 깔끔한 파라미터) ---------- */
  function shareBaseUrl() {
    var loc = window.location;
    if (loc.protocol === "http:" || loc.protocol === "https:") {
      return loc.origin + loc.pathname;
    }
    // file:// 처럼 origin이 "null"인 환경은 현재 주소에서 쿼리·해시만 제거
    return String(loc.href).split("#")[0].split("?")[0];
  }

  function shareNumText(v) {
    if (typeof v !== "number" || !isFinite(v)) return "0";
    return String(Math.round(v * 100) / 100);
  }

  function shareCleanName(v) {
    return String(v === null || v === undefined ? "" : v)
      .replace(/[<>|;@\u0000-\u001f\u007f]/g, " ")
      .replace(/\s+/g, " ").trim().slice(0, 40);
  }

  function shareParamsFor(tab) {
    var p = [];
    function add(k, v) { p.push([k, String(v)]); }
    if (tab === "cost") {
      add("m", state.market === "domestic" ? "domestic" : "us");
      add("amt", shareNumText(state.amountKRW));
      add("tr", state.trades);
      add("sc", state.scenario === "base" ? "base" : "event");
      add("fxm", state.fxMode === "offhours" ? "offhours" : "regular");
      add("fx", shareNumText(state.fxRate));
      add("fxi", state.includeFx ? "1" : "0");
      add("tx", state.includeTax ? "1" : "0");
    } else if (tab === "tax") {
      add("p", shareNumText(state.taxProfitUsd));
      add("fxBuy", shareNumText(state.taxFxBuy));
      add("fxSell", shareNumText(state.taxFxSell));
      if (state.taxBuyUsd > 0) add("buy", shareNumText(state.taxBuyUsd));
      if (state.taxCostKRW > 0) add("cost", shareNumText(state.taxCostKRW));
    } else if (tab === "compound") {
      var c = state.compound;
      add("ci", shareNumText(c.initial));
      add("cm", shareNumText(c.monthly));
      add("r", shareNumText(c.ratePct));
      add("y", c.years);
      add("cc", c.compounding === "annual" ? "annual" : "monthly");
      add("ii", c.reflectInflation ? "1" : "0");
      add("ip", shareNumText(c.inflationPct));
      add("tt", c.applyTax ? "1" : "0");
    } else if (tab === "avgdown") {
      var a = state.avgdown;
      add("mk", C.AVGDOWN_PRESETS[a.market] ? a.market : "kospi");
      add("fee", shareNumText(a.feePct));
      add("tax", shareNumText(a.taxPct));
      add("avg", shareNumText(a.avgPrice));
      add("qty", shareNumText(a.qty));
      add("cur", shareNumText(a.currentPrice));
      add("tgt", shareNumText(a.targetAvg));
      add("inc", a.includeFee ? "1" : "0");
      var buys = [];
      for (var i = 0; i < a.buys.length && i < SHARE_MAX_BUYS; i++) {
        buys.push(shareNumText(a.buys[i].price) + ":" + shareNumText(a.buys[i].qty));
      }
      add("buy", buys.join(","));
    } else if (tab === "dividend") {
      var d = state.dividend;
      add("fx", shareNumText(d.fxRate));
      add("ei", shareNumText(d.extraIncome));
      add("tm", shareNumText(d.targetMonthly));
      var rows = [];
      for (var j = 0; j < d.holdings.length && j < C.DIVIDEND_MAX_HOLDINGS; j++) {
        var hd = d.holdings[j];
        rows.push([
          C.DIVIDEND_KINDS[hd.kind] ? hd.kind : "kr",
          shareNumText(hd.principal),
          shareNumText(hd.yieldPct),
          C.DIVIDEND_FREQS[hd.freq] ? hd.freq : "quarterly",
          shareNumText(hd.customRatePct),
          shareCleanName(hd.name)
        ].join("|"));
      }
      add("h", rows.join(";"));
    }
    return p;
  }

  function buildShareUrl(tab) {
    var t = SHARE_TABS.indexOf(tab) === -1 ? "cost" : tab;
    var pairs = shareParamsFor(t);
    var parts = [];
    for (var i = 0; i < pairs.length; i++) {
      parts.push(encodeURIComponent(pairs[i][0]) + "=" + encodeURIComponent(pairs[i][1]));
    }
    return shareBaseUrl() + "?" + parts.join("&") + "#" + hashForTab(t);
  }

  /* ---------- 공유 링크 파싱 (화이트리스트 검증 · 숫자 범위 클램핑 · XSS 원천 차단) ---------- */
  var SHARE_NUM_RE = /^-?[0-9]{1,15}(\.[0-9]{1,4})?$/;

  function shareParseNum(sp, key, lo, hi) {
    if (!sp.has(key)) return null;
    var raw = sp.get(key);
    if (typeof raw !== "string" || !SHARE_NUM_RE.test(raw)) return null;
    var v = Number(raw);
    if (!isFinite(v)) return null;
    if (v < lo) v = lo;
    if (v > hi) v = hi;
    return v;
  }
  function shareParseInt(sp, key, lo, hi) {
    var v = shareParseNum(sp, key, lo, hi);
    return v === null ? null : Math.round(v);
  }
  function shareParseEnum(sp, key, allowed) {
    if (!sp.has(key)) return null;
    var raw = sp.get(key);
    return allowed.indexOf(raw) !== -1 ? raw : null;
  }
  function shareParseBool(sp, key) {
    if (!sp.has(key)) return null;
    var raw = sp.get(key);
    if (raw === "1") return true;
    if (raw === "0") return false;
    return null;
  }
  function shareClampStr(raw, lo, hi, dflt) {
    if (typeof raw !== "string" || !SHARE_NUM_RE.test(raw)) return dflt;
    var v = Number(raw);
    if (!isFinite(v)) return dflt;
    return Math.max(lo, Math.min(hi, v));
  }

  function applyShareParams(tab, sp) {
    var v;
    if (tab === "cost") {
      v = shareParseEnum(sp, "m", ["us", "domestic"]); if (v !== null) state.market = v;
      v = shareParseInt(sp, "amt", 1, 1e12); if (v !== null) state.amountKRW = v;
      v = shareParseInt(sp, "tr", 1, 500); if (v !== null) state.trades = v;
      v = shareParseEnum(sp, "sc", ["event", "base"]); if (v !== null) state.scenario = v;
      v = shareParseEnum(sp, "fxm", ["regular", "offhours"]); if (v !== null) state.fxMode = v;
      v = shareParseNum(sp, "fx", 500, 3000); if (v !== null) state.fxRate = v;
      v = shareParseBool(sp, "fxi"); if (v !== null) state.includeFx = v;
      v = shareParseBool(sp, "tx"); if (v !== null) state.includeTax = v;
      return;
    }
    if (tab === "tax") {
      v = shareParseNum(sp, "p", -1e9, 1e9); if (v !== null) state.taxProfitUsd = v;
      // 기존 단일 fx 링크는 매수·매도 환율을 같은 값으로 복원(하위호환), 새 fxBuy/fxSell 이 있으면 그것을 우선
      v = shareParseNum(sp, "fx", 500, 3000); if (v !== null) { state.taxFxBuy = v; state.taxFxSell = v; }
      v = shareParseNum(sp, "fxBuy", 500, 3000); if (v !== null) state.taxFxBuy = v;
      v = shareParseNum(sp, "fxSell", 500, 3000); if (v !== null) state.taxFxSell = v;
      v = shareParseNum(sp, "buy", 0, 1e12); if (v !== null) state.taxBuyUsd = v;
      v = shareParseNum(sp, "cost", 0, 1e15); if (v !== null) state.taxCostKRW = v;
      return;
    }
    if (tab === "compound") {
      var c = state.compound;
      v = shareParseInt(sp, "ci", 0, 1e12); if (v !== null) c.initial = v;
      v = shareParseInt(sp, "cm", 0, 1e12); if (v !== null) c.monthly = v;
      v = shareParseNum(sp, "r", 0, 30); if (v !== null) c.ratePct = v;
      v = shareParseInt(sp, "y", 1, 40); if (v !== null) c.years = v;
      v = shareParseEnum(sp, "cc", ["monthly", "annual"]); if (v !== null) c.compounding = v;
      v = shareParseBool(sp, "ii"); if (v !== null) c.reflectInflation = v;
      v = shareParseNum(sp, "ip", 0, 10); if (v !== null) c.inflationPct = v;
      v = shareParseBool(sp, "tt"); if (v !== null) c.applyTax = v;
      return;
    }
    if (tab === "avgdown") {
      var a = state.avgdown;
      v = shareParseEnum(sp, "mk", ["kospi", "kosdaq", "etf", "us"]); if (v !== null) a.market = v;
      v = shareParseNum(sp, "fee", 0, 10); if (v !== null) a.feePct = v;
      v = shareParseNum(sp, "tax", 0, 10); if (v !== null) a.taxPct = v;
      v = shareParseNum(sp, "avg", 0, 1e9); if (v !== null) a.avgPrice = v;
      v = shareParseNum(sp, "qty", 0, 1e12); if (v !== null) a.qty = v;
      v = shareParseNum(sp, "cur", 0, 1e9); if (v !== null) a.currentPrice = v;
      v = shareParseNum(sp, "tgt", 0, 1e9); if (v !== null) a.targetAvg = v;
      v = shareParseBool(sp, "inc"); if (v !== null) a.includeFee = v;
      if (sp.has("buy")) {
        var rawBuys = sp.get("buy");
        if (typeof rawBuys === "string" && rawBuys.length <= 500) {
          var segs = rawBuys.split(",").slice(0, SHARE_MAX_BUYS);
          var buys = [];
          for (var i = 0; i < segs.length; i++) {
            var kv = segs[i].split(":");
            if (kv.length !== 2) continue;
            buys.push({
              price: shareClampStr(kv[0], 0, 1e9, 0),
              qty: shareClampStr(kv[1], 0, 1e12, 0)
            });
          }
          if (buys.length) a.buys = buys;
        }
      }
      return;
    }
    if (tab === "dividend") {
      var d = state.dividend;
      v = shareParseInt(sp, "fx", 1, 100000); if (v !== null) d.fxRate = v;
      v = shareParseInt(sp, "ei", 0, 1e15); if (v !== null) d.extraIncome = v;
      v = shareParseInt(sp, "tm", 0, 1e12); if (v !== null) d.targetMonthly = v;
      if (sp.has("h")) {
        var rawH = sp.get("h");
        if (typeof rawH === "string" && rawH.length > 0 && rawH.length <= 4000) {
          var items = rawH.split(";").slice(0, C.DIVIDEND_MAX_HOLDINGS);
          var list = [];
          for (var k = 0; k < items.length; k++) {
            var f = items[k].split("|");
            if (f.length < 5) continue;
            list.push({
              name: shareCleanName(f.length > 5 ? f.slice(5).join(" ") : ""),
              kind: C.DIVIDEND_KINDS[f[0]] ? f[0] : "kr",
              principal: shareClampStr(f[1], 0, 1e15, 0),
              yieldPct: shareClampStr(f[2], 0, 50, 0),
              freq: C.DIVIDEND_FREQS[f[3]] ? f[3] : "quarterly",
              customRatePct: shareClampStr(f[4], 0, 100, 15.4)
            });
          }
          if (list.length) d.holdings = list;
        }
      }
    }
  }

  function parseShareParams() {
    var q = String(window.location.search || "");
    if (q.length < 2) return null;
    var tab = tabFromHash(window.location.hash);
    if (!tab || SHARE_TABS.indexOf(tab) === -1) return null;
    var sp;
    try { sp = new URLSearchParams(q); } catch (e) { return null; }
    try { applyShareParams(tab, sp); } catch (e2) { /* 잘못된 파라미터는 조용히 무시 */ }
    // Phase 14: 공유 링크에 환율 파라미터(?fx=·?fxBuy=·?fxSell=)가 있으면 자동 참고환율로 덮어쓰지 않는다
    if ((tab === "cost" && sp.has("fx"))
      || (tab === "tax" && (sp.has("fx") || sp.has("fxBuy") || sp.has("fxSell")))
      || (tab === "dividend" && sp.has("fx"))) {
      shareFxLocked = true;
    }
    return tab;
  }

  /* ---------- 결과 복사(탭 1·3은 새로 추가) · 링크 복사 버튼 ---------- */
  function costResultMarkdown() {
    var results = C.evaluateAll(data, calcInput());
    var L = [];
    L.push("## 주식메이트 실질 총비용 계산 결과");
    L.push("");
    L.push("- 시장: " + marketLabel(state.market) + " · 1회 거래금액: " + won(state.amountKRW) + " · 월 " + state.trades + "회 왕복");
    L.push("- 요율 기준: " + scenarioLabel(state.scenario));
    if (state.market === "us") {
      L.push("- 환전: " + (state.fxMode === "offhours" ? "시간 외·주말" : "정규시간") + " · 환율 " + comma(state.fxRate) + "원/USD · 환전 스프레드 " + (state.includeFx ? "포함" : "미포함"));
    } else {
      L.push("- 매도 세금 0.20% " + (state.includeTax ? "포함" : "미포함"));
    }
    L.push("");
    var be = C.subscriptionBreakeven(data, calcInput());
    if (be.active && be.message) L.push("- 구독료 손익분기: " + be.message);
    L.push("");
    L.push("| 순위 | 증권사 | 1회 왕복 | 월간 | 연간 |");
    L.push("|---|---|---:|---:|---:|");
    for (var i = 0; i < results.length; i++) {
      L.push("| " + (i + 1) + " | " + results[i].name + " | " + won(results[i].roundTrip) + " | " + won(results[i].monthly) + " | " + won(results[i].annual) + " |");
    }
    L.push("");
    L.push("> 데이터 기준일 2027-01-01 · 단순 비교용 추정치이며 실제 청구액은 증권사·체결 조건에 따라 다를 수 있습니다. 투자 권유·세무 자문이 아닙니다.");
    return L.join("\n");
  }

  function taxResultMarkdown() {
    var r = C.capitalGainsTax(taxCalcInput());
    var L = [];
    L.push("## 주식메이트 미국주식 양도소득세 간편 계산 결과");
    L.push("");
    if (r.buyUsd > 0) {
      L.push("- 원화 매도금액: 매도 " + fmtUsdPlain(r.sellUsd) + " × 매도 환율 " + fxText(r.fxSell) + "원 = " + won(r.proceedsKRW));
      L.push("- 원화 매수금액: 매수 " + fmtUsdPlain(r.buyUsd) + " × 매수 환율 " + fxText(r.fxBuy) + "원 = " + won(r.costBasisKRW));
      if (r.costKRW > 0) L.push("- 필요경비: " + won(r.costKRW));
      L.push("- 원화 양도차익: " + won(r.profitKRW));
      L.push("- 환차익 분해: 순수 주가 손익 " + fmtUsdPlain(r.profitUsd) + " × " + fxText(r.fxSell) + "원 = " + won(r.stockGainKRW) + " · " + (r.fxGainKRW >= 0 ? "환차익 " : "환차손 ") + signedWonText(r.fxGainKRW));
    } else {
      L.push("- 연간 해외주식 실현손익: " + fmtUsdPlain(r.profitUsd) + " × 매도 환율 " + fxText(r.fxSell) + "원 = " + won(r.profitKRW) + (r.costKRW > 0 ? " (필요경비 " + won(r.costKRW) + " 차감 후)" : ""));
    }
    L.push("- 기본공제 적용: " + won(r.deductionUsed) + " (연 250만 원 한도)");
    L.push("- 과세표준: " + won(r.taxable));
    L.push("- 추정 세액 (22%): " + won(r.tax) + " (국세 20% " + won(r.nationalTax) + " + 지방소득세 2% " + won(r.localTax) + ")");
    L.push("- 세후 손익: " + won(r.afterTaxKRW) + " · 실효세율: " + pctText(r.effectiveRatePct, 2));
    L.push("");
    L.push("> 단순 참고 추정치이며 세무 자문이 아닙니다. 실제 세액은 거래별 환율·손익통산·신고 시점에 따라 달라질 수 있습니다.");
    return L.join("\n");
  }

  function initShareLinks() {
    var btns = document.querySelectorAll(".jm-share-link-btn");
    for (var i = 0; i < btns.length; i++) {
      (function (btn) {
        btn.addEventListener("click", function () {
          var tab = btn.getAttribute("data-share-tab") || "cost";
          var url = buildShareUrl(tab);
          var msgId = btn.getAttribute("data-share-msg") || "";
          copyText(url, function (ok) {
            if (ok) {
              trackEvent("share_click", { action: "copy_link", tab_id: tab });
              if (btn.dataset.flashTimer) { try { clearTimeout(Number(btn.dataset.flashTimer)); } catch (e0) { /* ignore */ } }
              btn.textContent = "링크 복사 ✓";
              btn.classList.add("is-copied");
              btn.dataset.flashTimer = String(setTimeout(function () {
                btn.textContent = btn.dataset.origLabel || "링크 복사";
                btn.classList.remove("is-copied");
                delete btn.dataset.flashTimer;
              }, 2000));
            }
            if (msgId) setMsg(msgId, ok ? "공유 링크를 복사했습니다. 붙여넣으면 지금 입력값 그대로 열립니다." : "복사에 실패했습니다. 열린 창의 링크를 직접 복사해 주세요.");
          }, btn);
        });
      })(btns[i]);
    }
    var costCopy = $("cost-copy");
    if (costCopy) {
      costCopy.addEventListener("click", function () {
        copyText(costResultMarkdown(), function (ok) {
          if (ok) trackEvent("share_click", { action: "copy_result", tab_id: "cost" });
          setMsg("cost-copy-msg", ok ? "결과 요약을 마크다운으로 복사했습니다." : "복사에 실패했습니다. 브라우저 클립보드 권한을 확인하세요.");
        }, this);
      });
    }
    var taxCopy = $("tax-copy");
    if (taxCopy) {
      taxCopy.addEventListener("click", function () {
        copyText(taxResultMarkdown(), function (ok) {
          if (ok) trackEvent("share_click", { action: "copy_result", tab_id: "tax" });
          setMsg("tax-copy-msg", ok ? "계산 요약을 마크다운으로 복사했습니다." : "복사에 실패했습니다. 브라우저 클립보드 권한을 확인하세요.");
        }, this);
      });
    }
  }

  /* =========================================================
   * Phase 9 — 기본 밝은 테마(🌙/☀️ 토글) · 무료 알림 구독 · 견적 실접수 · 협업 문의 모달
   * ========================================================= */
  var STORAGE_THEME = "jm_theme";
  var CONSENT_VERSION = "2026-12-27";
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  /** GA4 커스텀 이벤트 — gtag 가 있을 때만 안전 호출 (오프라인·차단 시 무해) */
  function trackEvent(name, params) {
    try {
      if (typeof window.gtag === "function") window.gtag("event", name, params || {});
    } catch (eTrack) { /* ignore */ }
  }

  /* =========================================================
   * Phase 10 — 홈 유료 시트 쇼케이스 CTA GA4 · PWA '앱처럼 설치' 칩
   * ========================================================= */
  var PWA_DEFERRED_PROMPT = null;
  var PWA_TOAST_MS = 4000;

  /** 올인원 시트 CTA 클릭 GA4 이벤트 — 위치별 cta_location(cost_result · tax_result · bottom_showcase · tab6 · home_showcase)
   *  기존 location 파라미터도 함께 보내 이전 GA4 보고서와 호환을 유지한다. 개인정보·금액은 전송하지 않는다. */
  var SHEET_CTA_LOCATIONS = { cost_result: 1, tax_result: 1, bottom_showcase: 1, home_showcase: 1, tab6: 1, review_backup: 1 };
  function trackSheetCtaClick(location) {
    var loc = location && SHEET_CTA_LOCATIONS[location] ? location : "home_showcase";
    trackEvent("sheet_cta_click", { cta_location: loc, location: loc });
  }

  function initSheetShowcase() {
    var ctas = document.querySelectorAll("a[data-cta]");
    for (var i = 0; i < ctas.length; i++) {
      (function (cta) {
        cta.addEventListener("click", function () {
          trackSheetCtaClick(cta.getAttribute("data-cta") || "home_showcase");
        });
      })(ctas[i]);
    }
  }

  /* =========================================================
   * Phase 13 / v1.3 — 결과 직후 CTA 보조 링크(알림 스크롤·포커스 / 세팅 문의 이동) · calc_complete 계측
   * ========================================================= */
  var CALC_COMPLETE_DELAY_MS = 650;
  var calcCompleteTimers = {};

  /** 사용자가 입력을 바꾸고 계산이 끝난 뒤(디바운스) calc_complete 이벤트를 1회 보낸다 — tab 외 개인정보 없음 */
  function trackCalcComplete(tab) {
    if (!tab) return;
    if (calcCompleteTimers[tab]) clearTimeout(calcCompleteTimers[tab]);
    calcCompleteTimers[tab] = setTimeout(function () {
      calcCompleteTimers[tab] = null;
      trackEvent("calc_complete", { tab: tab });
    }, CALC_COMPLETE_DELAY_MS);
  }

  function initCalcCompleteTracking() {
    var map = [
      ["panel-cost", "cost"],
      ["panel-tax", "tax"],
      ["panel-compound", "compound"],
      ["panel-avgdown", "avgdown"],
      ["panel-dividend", "dividend"]
    ];
    for (var i = 0; i < map.length; i++) {
      (function (panelId, tab) {
        var panel = $(panelId);
        if (!panel) return;
        var onChange = function () { trackCalcComplete(tab); };
        panel.addEventListener("input", onChange);
        panel.addEventListener("change", onChange);
        panel.addEventListener("click", function (ev) {
          var t = ev.target;
          while (t && t !== panel) {
            if (t.classList && (t.classList.contains("chip") || t.classList.contains("seg-btn") || t.classList.contains("compare-hint"))) { trackCalcComplete(tab); return; }
            if (t.id === "tax-fx-sync") { trackCalcComplete(tab); return; }
            t = t.parentNode;
          }
        });
      })(map[i][0], map[i][1]);
    }
  }

  /** 무료 알림 보조 링크 → #alert-signup 으로 부드럽게 스크롤하고 #alert-email 에 포커스 */
  function focusAlertSignup() {
    var sec = $("alert-signup");
    var email = $("alert-email");
    if (!sec) return;
    scrollToEl(sec);
    sec.classList.remove("is-highlight");
    void sec.offsetWidth;
    sec.classList.add("is-highlight");
    setTimeout(function () { sec.classList.remove("is-highlight"); }, 2400);
    if (email) {
      setTimeout(function () {
        try { email.focus({ preventScroll: true }); } catch (e1) { try { email.focus(); } catch (e2) { /* ignore */ } }
      }, 420);
    }
  }

  function initResultCtas() {
    var alertLinks = document.querySelectorAll("[data-alert-jump]");
    for (var i = 0; i < alertLinks.length; i++) {
      alertLinks[i].addEventListener("click", function (ev) {
        ev.preventDefault();
        focusAlertSignup();
      });
    }
    var inquiryLinks = document.querySelectorAll("[data-jump-inquiry]");
    for (var j = 0; j < inquiryLinks.length; j++) {
      inquiryLinks[j].addEventListener("click", function (ev) {
        ev.preventDefault();
        setTab("matching", { scrollPanel: false, track: true });
        var target = $("spec-builder") || $("panel-matching");
        window.setTimeout(function () { scrollToEl(target); }, 60);
      });
    }
  }

  function pwaIsStandalone() {
    try {
      if (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) return true;
      if (window.navigator.standalone === true) return true;
    } catch (ePwa) { /* ignore */ }
    return false;
  }

  function pwaIsIOS() {
    var ua = (window.navigator && window.navigator.userAgent) || "";
    if (/iPad|iPhone|iPod/.test(ua)) return true;
    // iPadOS 13+ 는 데스크톱 UA 를 보내므로 터치 포인트로 구분
    return /Macintosh/.test(ua) && typeof document !== "undefined" && "ontouchend" in document;
  }

  function initPwaInstall() {
    var btn = $("pwa-install-btn");
    var toast = $("pwa-toast");
    var toastTimer = null;
    var standalone = pwaIsStandalone();

    function showToast(msg) {
      if (!toast) return;
      toast.textContent = msg;
      toast.hidden = false;
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(function () { toast.hidden = true; }, PWA_TOAST_MS);
    }

    // 이미 standalone 모드(홈 화면에서 연 앱)면 자동 숨김
    if (standalone && btn) btn.hidden = true;

    window.addEventListener("beforeinstallprompt", function (ev) {
      // 크롬 기본 미니배너 대신 우리 칩(#pwa-install-btn)에서 네이티브 설치 팝업을 띄운다.
      if (ev && typeof ev.preventDefault === "function") ev.preventDefault();
      PWA_DEFERRED_PROMPT = ev;
      if (btn && !standalone) btn.hidden = false;
    });

    window.addEventListener("appinstalled", function () {
      PWA_DEFERRED_PROMPT = null;
      if (btn) btn.hidden = true;
      if (toast) toast.hidden = true;
    });

    if (!btn || standalone) return;

    btn.addEventListener("click", function () {
      if (PWA_DEFERRED_PROMPT) {
        var deferred = PWA_DEFERRED_PROMPT;
        trackEvent("pwa_install_click", { mode: "native" });
        try { deferred.prompt(); } catch (ePrompt) { /* ignore */ }
        if (deferred.userChoice && typeof deferred.userChoice.then === "function") {
          deferred.userChoice.then(function (choice) {
            PWA_DEFERRED_PROMPT = null;
            if (choice && choice.outcome === "accepted") btn.hidden = true;
          })["catch"](function () { PWA_DEFERRED_PROMPT = null; });
        } else {
          PWA_DEFERRED_PROMPT = null;
        }
        return;
      }
      // beforeinstallprompt 미지원(iOS Safari 등) → 1줄 안내 토스트
      trackEvent("pwa_install_click", { mode: "guide", platform: pwaIsIOS() ? "ios" : "other" });
      showToast(pwaIsIOS() ? "Safari 공유 버튼 → '홈 화면에 추가'" : "브라우저 메뉴에서 '홈 화면에 추가'를 선택하세요");
    });
  }

  function themeIsDark() {
    return document.documentElement.getAttribute("data-theme") === "dark";
  }

  function paintThemeToggle() {
    var b = $("theme-toggle");
    var dark = themeIsDark();
    if (b) {
      b.textContent = dark ? "☀️" : "🌙";
      b.setAttribute("aria-label", dark ? "밝은 테마로 전환" : "다크모드 전환");
      b.setAttribute("aria-pressed", dark ? "true" : "false");
      b.setAttribute("title", dark ? "밝은 테마로 전환" : "다크모드 전환");
    }
    var metas = document.querySelectorAll('meta[name="theme-color"]');
    for (var i = 0; i < metas.length; i++) metas[i].setAttribute("content", dark ? "#0c1117" : (i === 0 ? "#1b5cff" : "#ffffff"));
  }

  function initTheme() {
    var b = $("theme-toggle");
    if (b) {
      b.addEventListener("click", function () {
        var next = themeIsDark() ? "light" : "dark";
        if (next === "dark") document.documentElement.setAttribute("data-theme", "dark");
        else document.documentElement.removeAttribute("data-theme");
        safeSet(STORAGE_THEME, next);
        paintThemeToggle();
      });
    }
    paintThemeToggle();
  }

  function setStatusMsg(id, text, kind) {
    var el = $(id);
    if (!el) return;
    el.textContent = text || "";
    el.className = "alert-msg" + (kind ? " is-" + kind : "");
  }

  function validLeadEmail(v) {
    return typeof v === "string" && v.length >= 5 && v.length <= 254 && EMAIL_RE.test(v);
  }

  /** ① 무료 알림·요율표 이메일 구독 (Supabase alert_subscribers) */
  function initAlertSignup() {
    var form = $("alert-form");
    if (!form) return;
    var emailEl = $("alert-email"), consentEl = $("alert-consent"), btn = $("alert-submit");
    if (emailEl) emailEl.addEventListener("input", function () { emailEl.classList.remove("is-invalid"); });
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var email = (emailEl && emailEl.value ? emailEl.value : "").trim().toLowerCase();
      if (!validLeadEmail(email)) {
        if (emailEl) { emailEl.classList.add("is-invalid"); emailEl.focus(); }
        setStatusMsg("alert-msg", "이메일 주소를 정확히 입력해 주세요.", "err");
        return;
      }
      if (!consentEl || !consentEl.checked) {
        setStatusMsg("alert-msg", "개인정보 수집·이용 동의에 체크해 주세요.", "err");
        if (consentEl) consentEl.focus();
        return;
      }
      var topics = [];
      if ($("alert-topic-rates") && $("alert-topic-rates").checked) topics.push("broker_rates_2027");
      if ($("alert-topic-tax") && $("alert-topic-tax").checked) topics.push("tax_deadline");
      if (!topics.length) {
        setStatusMsg("alert-msg", "관심 주제를 1개 이상 선택해 주세요.", "err");
        return;
      }
      if (!BE || !BE.submitAlertSubscriber) {
        setStatusMsg("alert-msg", "지금은 신청을 처리할 수 없어요. 잠시 후 다시 시도해 주세요.", "err");
        return;
      }
      if (btn) btn.disabled = true;
      setStatusMsg("alert-msg", "신청 중…", "");
      BE.submitAlertSubscriber({
        email: email,
        topics: topics,
        consent_privacy: true,
        consent_version: CONSENT_VERSION,
        source_tab: "home"
      }).then(function (r) {
        if (btn) btn.disabled = false;
        if (r && r.ok && r.stored) {
          trackEvent("email_signup", { status: "success" });
          trackEvent("alert_subscribe", { source_tab: "home" });
          setStatusMsg("alert-msg", "신청 완료! 새 요율·마감 소식만 딱 정리해서 보내드릴게요.", "ok");
          if (emailEl) emailEl.value = "";
          if (consentEl) consentEl.checked = false;
          return;
        }
        if (r && r.code === "duplicate") { setStatusMsg("alert-msg", "이미 신청된 이메일이에요!", "warn"); return; }
        if (r && r.code === "local") { trackEvent("email_signup", { status: "local_fallback" }); setStatusMsg("alert-msg", "로컬 모드에서는 신청이 서버에 저장되지 않습니다.", "warn"); return; }
        if (r && r.code === "network") { setStatusMsg("alert-msg", "네트워크 연결을 확인한 뒤 다시 신청해 주세요.", "err"); return; }
        setStatusMsg("alert-msg", "신청에 실패했어요. 잠시 후 다시 시도해 주세요.", "err");
      });
    });
  }

  function refreshFilterPreview(boxId, text, minLen) {
    var box = $(boxId);
    if (!box) return null;
    var res = F ? F.check(text || "") : { status: "pass", flags: [] };
    var len = (text || "").trim().length;
    if (res && res.status === "flagged") {
      showFilterBox(boxId, res);
    } else if (len >= minLen) {
      showFilterBox(boxId, res, "금칙어 없음 · 접수 가능");
    } else {
      clear(box);
      box.classList.remove("is-flagged", "is-pass");
    }
    return res;
  }

  /** ② 탭 6 비리딩 도구 견적 실접수 (Supabase tool_inquiries · clean 만 POST) */
  function initInquirySubmit() {
    var btn = $("inquiry-submit-btn");
    if (!btn) return;
    var memoEl = $("spec-memo");
    if (memoEl) {
      memoEl.addEventListener("input", function () { refreshFilterPreview("inquiry-filter", memoEl.value, 10); });
      memoEl.addEventListener("change", function () { refreshFilterPreview("inquiry-filter", memoEl.value, 10); });
    }
    btn.addEventListener("click", function () {
      var memo = memoEl ? memoEl.value : "";
      var summary = memo.trim();
      var res = F ? F.check(summary) : { status: "pass", flags: [] };
      if (res.status === "flagged") {
        showFilterBox("inquiry-filter", res);
        setStatusMsg("inquiry-msg", "리딩·추천·외부 채널 유도 표현이 감지되어 접수가 차단되었습니다(flagged). 탐지 사유를 수정해 주세요.", "err");
        return;
      }
      var category = $("spec-category") ? $("spec-category").value : "";
      var budget = $("spec-budget") ? $("spec-budget").value : "";
      var contactType = $("inquiry-contact-type") ? $("inquiry-contact-type").value : "email";
      var contactValue = ($("inquiry-contact-value") ? $("inquiry-contact-value").value : "").trim();
      if (!category) { setMsg("inquiry-msg", "필요 카테고리를 선택해 주세요."); return; }
      if (contactValue.length < 3 || contactValue.length > 120) {
        setMsg("inquiry-msg", "연락처를 3~120자로 입력해 주세요. (이메일·카카오 ID·텔레그램)");
        var cv = $("inquiry-contact-value"); if (cv) cv.focus();
        return;
      }
      if (contactType === "email" && !validLeadEmail(contactValue.toLowerCase())) {
        setMsg("inquiry-msg", "이메일 형식을 확인해 주세요.");
        var cv2 = $("inquiry-contact-value"); if (cv2) cv2.focus();
        return;
      }
      if (summary.length < 10 || summary.length > 2000) {
        setMsg("inquiry-msg", "요구사항 메모(요약)를 10자 이상 입력해 주세요.");
        if (memoEl) memoEl.focus();
        return;
      }
      if (res.status !== "pass") {
        var again = refreshFilterPreview("inquiry-filter", summary, 10);
        if (again && again.status === "flagged") return;
      }
      var consent = $("inquiry-consent");
      if (!consent || !consent.checked) {
        setMsg("inquiry-msg", "개인정보 수집·이용 동의에 체크해 주세요.");
        if (consent) consent.focus();
        return;
      }
      if (!BE || !BE.submitToolInquiry) {
        setMsg("inquiry-msg", "지금은 접수를 처리할 수 없어요. 잠시 후 다시 시도해 주세요.");
        return;
      }
      btn.disabled = true;
      setMsg("inquiry-msg", "접수 중…");
      BE.submitToolInquiry({
        category: category,
        budget_band: budget || null,
        contact_type: contactType,
        contact_value: contactValue,
        summary: summary,
        filter_status: "clean",
        consent_privacy: true,
        consent_version: CONSENT_VERSION,
        source_tab: "matching"
      }).then(function (r) {
        btn.disabled = false;
        if (r && r.ok && r.stored) {
          trackEvent("matching_submit", { status: "success" });
          trackEvent("inquiry_submit", { source_tab: "matching", category: category });
          showFilterBox("inquiry-filter", res, "접수 완료 · clean");
          if (BE.recordMatchingRequest) BE.recordMatchingRequest();
          renderKpiLocal();
          setMsg("inquiry-msg", "견적 요청이 접수되었습니다! 확인 후 남겨주신 연락처로 답변드릴게요. 결제는 크몽·Fiverr 등 외부 정식 플랫폼에서만 진행합니다.");
          return;
        }
        if (r && r.code === "local") { trackEvent("matching_submit", { status: "local_fallback" }); setMsg("inquiry-msg", "로컬 모드에서는 접수가 서버에 저장되지 않습니다."); return; }
        if (r && r.code === "network") { setMsg("inquiry-msg", "네트워크 연결을 확인한 뒤 다시 접수해 주세요."); return; }
        setMsg("inquiry-msg", "접수에 실패했어요. 잠시 후 다시 시도해 주세요.");
      });
    });
  }

  /** ③ 푸터 협업·광고·제휴 문의 모달 (Supabase tool_inquiries · source_tab=partner_modal) */
  function initPartnerModal() {
    var modal = $("partner-inquiry-modal");
    if (!modal) return;
    var openBtn = $("partner-inquiry-open");
    var form = $("partner-inquiry-form");
    var summaryEl = $("partner-summary");
    var emailEl = $("partner-email");
    var consentEl = $("partner-consent");
    var submitBtn = $("partner-submit");
    var countEl = $("partner-count");
    var lastFocus = null;

    function open() {
      lastFocus = document.activeElement;
      modal.hidden = false;
      document.body.classList.add("jm-modal-open");
      if (summaryEl) summaryEl.focus();
    }
    function close() {
      if (modal.hidden) return;
      modal.hidden = true;
      document.body.classList.remove("jm-modal-open");
      if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e0) { /* ignore */ } }
    }
    if (openBtn) openBtn.addEventListener("click", open);
    var closers = modal.querySelectorAll("[data-partner-close]");
    for (var i = 0; i < closers.length; i++) closers[i].addEventListener("click", close);
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && !modal.hidden) close();
    });
    if (summaryEl) {
      summaryEl.addEventListener("input", function () {
        if (countEl) countEl.textContent = summaryEl.value.length + " / 2000자";
        refreshFilterPreview("partner-filter", summaryEl.value, 10);
      });
      summaryEl.addEventListener("change", function () {
        if (countEl) countEl.textContent = summaryEl.value.length + " / 2000자";
        refreshFilterPreview("partner-filter", summaryEl.value, 10);
      });
    }
    if (form) form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var type = $("partner-type") ? $("partner-type").value : "기타";
      var email = (emailEl && emailEl.value ? emailEl.value : "").trim().toLowerCase();
      var summary = (summaryEl ? summaryEl.value : "").trim();
      if (!validLeadEmail(email) || email.length > 120) {
        setMsg("partner-msg", "담당자 이메일을 정확히 입력해 주세요.");
        if (emailEl) emailEl.focus();
        return;
      }
      if (summary.length < 10 || summary.length > 2000) {
        setMsg("partner-msg", "회사/채널명과 문의 내용을 10자 이상(최대 2000자) 입력해 주세요.");
        if (summaryEl) summaryEl.focus();
        return;
      }
      var res = F ? F.check(summary) : { status: "pass", flags: [] };
      if (res.status === "flagged") {
        showFilterBox("partner-filter", res);
        setMsg("partner-msg", "리딩·추천·외부 채널 유도 표현이 감지되어 문의가 차단되었습니다(flagged). 탐지 사유를 수정해 주세요.");
        return;
      }
      if (!consentEl || !consentEl.checked) {
        setMsg("partner-msg", "개인정보 수집·이용 동의에 체크해 주세요.");
        if (consentEl) consentEl.focus();
        return;
      }
      if (!BE || !BE.submitToolInquiry) {
        setMsg("partner-msg", "지금은 문의를 처리할 수 없어요. 아래 업무용 이메일로 보내 주세요.");
        return;
      }
      if (submitBtn) submitBtn.disabled = true;
      setMsg("partner-msg", "문의 전송 중…");
      BE.submitToolInquiry({
        category: "partner_" + type,
        budget_band: null,
        contact_type: "email",
        contact_value: email,
        summary: summary,
        filter_status: "clean",
        consent_privacy: true,
        consent_version: CONSENT_VERSION,
        source_tab: "partner_modal"
      }).then(function (r) {
        if (submitBtn) submitBtn.disabled = false;
        if (r && r.ok && r.stored) {
          trackEvent("inquiry_submit", { source_tab: "partner_modal", category: "partner_" + type });
          showFilterBox("partner-filter", res, "전송 완료 · clean");
          setMsg("partner-msg", "문의가 접수되었습니다! 확인 후 남겨주신 이메일로 답변드릴게요.");
          if (summaryEl) summaryEl.value = "";
          if (consentEl) consentEl.checked = false;
          if (countEl) countEl.textContent = "0 / 2000자";
          return;
        }
        if (r && r.code === "local") { setMsg("partner-msg", "로컬 모드에서는 문의가 서버에 저장되지 않습니다."); return; }
        if (r && r.code === "network") { setMsg("partner-msg", "네트워크 연결을 확인한 뒤 다시 보내 주세요."); return; }
        setMsg("partner-msg", "문의 전송에 실패했어요. 잠시 후 다시 시도하거나 아래 업무용 이메일로 보내 주세요.");
      });
    });
  }

  /* =========================================================
   * Phase 14 / v1.4 — 무료·무키 자동 USD/KRW 참고환율
   *   · 일 1회 갱신 무료 공개 환율이며 실시간 체결가·은행 고시·국세청 기준환율이 아님
   *   · 1순위 open.er-api.com → 2순위 jsDelivr currency-api 폴백 · 전체 타임아웃 4초
   *   · 500~3000 범위 검증 · 실패 시 기본값 1,450원 유지 · 1시간 캐시(jm_fx_cache)
   *   · 공유 링크(?fx=·?fxBuy=·?fxSell=) · 사용자 수동 입력(fxUserEdited)은 덮어쓰지 않음
   *   · 자동 적용 대상: #in-fx(탭 1) · #in-taxfx(탭 3 매도) · #dv-fx(탭 9)
   *   · #in-taxfx-buy(과거 취득일 매수 환율)는 자동 적용에서 제외
   * ========================================================= */
  function fxRefRound(rate) { return Math.round(Number(rate) * 100) / 100; }
  function fxRefRateText(rate) {
    var r = fxRefRound(rate);
    if (!isFinite(r)) return "—";
    var fixed = r.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
    var parts = fixed.split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return parts.join(".");
  }
  function fxRefKstLabel(utcStr) {
    var d = new Date(String(utcStr || ""));
    if (isNaN(d.getTime())) return "";
    var k = new Date(d.getTime() + 9 * 60 * 60 * 1000);
    function p2(n) { return (n < 10 ? "0" : "") + n; }
    return k.getUTCFullYear() + "-" + p2(k.getUTCMonth() + 1) + "-" + p2(k.getUTCDate())
      + " " + p2(k.getUTCHours()) + ":" + p2(k.getUTCMinutes()) + " KST";
  }
  function readFxCache() {
    var raw = safeGet(FX_REF_CACHE_KEY);
    if (!raw) return null;
    try {
      var c = JSON.parse(raw);
      if (!c || typeof c !== "object") return null;
      var rate = Number(c.rate);
      if (!isFinite(rate) || rate < FX_REF_MIN || rate > FX_REF_MAX) return null;
      if (typeof c.ts !== "number" || !isFinite(c.ts)) return null;
      if (Date.now() - c.ts > FX_REF_TTL_MS || c.ts - Date.now() > 60000) return null;
      return {
        rate: fxRefRound(rate),
        dateLabel: typeof c.dateLabel === "string" ? c.dateLabel.slice(0, 60) : "",
        source: typeof c.source === "string" ? c.source.slice(0, 60) : FX_REF_PRIMARY.source,
        sourceUrl: typeof c.sourceUrl === "string" ? c.sourceUrl.slice(0, 120) : "",
        ts: c.ts
      };
    } catch (e) { return null; }
  }
  function writeFxCache(d) {
    safeSet(FX_REF_CACHE_KEY, JSON.stringify({
      v: 1, rate: fxRefRound(d.rate), dateLabel: d.dateLabel || "", source: d.source || "",
      sourceUrl: d.sourceUrl || "", ts: Date.now()
    }));
  }
  function normalizeFxRef(d) {
    var rate = Number(d && d.rate);
    if (!isFinite(rate) || rate < FX_REF_MIN || rate > FX_REF_MAX) return null;
    return {
      rate: fxRefRound(rate),
      dateLabel: String((d && d.dateLabel) || "").slice(0, 60),
      source: String((d && d.source) || "").slice(0, 60),
      sourceUrl: String((d && d.sourceUrl) || "").slice(0, 120)
    };
  }
  function parseFxPrimary(j) {
    if (!j || typeof j !== "object" || !j.rates) return null;
    return normalizeFxRef({
      rate: j.rates.KRW,
      dateLabel: fxRefKstLabel(j.time_last_update_utc),
      source: FX_REF_PRIMARY.source,
      sourceUrl: FX_REF_PRIMARY.url
    });
  }
  function parseFxFallback(j) {
    if (!j || typeof j !== "object" || !j.usd) return null;
    var date = typeof j.date === "string" ? j.date.slice(0, 20) : "";
    return normalizeFxRef({
      rate: j.usd.krw,
      dateLabel: date ? date + " 기준일" : "",
      source: FX_REF_FALLBACK.source,
      sourceUrl: FX_REF_FALLBACK.url
    });
  }
  function fxFetchJson(url, ms) {
    return new Promise(function (resolve, reject) {
      var settled = false;
      var timer = null;
      var ctrl = null;
      try { if (typeof AbortController === "function") ctrl = new AbortController(); } catch (e0) { ctrl = null; }
      function done(ok, val) {
        if (settled) return;
        settled = true;
        if (timer) { clearTimeout(timer); timer = null; }
        if (ok) resolve(val); else reject(val);
      }
      timer = setTimeout(function () {
        try { if (ctrl) ctrl.abort(); } catch (e1) { /* ignore */ }
        done(false, new Error("timeout"));
      }, Math.max(1, ms));
      try {
        window.fetch(url, ctrl ? { cache: "no-store", signal: ctrl.signal } : { cache: "no-store" })
          .then(function (r) {
            if (!r || !r.ok) throw new Error("http " + (r ? r.status : "0"));
            return r.json();
          })
          .then(function (j) { done(true, j); }, function (err) { done(false, err); });
      } catch (e2) { done(false, e2); }
    });
  }
  function fetchFxReference() {
    var started = Date.now();
    function remaining() { return Math.max(0, FX_REF_TIMEOUT_MS - (Date.now() - started)); }
    return fxFetchJson(FX_REF_PRIMARY.url, Math.min(2500, FX_REF_TIMEOUT_MS))
      .then(function (j) {
        var d = parseFxPrimary(j);
        if (!d) throw new Error("invalid primary");
        return { data: d, via: "primary" };
      })
      .catch(function () {
        var left = remaining();
        if (left < 200) return Promise.reject(new Error("timeout total"));
        return fxFetchJson(FX_REF_FALLBACK.url, left).then(function (j) {
          var d = parseFxFallback(j);
          if (!d) throw new Error("invalid fallback");
          return { data: d, via: "fallback" };
        });
      });
  }
  var FX_REF_TAGS = ["cost", "tax", "dividend"];
  function fxRefStatus() {
    if (fxRef.phase === "loading" || fxRef.phase === "idle") return "loading";
    if (fxRef.phase === "error") return "error";
    if (fxRef.phase === "shared" || shareFxLocked) return "shared";
    if (state.fxUserEdited) return "manual";
    return "ok";
  }
  function fxRefMetaText() {
    var status = fxRefStatus();
    if (status === "loading") return "무료 참고환율 불러오는 중… · 직접 수정 가능";
    if (status === "error") {
      if (state.fxUserEdited) return "참고환율 자동 조회 실패 · 직접 수정한 값 유지(직접 수정 가능)";
      if (Math.round(state.fxRate) === FX_DEFAULT) return "참고환율 자동 조회 실패 · 기본값 1,450원(직접 수정 가능)";
      return "참고환율 자동 조회 실패 · 현재 값 " + fxRefRateText(state.fxRate) + "원 유지(직접 수정 가능)";
    }
    if (status === "shared") return "공유 링크의 환율을 그대로 유지합니다 · 직접 수정 가능 · '최신 환율 적용'을 누르면 최신 참고환율로 갱신";
    var d = fxRef.data;
    if (!d) return "무료 참고환율 불러오는 중… · 직접 수정 가능";
    var base = fxRefRateText(d.rate) + "원/USD"
      + (d.dateLabel ? " · 기준 " + d.dateLabel : "")
      + " · 출처 " + d.source;
    if (status === "manual") return base + " · 직접 수정한 값 유지 중(직접 수정 가능)";
    return base + " · 직접 수정 가능" + (fxRef.fromCache ? " · 캐시" : "");
  }
  function renderFxRefBars() {
    var status = fxRefStatus();
    var meta = fxRefMetaText();
    var loading = fxRef.phase === "loading";
    for (var i = 0; i < FX_REF_TAGS.length; i++) {
      var tag = FX_REF_TAGS[i];
      var bar = $("fx-ref-" + tag);
      if (!bar) continue;
      bar.setAttribute("data-state", status);
      var badge = $("fx-badge-" + tag);
      if (badge) badge.textContent = "참고환율";
      var metaEl = $("fx-meta-" + tag);
      if (metaEl) metaEl.textContent = meta;
      var btn = $("fx-apply-" + tag);
      if (btn) { btn.disabled = loading; btn.classList.toggle("is-loading", loading); }
    }
  }
  function applyFxReference(rate) {
    var r2 = fxRefRound(rate);
    if (!isFinite(r2) || r2 < FX_REF_MIN || r2 > FX_REF_MAX) return;
    state.fxRate = r2;
    state.taxFxSell = r2;
    state.dividend.fxRate = Math.round(r2);
    // #in-taxfx-buy(취득일 환율)는 절대 건드리지 않는다
    var fxEl = $("in-fx"); if (fxEl) fxEl.value = String(r2);
    var taxSellEl = $("in-taxfx"); if (taxSellEl) taxSellEl.value = String(r2);
    var dvFxEl = $("dv-fx"); if (dvFxEl) dvFxEl.value = comma(Math.round(r2));
    if (data) { renderCalculator(); renderTax(); }
    if (state.dividend) renderDividend();
  }
  function requestFxReference(force) {
    var reqId = ++fxRefReqId;
    if (!force) {
      var cached = readFxCache();
      if (cached) {
        fxRef.data = cached;
        fxRef.fromCache = true;
        fxRef.phase = "ok";
        if (!state.fxUserEdited) applyFxReference(cached.rate);
        renderFxRefBars();
        return;
      }
    }
    fxRef.phase = "loading";
    renderFxRefBars();
    fetchFxReference().then(function (res) {
      if (reqId !== fxRefReqId) return;
      fxRef.data = res.data;
      fxRef.fromCache = false;
      fxRef.phase = "ok";
      writeFxCache(res.data);
      if (force || !state.fxUserEdited) {
        applyFxReference(res.data.rate);
        if (force) {
          state.fxUserEdited = false;
          shareFxLocked = false;
          saveSettings();
          saveDividend();
        }
      }
      renderFxRefBars();
    }, function () {
      if (reqId !== fxRefReqId) return;
      fxRef.phase = "error";
      renderFxRefBars();
    });
  }
  function initFxReference() {
    var btns = document.querySelectorAll("[data-fx-apply]");
    for (var i = 0; i < btns.length; i++) {
      (function (btn) {
        btn.addEventListener("click", function () {
          if (fxRef.phase === "loading") return;
          requestFxReference(true);
        });
      })(btns[i]);
    }
    if (shareFxLocked) {
      fxRef.phase = "shared";
      renderFxRefBars();
      return;
    }
    requestFxReference(false);
  }

  // 테스트용 읽기 전용 공개(내부 상태 오버라이드 아님): 순수 함수와 컷오프 시각
  try {
    if (window.Object && Object.freeze) {
      window.JMPhase8 = Object.freeze({
        topNoticeCutoffMs: TAX_DEADLINE_CUTOFF_MS,
        topNoticeVariant: topNoticeVariant,
        buildShareUrl: buildShareUrl
      });
      window.JMPhase9 = Object.freeze({
        THEME_KEY: STORAGE_THEME,
        CONSENT_VERSION: CONSENT_VERSION,
        validLeadEmail: validLeadEmail,
        trackEvent: trackEvent
      });
      window.JMPhase10 = Object.freeze({
        trackSheetCtaClick: trackSheetCtaClick,
        pwaIsStandalone: pwaIsStandalone,
        pwaIsIOS: pwaIsIOS
      });
      window.JMPhase13 = Object.freeze({
        trackSheetCtaClick: trackSheetCtaClick,
        trackCalcComplete: trackCalcComplete,
        SHEET_CTA_LOCATIONS: SHEET_CTA_LOCATIONS,
        CALC_COMPLETE_DELAY_MS: CALC_COMPLETE_DELAY_MS
      });
      window.JMPhase14 = Object.freeze({
        FX_REF_CACHE_KEY: FX_REF_CACHE_KEY,
        FX_REF_TTL_MS: FX_REF_TTL_MS,
        FX_REF_TIMEOUT_MS: FX_REF_TIMEOUT_MS,
        FX_REF_MIN: FX_REF_MIN,
        FX_REF_MAX: FX_REF_MAX,
        FX_REF_PRIMARY_URL: FX_REF_PRIMARY.url,
        FX_REF_FALLBACK_URL: FX_REF_FALLBACK.url,
        fxRefRateText: fxRefRateText,
        parseFxPrimary: parseFxPrimary,
        parseFxFallback: parseFxFallback,
        readFxCache: readFxCache
      });
      window.JMPhase141 = Object.freeze({
        BACKUP_LAST_KEY: BACKUP_LAST_KEY,
        REVIEW_CHANGED_KEY: REVIEW_CHANGED_KEY,
        backupStampText: backupStampText,
        renderReviewSyncHint: renderReviewSyncHint
      });
    }
  } catch (eExpose) { /* ignore */ }

  /* =========================================================
   * 초기화
   * ========================================================= */
  function init(dataObj, marketObj) {
    data = dataObj;
    marketplace = marketObj || window.MARKETPLACE_DATA || null;
    loadSettings();
    loadCompound();
    loadAvgDown();
    loadDividend();
    parseShareParams();
    initTopNotice();
    initTabs();
    initCalculator();
    initCompare();
    initQuizCompare();
    initTax();
    initReview();
    initBackup();
    initMatching();
    initCompound();
    initAvgDown();
    initDividend();
    initShareCards();
    initShareLinks();
    initPayCalc();
    initAlertSignup();
    initInquirySubmit();
    initPartnerModal();
    initCalcCompleteTracking();
    renderCalculator();
    renderCompare();
    renderTax();
    renderSources();
    initFxReference();
  }

  function showLoadError() {
    var summary = $("calc-summary");
    if (summary) {
      clear(summary);
      summary.appendChild(h("div", { class: "notice notice-warn", text: "데이터를 불러오지 못했습니다. 파일을 모두 같은 폴더 구조로 배포했는지 확인하세요." }));
    }
  }

  function start() {
    initTheme();
    initSheetShowcase();
    initResultCtas();
    initPwaInstall();
    // JSON(정본)을 우선 시도하고, file:// 처럼 fetch가 막힌 환경에서는 내장 데이터 래퍼를 사용한다.
    var useEmbedded = function () {
      if (window.BROKERS_DATA) init(window.BROKERS_DATA, window.MARKETPLACE_DATA || null);
      else showLoadError();
    };
    if (typeof window.fetch === "function" && /^https?:/.test(location.protocol)) {
      window.fetch("data/brokers_2026_12.json", { cache: "no-store" })
        .then(function (r) { if (!r.ok) throw new Error("http " + r.status); return r.json(); })
        .then(function (brokerData) {
          return window.fetch("data/marketplace_tools.json", { cache: "no-store" })
            .then(function (r) { return r.ok ? r.json() : null; })
            .catch(function () { return null; })
            .then(function (mktData) { init(brokerData, mktData || window.MARKETPLACE_DATA || null); });
        })
        .catch(useEmbedded);
    } else {
      useEmbedded();
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
