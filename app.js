/* app.js — 주식비용 비교허브 UI (외부 서버/추적 없음, 순수 바닐라 JS) */
(function () {
  "use strict";

  var C = window.CompareCalc;
  var F = window.LeadingFilter;
  var MB = window.MatchingBuilder;
  var BE = window.StockHubBackend;

  var STORAGE_SETTINGS = "stock_compare_hub_settings_v1";
  var STORAGE_REVIEW = "stock_compare_hub_review_v1";
  var STORAGE_SPECS = "stock_compare_hub_specs_v1";
  var FX_DEFAULT = 1450;

  var data = null;
  var marketplace = null;

  var state = {
    tab: "cost",
    market: "domestic",
    amountKRW: 1000000,
    trades: 4,
    scenario: "event",
    fxMode: "regular",
    fxRate: FX_DEFAULT,
    includeFx: true,
    includeTax: true,
    compareQuery: "",
    compareSort: "name",
    taxProfitUsd: 5000,
    taxFxRate: FX_DEFAULT,
    payVolume: 10000000,
    reviewEntries: [],
    // 6. 도구 제작·매칭
    mktQuery: "",
    mktCategory: "all",
    mktSort: "recommended",
    savedSpecs: [],
    lastSpecMarkdown: "",
    lastCreatorMarkdown: ""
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
      if (typeof s.includeFx === "boolean") state.includeFx = s.includeFx;
      if (typeof s.includeTax === "boolean") state.includeTax = s.includeTax;
      if (s.compareSort) state.compareSort = s.compareSort;
      if (isFinite(s.taxProfitUsd)) state.taxProfitUsd = s.taxProfitUsd;
      if (isFinite(s.taxFxRate) && s.taxFxRate > 0) state.taxFxRate = s.taxFxRate;
      if (isFinite(s.payVolume) && s.payVolume >= 0) state.payVolume = s.payVolume;
    } catch (e) { /* ignore */ }
  }
  function saveSettings() {
    safeSet(STORAGE_SETTINGS, JSON.stringify({
      market: state.market, amountKRW: state.amountKRW, trades: state.trades,
      scenario: state.scenario, fxMode: state.fxMode, fxRate: state.fxRate,
      includeFx: state.includeFx, includeTax: state.includeTax,
      compareSort: state.compareSort, taxProfitUsd: state.taxProfitUsd,
      taxFxRate: state.taxFxRate, payVolume: state.payVolume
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

  /* ---------------- tabs ---------------- */
  var TAB_IDS = ["cost", "compare", "tax", "review", "2027", "matching"];
  function setTab(tab) {
    if (TAB_IDS.indexOf(tab) === -1) tab = "cost";
    state.tab = tab;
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
    if (history.replaceState) {
      try { history.replaceState(null, "", "#" + tab); } catch (e) { /* file:// */ }
    }
  }
  function initTabs() {
    var buttons = document.querySelectorAll(".tab");
    for (var i = 0; i < buttons.length; i++) {
      (function (btn, idx) {
        btn.addEventListener("click", function () { setTab(btn.dataset.tab); });
        btn.addEventListener("keydown", function (ev) {
          var next = -1;
          if (ev.key === "ArrowRight") next = (idx + 1) % buttons.length;
          else if (ev.key === "ArrowLeft") next = (idx - 1 + buttons.length) % buttons.length;
          else if (ev.key === "Home") next = 0;
          else if (ev.key === "End") next = buttons.length - 1;
          if (next >= 0) {
            ev.preventDefault();
            buttons[next].focus();
            setTab(buttons[next].dataset.tab);
          }
        });
      })(buttons[i], i);
    }
    var initial = (location.hash || "").replace("#", "");
    setTab(TAB_IDS.indexOf(initial) !== -1 ? initial : "cost");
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
    syncSeg("[data-fxmode]", "fxMode", state.fxMode);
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
      chart.appendChild(h("div", { class: "bar-row" }, [
        h("div", { class: "bar-head" }, [
          h("span", { class: "bar-rank", text: String(r + 1) }),
          h("span", { class: "bar-name", text: res.name + (res.subscription > 0 ? " (구독료 포함)" : "") }),
          h("span", { class: "bar-total", text: won(res.monthly) + " / 월" })
        ]),
        track
      ]));
    }

    // details
    var details = $("calc-details");
    clear(details);
    for (var d = 0; d < results.length; d++) {
      details.appendChild(buildBrokerDetail(results[d], d, input));
    }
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
      state.fxRate = v; saveSettings(); renderCalculator();
    });

    var fxInc = $("in-fxinclude");
    fxInc.checked = state.includeFx;
    fxInc.addEventListener("change", function () { state.includeFx = fxInc.checked; saveSettings(); renderCalculator(); });

    var taxInc = $("in-taxinclude");
    taxInc.checked = state.includeTax;
    taxInc.addEventListener("change", function () { state.includeTax = taxInc.checked; saveSettings(); renderCalculator(); });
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
   * 3. 양도소득세 계산기
   * ========================================================= */
  function renderTax() {
    var r = C.capitalGainsTax(state.taxProfitUsd, state.taxFxRate);
    var summary = $("tax-summary");
    clear(summary);
    var cards = [
      { label: "원화 환산 손익", value: won(r.profitKRW), sub: "$" + r.profitUsd.toLocaleString("en-US", { maximumFractionDigits: 2 }) + " × " + comma(r.fxRate) + "원" },
      { label: "기본공제 적용", value: won(r.deductionUsed), sub: "연 250만 원 한도" },
      { label: "과세표준", value: won(r.taxable), sub: "손익 − 250만 원 (0 이상)" },
      { label: "추정 세액 (22%)", value: won(r.tax), sub: "국세 20% " + won(r.nationalTax) + " + 지방 " + won(r.localTax) },
      { label: "세후 손익", value: won(r.afterTaxKRW), sub: "원화 환산 손익 − 추정 세액" },
      { label: "실효세율", value: pctText(r.effectiveRatePct, 2), sub: "추정 세액 ÷ 원화 환산 손익" }
    ];
    for (var i = 0; i < cards.length; i++) {
      summary.appendChild(h("div", { class: "stat-card" }, [
        h("span", { class: "stat-label", text: cards[i].label }),
        h("b", { class: "stat-value", text: cards[i].value }),
        h("span", { class: "stat-sub", text: cards[i].sub })
      ]));
    }

    var steps = $("tax-steps");
    clear(steps);
    var lines = [
      ["연간 실현손익 합산", "$" + r.profitUsd.toLocaleString("en-US", { maximumFractionDigits: 2 }) + " × " + comma(r.fxRate) + "원 = " + won(r.profitKRW)],
      ["기본공제 250만 원 차감", "과세표준 = max(0, " + won(r.profitKRW) + " − 2,500,000) = " + won(r.taxable)],
      ["세율 적용", "국세 20% = " + won(r.nationalTax) + " + 지방소득세 2% = " + won(r.localTax) + " → 합계 " + won(r.tax)],
      ["결과", r.hasTax ? "추정 세액 " + won(r.tax) + " · 세후 약 " + won(r.afterTaxKRW) : (r.profitKRW <= 0 ? "손실(또는 0)이므로 양도소득세는 0원입니다. 같은 해 다른 해외주식 이익과 손익통산하세요." : "250만 원 공제 이하이므로 양도소득세는 0원입니다.")]
    ];
    for (var s = 0; s < lines.length; s++) {
      steps.appendChild(h("li", null, h("div", { class: "steps-text" }, [
        h("b", { text: lines[s][0] }),
        h("span", { class: "steps-sub", text: lines[s][1] })
      ])));
    }
  }

  function initTax() {
    var profitEl = $("in-profit");
    var fxEl = $("in-taxfx");
    profitEl.value = String(state.taxProfitUsd);
    fxEl.value = String(state.taxFxRate);
    profitEl.addEventListener("input", function () {
      state.taxProfitUsd = parseNumber(profitEl.value); saveSettings(); renderTax();
    });
    fxEl.addEventListener("input", function () {
      var v = Math.max(1, Math.min(100000, parseNumber(fxEl.value) || FX_DEFAULT));
      state.taxFxRate = v; saveSettings(); renderTax();
    });
    var chips = document.querySelectorAll(".tax-form .chip");
    for (var i = 0; i < chips.length; i++) {
      (function (btn) {
        btn.addEventListener("click", function () {
          state.taxProfitUsd = Number(btn.dataset.profit);
          profitEl.value = String(state.taxProfitUsd);
          saveSettings(); renderTax();
        });
      })(chips[i]);
    }
  }

  /* =========================================================
   * 4. 매매 원칙 복기 체크리스트 + 리딩 필터
   * ========================================================= */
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
          h("td", { class: "rv-note-cell", text: e.note || "—" }),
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
        setMsg("rv-copy-msg", ok ? "마크다운을 클립보드에 복사했습니다." : "복사에 실패했습니다. 브라우저 권한을 확인하세요.");
      });
    });

    renderReviewStats();
    renderReviewTable();
  }

  function copyText(text, cb) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { cb(true); }, function () { cb(fallbackCopy(text)); });
    } else {
      cb(fallbackCopy(text));
    }
  }
  function fallbackCopy(text) {
    try {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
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
          setTab(btn.getAttribute("data-tab") || "cost");
          try { window.scrollTo(0, 0); } catch (e) { /* ignore */ }
        } else if (action === "outbound") {
          if (BE && BE.logToolClick) BE.logToolClick("tool", toolId, "partner_tool");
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
              });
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
        setMsg("spec-msg", ok ? "견적 요청서 마크다운을 클립보드에 복사했습니다. 외부 플랫폼 의뢰 시 붙여넣어 사용하세요." : "복사에 실패했습니다. 브라우저 권한을 확인하세요.");
      });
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
      });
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
    renderMarketplaceGrid();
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
    if (pill) pill.textContent = data.meta.as_of + " 확인 기준 · 무료·광고 없음";

    var unv = $("unverified-list");
    if (unv) {
      clear(unv);
      for (var k = 0; k < data.unverified.length; k++) {
        unv.appendChild(h("li", { text: data.unverified[k] }));
      }
    }
  }

  /* =========================================================
   * 초기화
   * ========================================================= */
  function init(dataObj, marketObj) {
    data = dataObj;
    marketplace = marketObj || window.MARKETPLACE_DATA || null;
    loadSettings();
    initTabs();
    initCalculator();
    initCompare();
    initTax();
    initReview();
    initMatching();
    initPayCalc();
    renderCalculator();
    renderCompare();
    renderTax();
    renderSources();
  }

  function showLoadError() {
    var summary = $("calc-summary");
    if (summary) {
      clear(summary);
      summary.appendChild(h("div", { class: "notice notice-warn", text: "데이터를 불러오지 못했습니다. 파일을 모두 같은 폴더 구조로 배포했는지 확인하세요." }));
    }
  }

  function start() {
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
