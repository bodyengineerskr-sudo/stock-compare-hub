/*!
 * calc.js — 주식 거래비용 비교 계산 로직 (순수 함수, DOM·네트워크 의존 없음)
 * 브라우저에서는 window.CompareCalc, Node/quickjs 테스트에서는 module.exports 로 노출됩니다.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.CompareCalc = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var DEFAULTS = {
    krxRelatedPct: 0.0036396,
    secFeePct: 0.00206,
    secFeeMinUsd: 0.01,
    domesticTaxPct: 0.2,
    deductionKRW: 2500000,
    gainsRatePct: 22,
    nationalRatePct: 20,
    localRatePct: 2,
    fxRate: 1450,
  };

  function num(v, fallback) {
    var n = typeof v === "number" ? v : parseFloat(v);
    return isFinite(n) ? n : fallback;
  }

  function clamp(v, lo, hi) {
    return Math.min(hi, Math.max(lo, v));
  }

  function pct(x) {
    return (num(x, 0) || 0) / 100;
  }

  /* ---------- 국내주식: 한쪽(매수 또는 매도) 비용 ---------- */
  function domesticSideCost(amountKRW, cfg) {
    var amount = Math.max(0, num(amountKRW, 0));
    var c = cfg || {};
    var fee;

    if (Array.isArray(c.tiers) && c.tiers.length) {
      var picked = null;
      for (var i = 0; i < c.tiers.length; i++) {
        var t = c.tiers[i];
        if (t.below === null || t.below === undefined || amount < t.below) {
          picked = t;
          break;
        }
      }
      if (!picked) picked = c.tiers[c.tiers.length - 1];
      fee = amount * pct(picked.rate) + (num(picked.fixed, 0) || 0);
    } else {
      fee = amount * pct(c.broker_fee_pct) + (num(c.fixed_fee_krw, 0) || 0);
    }

    // 소액 구간 최저수수료(예: 삼성 50만 원 미만 0.497216%)
    if (c.min_fee_pct && amount > 0) {
      var below = num(c.min_fee_below_krw, 500000);
      if (amount < below) {
        fee = Math.max(fee, amount * pct(c.min_fee_pct));
      }
    }

    var related = amount * pct(c.related_fee_pct || 0);
    return { broker: fee, related: related, relatedIncluded: !!c.related_fee_included };
  }

  /* ---------- 미국주식: 환전 스프레드(한쪽) ---------- */
  function usFxCost(amountKRW, fxScenario, side, timeMode, fxRate) {
    if (!fxScenario) return 0;
    var amount = Math.max(0, num(amountKRW, 0));
    var t = fxScenario[timeMode] || fxScenario.regular;
    var v = num(t && t[side], 0);
    if (fxScenario.mode === "krw_per_usd") {
      var usd = amount / fxRate;
      return usd * v;
    }
    var spread = fxScenario.spread_pct === undefined ? 1.0 : num(fxScenario.spread_pct, 1.0);
    var remaining = 1 - v / 100; // 우대율 % 만큼 할인
    if (remaining < 0) remaining = 0;
    return amount * pct(spread) * remaining;
  }

  function usSideFee(amountKRW, cfg, fxRate) {
    var amount = Math.max(0, num(amountKRW, 0));
    var c = cfg || {};
    var fee = amount * pct(c.fee_pct);
    var minUsd = num(c.min_fee_usd, 0) || 0;
    if (minUsd > 0 && amount > 0) {
      fee = Math.max(fee, minUsd * fxRate);
    }
    return fee;
  }

  /* ---------- 증권사 1곳 평가 ---------- */
  /**
   * @param {object} broker  data/brokers_2026_12.json 의 brokers[i]
   * @param {object} input   {market:'domestic'|'us', amountKRW, tradesPerMonth, scenario:'base'|'event',
   *                          fxMode:'regular'|'offhours', fxRate, includeFx, includeTax}
   */
  function evaluateBroker(broker, input) {
    var inp = input || {};
    var scenario = inp.scenario === "base" ? "base" : "event";
    var market = inp.market === "us" ? "us" : "domestic";
    var amountKRW = Math.max(0, num(inp.amountKRW, 0));
    var trades = clamp(num(inp.tradesPerMonth, 1), 0, 10000);
    var fxRate = clamp(num(inp.fxRate, DEFAULTS.fxRate), 1, 100000);
    var fxMode = inp.fxMode === "offhours" ? "offhours" : "regular";
    var includeFx = inp.includeFx !== false;
    var includeTax = inp.includeTax !== false;

    var out = {
      id: broker.id,
      name: broker.name,
      scenario: scenario,
      market: market,
      brokerFee: 0,
      relatedFee: 0,
      relatedIncluded: false,
      tax: 0,
      secFee: 0,
      fxBuy: 0,
      fxSell: 0,
      subscription: 0,
      roundTrip: 0,
      monthly: 0,
      annual: 0,
    };

    if (market === "domestic") {
      var cfg = (broker.domestic && broker.domestic[scenario]) || {};
      var buy = domesticSideCost(amountKRW, cfg);
      var sell = domesticSideCost(amountKRW, cfg);
      out.brokerFee = buy.broker + sell.broker;
      out.relatedFee = buy.related + sell.related;
      out.relatedIncluded = buy.relatedIncluded;
      out.tax = includeTax ? amountKRW * pct(inp.taxPct !== undefined ? inp.taxPct : DEFAULTS.domesticTaxPct) : 0;
      out.roundTrip = out.brokerFee + out.relatedFee + out.tax;
    } else {
      var ucfg = (broker.us && broker.us[scenario]) || {};
      var feeBuy = usSideFee(amountKRW, ucfg, fxRate);
      var feeSell = usSideFee(amountKRW, ucfg, fxRate);
      out.brokerFee = feeBuy + feeSell;
      var usdAmount = amountKRW / fxRate;
      var secUsd = Math.max(usdAmount * pct(DEFAULTS.secFeePct), usdAmount > 0 ? DEFAULTS.secFeeMinUsd : 0);
      out.secFee = secUsd * fxRate;
      if (includeFx) {
        var fxScenario = broker.fx && broker.fx[scenario];
        out.fxBuy = usFxCost(amountKRW, fxScenario, "buy", fxMode, fxRate);
        out.fxSell = usFxCost(amountKRW, fxScenario, "sell", fxMode, fxRate);
      }
      out.roundTrip = out.brokerFee + out.secFee + out.fxBuy + out.fxSell;
    }

    var sub = 0;
    if (broker.monthly_subscription_krw) {
      sub = num(broker.monthly_subscription_krw[scenario], 0) || 0;
    }
    out.subscription = sub;
    out.monthly = out.roundTrip * trades + sub;
    out.annual = out.monthly * 12;
    return out;
  }

  function evaluateAll(data, input) {
    var list = (data && data.brokers) || [];
    var results = [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].in_calculator === false) continue;
      results.push(evaluateBroker(list[i], input));
    }
    results.sort(function (a, b) {
      return a.monthly - b.monthly;
    });
    return results;
  }

  /* ---------- 구독료 손익분기 (Phase 11 · 달고나랩 피드백) ----------
   * 현재 시장·요율·환전 조건에서 월 구독료가 있는 증권사(monthly_subscription_krw > 0)와
   * 구독료 0원 최저 비용 증권사를 비교해 '월 거래액 손익분기'를 계산한다.
   *   구독 증권사 월비용 = 월 거래액 × r_구독 + 구독료
   *   구독 없는 1위 월비용 = 월 거래액 × r_무구독
   *   → 손익분기 월 거래액 = 구독료 ÷ (r_무구독 − r_구독)
   * 요율 r 은 현재 1회 거래금액에서 evaluateBroker 로 계산한 1회 왕복 비용 ÷ 1회 거래금액.
   * 모든 숫자는 data/brokers_2026_12.json 정본에서 계산하며 하드코딩하지 않는다.
   * 월 거래액 = 1회 거래금액 × 월 왕복 매매 횟수(계산기 1회 거래금액 단위와 동일, 매수 1회 기준).
   */
  function formatManwonWon(v) {
    var man = Math.round(num(v, 0) / 10000);
    if (Math.abs(man) < 10000) return thousands(String(Math.max(0, man))) + "만 원";
    var neg = man < 0;
    var absMan = Math.abs(man);
    var eok = Math.floor(absMan / 10000);
    var rest = absMan % 10000;
    return (neg ? "-" : "") + thousands(String(eok)) + "억" + (rest ? " " + thousands(String(rest)) + "만" : "") + " 원";
  }

  function formatVolumeShort(v) {
    var n = Math.max(0, num(v, 0));
    if (n >= 10000 && Math.abs(n / 10000 - Math.round(n / 10000)) < 1e-6) return formatManwonWon(n);
    return formatKRW(n);
  }

  /* 한글 조사(이/가) — 증권사 이름 끝 글자의 받침 유무로 결정 (예: 나무+가, 키움증권+이) */
  function withJosa(word, afterBatchim, afterNoBatchim) {
    var s = String(word === null || word === undefined ? "" : word);
    var ch = s.charCodeAt(s.length - 1);
    var hasBatchim = ch >= 0xAC00 && ch <= 0xD7A3 && ((ch - 0xAC00) % 28) > 0;
    return s + (hasBatchim ? afterBatchim : afterNoBatchim);
  }

  function subscriptionBreakeven(data, input) {
    var inp = input || {};
    var market = inp.market === "us" ? "us" : "domestic";
    var scenario = inp.scenario === "base" ? "base" : "event";
    var amount = Math.max(0, num(inp.amountKRW, 0));
    var trades = clamp(num(inp.tradesPerMonth, 1), 0, 10000);
    var volume = amount * trades;
    var results = evaluateAll(data, inp);
    var out = {
      active: false,
      hasSubscription: false,
      market: market,
      scenario: scenario,
      amountKRW: amount,
      tradesPerMonth: trades,
      currentMonthlyVolume: volume,
      subBroker: null,
      zeroBroker: null,
      breakevenKRW: null,
      breakevenManwon: null,
      aboveBreakeven: null,
      monthlyDiff: 0,
      diffRatePct: 0,
      currentCheapestId: results.length ? results[0].id : "",
      currentCheapestName: results.length ? results[0].name : "",
      reason: "no_subscription",
      message: "",
    };
    var zeroList = [], subList = [];
    for (var i = 0; i < results.length; i++) {
      if (results[i].subscription > 0) subList.push(results[i]);
      else zeroList.push(results[i]);
    }
    if (!subList.length) return out; // 기본 요율처럼 구독 증권사가 없는 조건
    out.hasSubscription = true;
    if (!zeroList.length || amount <= 0 || trades <= 0) { out.reason = "no_data"; return out; }

    var sub = subList[0];   // 결과는 월비용 오름차순 → 구독 증권사 중 1위
    var zero = zeroList[0]; // 구독료 0원 증권사 중 1위
    out.subBroker = {
      id: sub.id, name: sub.name, subscription: sub.subscription, roundTrip: sub.roundTrip,
      monthly: sub.monthly, annual: sub.annual, ratePct: (sub.roundTrip / amount) * 100,
    };
    out.zeroBroker = {
      id: zero.id, name: zero.name, subscription: 0, roundTrip: zero.roundTrip,
      monthly: zero.monthly, annual: zero.annual, ratePct: (zero.roundTrip / amount) * 100,
    };
    var diffRatePct = out.zeroBroker.ratePct - out.subBroker.ratePct; // 1회 왕복 요율 차이(%p)
    out.diffRatePct = diffRatePct;
    out.monthlyDiff = Math.abs(sub.monthly - zero.monthly);
    var subCostText = formatKRW(sub.subscription);

    if (diffRatePct <= 1e-12) {
      out.reason = "never";
      out.aboveBreakeven = false;
      out.message = sub.name + "는 구독료(월 " + subCostText + ")가 있는데 1회 왕복 요율도 " + zero.name +
        "보다 낮지 않아(각각 " + formatPct(out.subBroker.ratePct, 4) + " vs " + formatPct(out.zeroBroker.ratePct, 4) +
        ") 거래액을 늘려도 구독이 유리해지는 구간이 없어요";
      return out;
    }

    var breakeven = sub.subscription / (diffRatePct / 100); // 월 거래액(원)
    out.breakevenKRW = breakeven;
    out.breakevenManwon = Math.ceil(breakeven / 10000 - 1e-9);
    out.aboveBreakeven = volume >= breakeven - 1e-6;
    out.reason = out.aboveBreakeven ? "above" : "below";
    out.active = true;

    var beAmountText = "월 약 " + formatManwonWon(out.breakevenManwon * 10000);
    var beText = beAmountText + " 이상";
    var curText = "월 거래액 " + formatVolumeShort(volume);
    if (out.aboveBreakeven) {
      out.message = "현재 " + curText + "은 구독 손익분기(" + beAmountText + ") 이상 — 구독료(" + subCostText + ") 포함해도 " +
        withJosa(sub.name, "이", "가") + " " + zero.name + "보다 월 " + formatKRW(out.monthlyDiff) + " 유리해요";
    } else {
      out.message = "구독료(" + subCostText + ") 포함 시 " + withJosa(zero.name, "이", "가") + " 더 유리 — " + beText + " 거래 시 " +
        sub.name + " 구독이 유리해요 (현재 " + curText + " 기준 월 " + formatKRW(out.monthlyDiff) + " 차이)";
    }
    return out;
  }

  /* ---------- 조건 나란히 비교 (Phase 12 · 오늘의 생활노트 피드백) ----------
   * kind = "fx"   : 정규시간(fxMode regular) vs 시간 외·주말(fxMode offhours) — 미국주식 전용
   * kind = "tier" : 우대 적용(scenario event) vs 기본 요율(scenario base)
   * 증권사별 두 조건의 월 비용·순위(동점은 공동 순위)·차이·순위 변동을 data 정본에서 실시간 계산한다.
   * 행: { id, name, a:{monthly, rank, rankText}, b:{monthly, rank, rankText}, diff, rankShift,
   *       rankShiftText, isMax, line }
   *   · diff = b.monthly − a.monthly (a = 기준, b = 비교 대상)
   *   · rankShift = b.rank − a.rank  (>0 순위 하락 ▼N, <0 순위 상승 ▲N, 0 유지)
   *   · rows 는 a.monthly 오름차순(동일 금액이면 b.monthly → id 오름차순)
   * 숫자는 하드코딩하지 않고 data/brokers_2026_12.json 정본에서 evaluateAll 로 계산한다.
   */
  function rankCompetition(list) {
    var ranks = {}, counts = {};
    var prev = null, prevRank = 0;
    for (var i = 0; i < list.length; i++) {
      var m = list[i].monthly;
      var rank = (prev !== null && Math.abs(m - prev) < 0.005) ? prevRank : i + 1;
      ranks[list[i].id] = rank;
      counts[rank] = (counts[rank] || 0) + 1;
      prev = m; prevRank = rank;
    }
    return { ranks: ranks, counts: counts };
  }

  function rankLabel(rank, count) {
    return (count > 1 ? "공동 " : "") + rank + "위";
  }

  function signedCompareWon(v) {
    var r = Math.round(num(v, 0));
    return r > 0 ? "+" + formatKRW(r) : formatKRW(r);
  }

  function sideBySideCompare(data, input, kind) {
    var inp = input || {};
    var k = kind === "tier" ? "tier" : "fx";
    var market = inp.market === "us" ? "us" : "domestic";
    var scenario = inp.scenario === "base" ? "base" : "event";
    var amount = Math.max(0, num(inp.amountKRW, 0));
    var trades = clamp(num(inp.tradesPerMonth, 1), 0, 10000);
    var out = {
      kind: k,
      market: market,
      active: false,
      reason: "",
      labelA: k === "tier" ? "우대 적용" : "정규시간",
      labelB: k === "tier" ? "기본 요율" : "시간 외·주말",
      shortA: k === "tier" ? "우대" : "정규",
      scenario: scenario,
      includeFx: inp.includeFx !== false,
      amountKRW: amount,
      tradesPerMonth: trades,
      rows: [],
      maxDiff: 0,
      maxDiffId: null,
      maxDiffName: null,
      changedCount: 0,
      hint: "",
      note: "",
    };
    if (k === "fx" && market !== "us") { out.reason = "domestic_no_fx"; return out; }
    if (amount <= 0 || trades <= 0) { out.reason = "no_data"; return out; }

    var inpA = {}, inpB = {}, key;
    for (key in inp) if (Object.prototype.hasOwnProperty.call(inp, key)) { inpA[key] = inp[key]; inpB[key] = inp[key]; }
    if (k === "tier") {
      inpA.scenario = "event";
      inpB.scenario = "base";
    } else {
      inpA.fxMode = "regular";
      inpB.fxMode = "offhours";
    }
    var resA = evaluateAll(data, inpA);
    var resB = evaluateAll(data, inpB);
    if (!resA.length || !resB.length) { out.reason = "no_data"; return out; }

    var rankA = rankCompetition(resA);
    var rankB = rankCompetition(resB);
    var mapB = {};
    for (var j = 0; j < resB.length; j++) mapB[resB[j].id] = resB[j];

    var rows = [];
    for (var i = 0; i < resA.length; i++) {
      var ra = resA[i];
      var rb = mapB[ra.id];
      if (!rb) continue;
      var diff = rb.monthly - ra.monthly;
      var rankShift = rankB.ranks[ra.id] - rankA.ranks[ra.id];
      rows.push({
        id: ra.id,
        name: ra.name,
        a: {
          monthly: ra.monthly,
          rank: rankA.ranks[ra.id],
          rankText: rankLabel(rankA.ranks[ra.id], rankA.counts[rankA.ranks[ra.id]]),
        },
        b: {
          monthly: rb.monthly,
          rank: rankB.ranks[ra.id],
          rankText: rankLabel(rankB.ranks[ra.id], rankB.counts[rankB.ranks[ra.id]]),
        },
        diff: diff,
        rankShift: rankShift,
        rankShiftText: rankShift > 0 ? "▼" + rankShift : (rankShift < 0 ? "▲" + (-rankShift) : "유지"),
        isMax: false,
        line: "",
      });
    }
    if (!rows.length) { out.reason = "no_data"; return out; }

    rows.sort(function (x, y) {
      var da = x.a.monthly - y.a.monthly;
      if (Math.abs(da) >= 0.005) return da;
      var db = x.b.monthly - y.b.monthly;
      if (Math.abs(db) >= 0.005) return db;
      return x.id < y.id ? -1 : (x.id > y.id ? 1 : 0);
    });

    var maxDiff = 0, maxId = null, maxName = null, changed = 0;
    for (var r = 0; r < rows.length; r++) {
      var rw = rows[r];
      if (Math.round(rw.diff) > 0) changed += 1;
      if (rw.diff > maxDiff) { maxDiff = rw.diff; maxId = rw.id; maxName = rw.name; }
    }
    for (var m = 0; m < rows.length; m++) {
      var row = rows[m];
      row.isMax = (row.id === maxId && Math.round(maxDiff) > 0);
      row.line = out.shortA + " " + formatKRW(row.a.monthly) + " (" + row.a.rankText + ")" +
        " ↔ " + out.labelB + " " + formatKRW(row.b.monthly) + " (" + row.b.rankText + ")" +
        " · 차이 " + signedCompareWon(row.diff);
    }

    out.rows = rows;
    out.maxDiff = maxDiff;
    out.maxDiffId = maxId;
    out.maxDiffName = maxName;
    out.changedCount = changed;
    out.active = true;

    if (k === "fx") {
      if (!out.includeFx) {
        out.note = "환전 스프레드를 포함하지 않아 정규시간·시간 외·주말 차이가 0원으로 표시됩니다. ‘환전 스프레드 포함’을 체크하면 실제 차이를 볼 수 있어요.";
      }
      if (Math.round(maxDiff) > 0) {
        var amtText = maxDiff >= 10000 ? formatManwonWon(maxDiff) : formatKRW(Math.round(maxDiff));
        out.hint = "밤·주말 환전 시 최대 +" + amtText + " 차이 — 나란히 비교 보기";
      }
    } else if (Math.round(maxDiff) <= 0) {
      out.note = "우대 적용과 기본 요율이 같은 조건이라 차이가 0원입니다.";
    }
    return out;
  }

  /* ---------- 미국주식 양도소득세 간편 계산 ----------
   * Phase 11 — 매수(취득일)·매도(양도일) 환율 분리 + 환차익 분해
   *   원화 매도금액 = 매도 달러 × 매도 환율
   *   원화 매수금액 = 매수 달러 × 매수 환율
   *   원화 양도차익 = 원화 매도금액 − 원화 매수금액 − 원화 환산 필요경비
   *   순수 주가 손익(원 환산) = 실현손익(USD) × 매도 환율
   *   환차익(환율 변동분) = 매수 달러 × (매도 환율 − 매수 환율)
   *   → 순수 주가 손익 + 환차익 − 필요경비 = 원화 양도차익
   * 취득가액(매수 달러)을 0(미입력)으로 두면 매도 달러 = 실현손익(USD)이 되어
   * 기존 단일 환율 계산(실현손익 × 환율)과 100% 같은 결과가 나온다(하위호환).
   * 호출: capitalGainsTax(profitUsd, fxRate) · capitalGainsTax(profitUsd, fxBuy, fxSell, opts) ·
   *       capitalGainsTax({ profitUsd, fxBuy, fxSell, buyUsd, costKRW })
   */
  function capitalGainsTax(profitUsdOrParams, fxBuyArg, fxSellArg, opts) {
    var p;
    if (profitUsdOrParams && typeof profitUsdOrParams === "object") {
      p = profitUsdOrParams;
    } else {
      p = {
        profitUsd: profitUsdOrParams,
        fxBuy: fxBuyArg,
        fxSell: fxSellArg,
        buyUsd: opts && opts.buyUsd,
        costKRW: opts && opts.costKRW,
      };
    }
    var usd = num(p.profitUsd, 0);
    var fxBuy = clamp(num(p.fxBuy, DEFAULTS.fxRate), 1, 100000);
    var fxSell = clamp(num(p.fxSell === undefined || p.fxSell === null ? fxBuy : p.fxSell, fxBuy), 1, 100000);
    var buyUsd = Math.max(0, num(p.buyUsd, 0));
    var costKRW = Math.max(0, num(p.costKRW, 0));
    var sellUsd = buyUsd + usd;                 // 매도 달러 = 취득(매수) 달러 + 실현손익(달러)
    var proceedsKRW = sellUsd * fxSell;        // 원화 매도금액
    var costBasisKRW = buyUsd * fxBuy;         // 원화 매수금액
    var profitKRW = proceedsKRW - costBasisKRW - costKRW; // 원화 양도차익
    var stockGainKRW = usd * fxSell;           // 순수 주가 손익(원 환산)
    var fxGainKRW = buyUsd * (fxSell - fxBuy); // 환차익(+) / 환차손(−)
    var positive = Math.max(0, profitKRW);
    var deductionUsed = Math.min(positive, DEFAULTS.deductionKRW);
    var taxable = Math.max(0, profitKRW - DEFAULTS.deductionKRW);
    var national = taxable * pct(DEFAULTS.nationalRatePct);
    var local = taxable * pct(DEFAULTS.localRatePct);
    var tax = national + local;
    return {
      profitUsd: usd,
      fxRate: fxSell,
      fxBuy: fxBuy,
      fxSell: fxSell,
      buyUsd: buyUsd,
      sellUsd: sellUsd,
      costKRW: costKRW,
      proceedsKRW: proceedsKRW,
      costBasisKRW: costBasisKRW,
      stockGainKRW: stockGainKRW,
      fxGainKRW: fxGainKRW,
      hasBuyAmount: buyUsd > 0,
      profitKRW: profitKRW,
      deductionUsed: deductionUsed,
      taxable: taxable,
      nationalTax: national,
      localTax: local,
      tax: tax,
      afterTaxKRW: profitKRW - tax,
      effectiveRatePct: positive > 0 ? (tax / positive) * 100 : 0,
      hasTax: taxable > 0,
    };
  }

  /* ---------- 비리딩 매매 복기 체크리스트 ---------- */
  function sanitizeEntry(e) {
    var src = e || {};
    var emotion = Math.round(clamp(num(src.emotion, 3), 1, 5));
    var rr = clamp(num(src.rr, 1), 0, 100);
    return {
      id: String(src.id || ""),
      date: typeof src.date === "string" ? src.date.slice(0, 10) : "",
      entryRule: !!src.entryRule,
      stopKept: !!src.stopKept,
      emotion: emotion,
      rr: rr,
      note: typeof src.note === "string" ? src.note.slice(0, 300) : "",
    };
  }

  function checklistStats(entries) {
    var list = Array.isArray(entries) ? entries.map(sanitizeEntry) : [];
    var n = list.length;
    var entryKept = 0, stopKept = 0, emotionSum = 0, rrSum = 0;
    for (var i = 0; i < n; i++) {
      if (list[i].entryRule) entryKept++;
      if (list[i].stopKept) stopKept++;
      emotionSum += list[i].emotion;
      rrSum += list[i].rr;
    }
    var checksTotal = n * 2;
    var checksKept = entryKept + stopKept;
    return {
      count: n,
      entryRulePct: n ? (entryKept / n) * 100 : 0,
      stopKeptPct: n ? (stopKept / n) * 100 : 0,
      checksTotal: checksTotal,
      checksKept: checksKept,
      compliancePct: checksTotal ? (checksKept / checksTotal) * 100 : 0,
      avgEmotion: n ? emotionSum / n : 0,
      avgRR: n ? rrSum / n : 0,
    };
  }

  function emotionLabel(v) {
    var e = Math.round(clamp(num(v, 3), 1, 5));
    return ["", "매우 냉정", "차분", "보통", "조급", "충동"][e];
  }

  function checklistToMarkdown(entries) {
    var list = Array.isArray(entries) ? entries.map(sanitizeEntry) : [];
    var s = checklistStats(list);
    var lines = [];
    lines.push("# 매매 원칙 복기 노트");
    lines.push("");
    lines.push("- 기록 수: " + s.count + "건");
    lines.push("- 원칙 준수율: " + s.compliancePct.toFixed(1) + "% (진입 근거 " + s.entryRulePct.toFixed(1) + "% · 손절 원칙 " + s.stopKeptPct.toFixed(1) + "%)");
    lines.push("- 평균 감정 점수: " + s.avgEmotion.toFixed(1) + " / 5 (1=매우 냉정, 5=충동)");
    lines.push("- 평균 계획 손익비: " + "1 : " + s.avgRR.toFixed(2));
    lines.push("");
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      lines.push("## " + (e.date || "날짜 미기재") + (e.note ? " — " + e.note : ""));
      lines.push("- 진입 근거 확인: " + (e.entryRule ? "예" : "아니오"));
      lines.push("- 손절 원칙 준수: " + (e.stopKept ? "예" : "아니오"));
      lines.push("- 감정 점수: " + e.emotion + "/5 (" + emotionLabel(e.emotion) + ")");
      lines.push("- 계획 손익비: 1 : " + e.rr.toFixed(2));
      lines.push("");
    }
    return lines.join("\n");
  }

  /* ---------- 결제 채널 수수료·손익분기 (Phase 1 → Phase 2) ----------
   * 모든 수수료율은 VAT 10% 포함 실효치.
   * 토스·리틀리 자체 PG 결제는 ‘본인 직판(own_digital)’ 전용이며,
   * 타인(제작자) 용역 대금을 받아 대신 정산하면 미등록 PG 위험(전금법).
   */
  var PAYMENT_CHANNELS = [
    {
      id: "littly",
      name: "Phase 1 · 리틀리 결제 링크",
      short: "리틀리(기본)",
      fixed_first_year_krw: 0,
      annual_fixed_krw: 0,
      variable_pct: 8.69,
      best_pct: 4.29,
      note: "가입·월 0원. 기본 5% + PG 2.9%(VAT 포함 8.69%). 누적 거래액 1천만↑ 4% / 1억↑ 3% / 10억↑ 2% / 30억↑ 1% + PG 2.9%(VAT 포함 최저 4.29%). 매주 금요일 자동 정산(하한 없음)."
    },
    {
      id: "toss_direct",
      name: "Phase 2 · 토스페이먼츠 직접 가입",
      short: "토스 직접",
      fixed_first_year_krw: 363000,
      annual_fixed_krw: 121000,
      variable_pct: 3.96,
      best_pct: 3.96,
      note: "가입비 22만 원 + 연관리비 11만 원(VAT 별도 → 첫해 36.3만 원). 카드 3.4% + 에스크로 0.2% = VAT 포함 3.96%."
    },
    {
      id: "portone_toss",
      name: "Phase 2 · 포트원 + 토스 (패키지)",
      short: "포트원+토스",
      fixed_first_year_krw: 121000,
      annual_fixed_krw: 121000,
      variable_pct: 3.74,
      best_pct: 3.74,
      note: "포트원 경유 시 토스 가입비(20~22만 원) 면제 혜택 가능. 토스 일반카드 3.20%(VAT 3.52%) + 에스크로 0.2% = 3.74%. 월 순거래액 5,000만 원 미만 포트원 무료(초과 시 월 10만 원). ※ 계약조건 변동 가능 — 실제 포트원 확인 필요."
    },
    {
      id: "kmong",
      name: "보조 채널 · 크몽 (70만 원 이하)",
      short: "크몽(보조)",
      fixed_first_year_krw: 0,
      annual_fixed_krw: 0,
      variable_pct: 21.67,
      best_pct: 21.67,
      note: "16.4% + 3.3% + VAT 10% = 실효 21.67%. 비교 기준선(외부 플랫폼 보조 채널)."
    }
  ];

  function paymentChannel(id) {
    for (var i = 0; i < PAYMENT_CHANNELS.length; i++) {
      if (PAYMENT_CHANNELS[i].id === id) return PAYMENT_CHANNELS[i];
    }
    return null;
  }

  /** 연 거래액 기준 채널 비용 (firstYear=true 면 첫해 고정비) */
  function paymentFee(id, annualVolumeKRW, firstYear) {
    var ch = paymentChannel(id);
    if (!ch) return { fee: 0, effectiveRatePct: 0 };
    var vol = Math.max(0, num(annualVolumeKRW, 0));
    var fixed = firstYear === false ? ch.annual_fixed_krw : ch.fixed_first_year_krw;
    var fee = fixed + vol * pct(ch.variable_pct);
    return {
      id: ch.id,
      name: ch.name,
      fixed: fixed,
      variable: vol * pct(ch.variable_pct),
      fee: fee,
      net: vol - fee,
      effectiveRatePct: vol > 0 ? (fee / vol) * 100 : 0,
    };
  }

  /** 변동 수수료만 반영한 실수령액(고정비 제외) — useBest=true 면 카드사 최저 구간 요율 */
  function netReceipt(id, amountKRW, useBest) {
    var ch = paymentChannel(id);
    if (!ch) return num(amountKRW, 0);
    var rate = useBest ? ch.best_pct : ch.variable_pct;
    return num(amountKRW, 0) * (1 - pct(rate));
  }

  /** A 채널 대비 B 채널로 바꿨을 때 고정비를 회수하는 연 거래액 */
  function breakEvenVolume(annualFixedKRW, newPct, baselinePct) {
    var diff = num(baselinePct, 0) - num(newPct, 0);
    if (diff <= 0) return Infinity;
    return (num(annualFixedKRW, 0) * 100) / diff;
  }

  /** 채널별 비교(첫해 고정비 포함, 리틀리 기본 8.69% = 손익분기 기준선) */
  function paymentComparison(annualVolumeKRW, firstYear) {
    var base = paymentFee("littly", annualVolumeKRW, firstYear);
    var out = [];
    for (var i = 0; i < PAYMENT_CHANNELS.length; i++) {
      var ch = PAYMENT_CHANNELS[i];
      var r = paymentFee(ch.id, annualVolumeKRW, firstYear);
      var chBase = paymentFee("littly", annualVolumeKRW, firstYear);
      r.savingsVsLittlyBase = chBase.fee - r.fee;
      r.breakEvenVsLittlyBase = ch.id === "littly" ? 0 : breakEvenVolume(ch.fixed_first_year_krw, ch.variable_pct, 8.69);
      r.breakEvenVsLittlyBest = ch.id === "littly" ? 0 : breakEvenVolume(ch.fixed_first_year_krw, ch.variable_pct, 4.29);
      out.push(r);
    }
    out.sort(function (a, b) { return a.fee - b.fee; });
    return { baselineFee: base.fee, results: out };
  }

  /* ---------- 복리·적립식 계산기 (가정치 기반 순수 수학 시뮬레이션) ----------
   * · 입력한 수익률은 가정치일 뿐이며 실제 투자 성과를 약속하지 않는다.
   * · 월 복리: 매월 말 적립 + 매월 이자 재투자 (월이율 = 연이율 ÷ 12)
   * · 연 복리: 연말에 연이율로 이자 계산 + 그 해 적립금(월 적립금 × 12) 합산
   * · 실질가치 = 평가금 ÷ (1 + 물가상승률)^연차 (명목 → 현재가치 환산)
   * · 양도세 간이 차감 = max(0, 최종 평가익 − 250만 원) × 22% (참고 추정치)
   */
  var COMPOUND_DEFAULTS = {
    initial: 10000000,
    monthly: 500000,
    annualRatePct: 7.0,
    years: 10,
    compounding: "monthly",
    reflectInflation: true,
    inflationPct: 2.5,
    applyTax: false,
    deductionKRW: 2500000,
    taxRatePct: 22,
  };

  function compoundGrowth(params) {
    var p = params || {};
    var initial = clamp(num(p.initial, COMPOUND_DEFAULTS.initial), 0, 1e15);
    var monthly = clamp(num(p.monthly, COMPOUND_DEFAULTS.monthly), 0, 1e15);
    var ratePct = clamp(num(p.annualRatePct, COMPOUND_DEFAULTS.annualRatePct), 0, 30);
    var years = Math.round(clamp(num(p.years, COMPOUND_DEFAULTS.years), 1, 40));
    var mode = p.compounding === "annual" ? "annual" : "monthly";
    var inflationPct = clamp(num(p.inflationPct, COMPOUND_DEFAULTS.inflationPct), 0, 20);
    var reflectInflation = p.reflectInflation !== false;
    var applyTax = p.applyTax === true;
    var deductionKRW = Math.max(0, num(p.deductionKRW, COMPOUND_DEFAULTS.deductionKRW));
    var taxRatePct = clamp(num(p.taxRatePct, COMPOUND_DEFAULTS.taxRatePct), 0, 100);

    var r = ratePct / 100;
    var rM = r / 12;
    var infl = inflationPct / 100;
    var months = years * 12;

    var balance = initial;
    var principal = initial;
    var rows = [];
    var crossingYear = null;

    function pushRow(year, yearInterest) {
      var profit = balance - principal;
      var real = reflectInflation ? balance / Math.pow(1 + infl, year) : balance;
      rows.push({
        year: year,
        principal: principal,
        yearInterest: yearInterest,
        profit: profit,
        balance: balance,
        realValue: real,
        profitSharePct: balance > 0 ? (profit / balance) * 100 : 0,
      });
      if (crossingYear === null && principal > 0 && profit >= principal) crossingYear = year;
    }

    if (mode === "monthly") {
      var yearInterest = 0;
      for (var m = 1; m <= months; m++) {
        var interest = balance * rM;
        balance += interest + monthly;
        principal += monthly;
        yearInterest += interest;
        if (m % 12 === 0) {
          pushRow(m / 12, yearInterest);
          yearInterest = 0;
        }
      }
    } else {
      for (var y = 1; y <= years; y++) {
        var yi = balance * r;
        balance += yi + monthly * 12;
        principal += monthly * 12;
        pushRow(y, yi);
      }
    }

    var totalPrincipal = principal;
    var finalBalance = balance;
    var totalProfit = finalBalance - totalPrincipal;
    var multiple = totalPrincipal > 0 ? finalBalance / totalPrincipal : 0;
    var profitPct = totalPrincipal > 0 ? (totalProfit / totalPrincipal) * 100 : 0;

    var deductionUsed = Math.min(Math.max(0, totalProfit), deductionKRW);
    var taxable = Math.max(0, totalProfit - deductionKRW);
    var tax = applyTax ? taxable * (taxRatePct / 100) : 0;
    var afterTaxBalance = finalBalance - tax;
    var afterTaxProfit = afterTaxBalance - totalPrincipal;

    var inflationFactor = Math.pow(1 + infl, years);
    var nominalForReal = applyTax ? afterTaxBalance : finalBalance;
    var realValue = reflectInflation ? nominalForReal / inflationFactor : nominalForReal;
    var realProfit = realValue - totalPrincipal;
    var realDropPct = reflectInflation && nominalForReal > 0 ? (1 - 1 / inflationFactor) * 100 : 0;

    return {
      initial: initial,
      monthly: monthly,
      annualRatePct: ratePct,
      years: years,
      months: months,
      compounding: mode,
      reflectInflation: reflectInflation,
      inflationPct: inflationPct,
      inflationFactor: inflationFactor,
      applyTax: applyTax,
      deductionKRW: deductionKRW,
      taxRatePct: taxRatePct,
      totalPrincipal: totalPrincipal,
      totalContributions: totalPrincipal - initial,
      finalBalance: finalBalance,
      totalProfit: totalProfit,
      multiple: multiple,
      profitPct: profitPct,
      deductionUsed: deductionUsed,
      taxable: taxable,
      tax: tax,
      afterTaxBalance: afterTaxBalance,
      afterTaxProfit: afterTaxProfit,
      realValue: realValue,
      realProfit: realProfit,
      realDropPct: realDropPct,
      rule72Years: ratePct > 0 ? 72 / ratePct : null,
      crossingYear: crossingYear,
      firstYearInterest: rows.length ? rows[0].yearInterest : 0,
      lastYearInterest: rows.length ? rows[rows.length - 1].yearInterest : 0,
      rows: rows,
    };
  }

  function compoundToMarkdown(res) {
    if (!res || !res.rows) return "";
    var r = res;
    var L = [];
    L.push("# 복리·적립식 시뮬레이션 결과");
    L.push("");
    L.push("> 입력한 수익률은 단순 가정치이며 실제 투자 수익을 보장하지 않습니다. 투자 판단과 책임은 본인에게 있습니다.");
    L.push("");
    L.push("## 입력 가정");
    L.push("- 초기 투자금: " + formatKRW(r.initial));
    L.push("- 월 적립금: " + formatKRW(r.monthly) + " (매월 말 적립)");
    L.push("- 예상 연 수익률: " + r.annualRatePct.toFixed(1) + "% (가정치)");
    L.push("- 투자 기간: " + r.years + "년 (" + r.months + "개월)");
    L.push("- 복리 주기: " + (r.compounding === "monthly" ? "월 복리" : "연 복리"));
    L.push("- 물가상승률: " + (r.reflectInflation ? "연 " + r.inflationPct.toFixed(1) + "% 반영" : "미반영"));
    L.push("- 양도세 간이 차감: " + (r.applyTax ? "적용 (최종 평가익 − " + formatKRW(r.deductionKRW) + " 공제 × " + r.taxRatePct.toFixed(0) + "%, 참고 추정치)" : "미적용"));
    L.push("");
    L.push("## 요약");
    L.push("| 항목 | 금액 | 비고 |");
    L.push("|---|---:|---|");
    L.push("| 최종 평가금액 | " + formatKRW(r.applyTax ? r.afterTaxBalance : r.finalBalance) + " | " + (r.applyTax ? "세전 " + formatKRW(r.finalBalance) + " − 양도세 " + formatKRW(r.tax) : (r.compounding === "monthly" ? "월 복리" : "연 복리")) + " |");
    L.push("| 총 납입 원금 | " + formatKRW(r.totalPrincipal) + " | 초기 " + formatKRW(r.initial) + " + 월 " + formatKRW(r.monthly) + " × " + r.months + "개월 |");
    L.push("| 누적 복리 수익 | " + formatKRW(r.totalProfit) + " | ×" + r.multiple.toFixed(2) + " 배 · 수익률 " + r.profitPct.toFixed(1) + "%" + (r.applyTax ? " · 세후 수익 " + formatKRW(r.afterTaxProfit) : "") + " |");
    L.push("| " + (r.reflectInflation ? "물가 반영 실질가치" : "실질가치(물가 미반영)") + " | " + formatKRW(r.realValue) + " | " + (r.reflectInflation ? "연 물가 " + r.inflationPct.toFixed(1) + "% 가정 · 명목 대비 −" + r.realDropPct.toFixed(1) + "%" : "명목 평가금과 동일") + " |");
    L.push("");
    L.push("## 핵심 마일스톤");
    L.push("- 72법칙 원금 2배 소요 기간: " + (r.rule72Years !== null ? "약 " + r.rule72Years.toFixed(1) + "년 (72 ÷ " + r.annualRatePct.toFixed(1) + "%)" : "수익률 0%"));
    L.push("- 복리 수익이 원금을 추월하는 해: " + (r.crossingYear !== null ? r.crossingYear + "년차" : r.years + "년 기간 내 미도달"));
    L.push("- " + r.years + "년차 한 해 복리 수익: " + formatKRW(r.lastYearInterest));
    L.push("");
    L.push("## 연도별 상세 (세전 기준)");
    L.push("| 연차 | 누적 원금 | 연 수익(이자) | 총 평가금 | 실질가치 | 수익 비중 |");
    L.push("|---:|---:|---:|---:|---:|---:|");
    for (var i = 0; i < r.rows.length; i++) {
      var row = r.rows[i];
      L.push("| " + row.year + "년차 | " + formatKRW(row.principal) + " | " + formatKRW(row.yearInterest) + " | " + formatKRW(row.balance) + " | " + formatKRW(row.realValue) + " | " + row.profitSharePct.toFixed(1) + "% |");
    }
    L.push("");
    L.push("※ 단순 가정치 기반 시뮬레이션이며 투자·세무 자문이 아닙니다.");
    return L.join("\n");
  }

  /* ---------- 8. 물타기·평단가 계산기 (입력 가정치 기반 순수 수학) ----------
   * · 입력한 단가·수량·수수료율은 가정치이며 투자 권유나 수익 보장이 아닙니다(보장하지 않음).
   * · 순수 평단 = 총 매수금 ÷ 총 수량 (수수료 제외)
   * · 실질 본전가 = 총 매수금 × (1 + 매수 수수료율) ÷ [총 수량 × (1 − 매수 수수료율 − 매도 세율)]
   * · 본전 회복 필요 상승률 = (본전가 ÷ 현재가 − 1) × 100  (손실률 −50%면 +100% 필요)
   * · 목표 평단가 역산(기존 보유 기준 · 현재가로 추가 매수 가정) = 기존 수량 × (기존 평단 − 목표 평단) ÷ (목표 평단 − 현재가)
   */
  var AVGDOWN_PRESETS = {
    kospi: {
      id: "kospi", label: "국내 코스피", currency: "KRW",
      feePct: 0.015, taxPct: 0.20,
      taxNote: "2026년 코스피 매도 세금: 증권거래세 0.05% + 농어촌특별세 0.15% = 합계 0.20% (2026-01-01 시행)",
    },
    kosdaq: {
      id: "kosdaq", label: "국내 코스닥", currency: "KRW",
      feePct: 0.015, taxPct: 0.20,
      taxNote: "2026년 코스닥 매도 세금: 증권거래세 0.20% (농어촌특별세 없음 · 2026-01-01 시행)",
    },
    etf: {
      id: "etf", label: "국내 ETF", currency: "KRW",
      feePct: 0.015, taxPct: 0.00,
      taxNote: "국내 상장 ETF 매도: 증권거래세·농어촌특별세 면제 (0%)",
    },
    us: {
      id: "us", label: "미국 주식", currency: "USD",
      feePct: 0.07, taxPct: 0.00,
      taxNote: "미국 주식 매도 세율 기본 0% (SEC Fee·환전 스프레드 등은 별도 — 증권사·거래소 안내 확인)",
    },
  };
  var AVGDOWN_DEFAULTS = {
    market: "kospi", feePct: 0.015, taxPct: 0.20, includeFee: true,
    avgPrice: 10000, qty: 100,
    buys: [{ price: 8000, qty: 100 }],
    currentPrice: 0, targetAvg: 0,
  };
  var AVGDOWN_MAX_BUYS = 5;

  function avgDownCalc(params) {
    var p = params || {};
    var market = AVGDOWN_PRESETS[p.market] ? p.market : "kospi";
    var preset = AVGDOWN_PRESETS[market];
    var currency = preset.currency;
    var feePct = clamp(num(p.feePct, preset.feePct), 0, 10);
    var taxPct = clamp(num(p.taxPct, preset.taxPct), 0, 10);
    var includeFee = p.includeFee !== false;
    var avgPrice = clamp(num(p.avgPrice, 0), 0, 1e9);
    var qty = clamp(num(p.qty, 0), 0, 1e12);
    var f = feePct / 100;
    var t = taxPct / 100;

    var existingAmount = avgPrice * qty;
    var srcBuys = Array.isArray(p.buys) ? p.buys.slice(0, AVGDOWN_MAX_BUYS) : [];
    var buys = [];
    var addQty = 0;
    var addAmount = 0;
    var cumQty = qty;
    var cumAmount = existingAmount;

    for (var i = 0; i < srcBuys.length; i++) {
      var b = srcBuys[i] || {};
      var bp = clamp(num(b.price, 0), 0, 1e9);
      var bq = clamp(num(b.qty, 0), 0, 1e12);
      if (bp <= 0 || bq <= 0) continue;
      var amt = bp * bq;
      addQty += bq;
      addAmount += amt;
      cumQty += bq;
      cumAmount += amt;
      buys.push({
        step: buys.length + 1, price: bp, qty: bq, amount: amt, fee: amt * f,
        cumQty: cumQty, cumAmount: cumAmount, cumAvg: cumQty > 0 ? cumAmount / cumQty : 0,
        pnlPct: null,
      });
    }

    var totalQty = qty + addQty;
    var totalAmount = existingAmount + addAmount;
    var addFee = addAmount * f;
    var totalBuyFee = totalAmount * f;
    var totalCost = totalAmount + totalBuyFee;
    var newAvg = totalQty > 0 ? totalAmount / totalQty : 0;
    var avgChangePct = newAvg > 0 && avgPrice > 0 ? (newAvg / avgPrice - 1) * 100 : 0;

    var netFactor = 1 - f - t;
    var breakevenPrice;
    if (!includeFee) breakevenPrice = newAvg;
    else breakevenPrice = totalQty > 0 && netFactor > 0 ? totalCost / (totalQty * netFactor) : 0;
    var breakevenUpliftPct = newAvg > 0 ? (breakevenPrice / newAvg - 1) * 100 : 0;

    var rawCur = clamp(num(p.currentPrice, 0), 0, 1e9);
    var lastBuyPrice = buys.length ? buys[buys.length - 1].price : 0;
    var currentPrice;
    var currentPriceSource;
    if (rawCur > 0) { currentPrice = rawCur; currentPriceSource = "input"; }
    else if (lastBuyPrice > 0) { currentPrice = lastBuyPrice; currentPriceSource = "lastBuy"; }
    else if (avgPrice > 0) { currentPrice = avgPrice; currentPriceSource = "avgPrice"; }
    else { currentPrice = 0; currentPriceSource = "none"; }

    var evalAmount = currentPrice * totalQty;
    var pnlAmount = evalAmount - totalAmount;
    var returnPct = newAvg > 0 && currentPrice > 0 ? (currentPrice / newAvg - 1) * 100 : 0;
    var costBasis = includeFee ? totalCost : totalAmount;
    var netProceed = includeFee ? evalAmount * netFactor : evalAmount;
    var netPnlAmount = netProceed - costBasis;
    var netReturnPct = costBasis > 0 ? (netPnlAmount / costBasis) * 100 : 0;

    var recoverToAvgPct = currentPrice > 0 && newAvg > 0 ? (newAvg / currentPrice - 1) * 100 : 0;
    var recoverToBreakevenPct = currentPrice > 0 && breakevenPrice > 0 ? (breakevenPrice / currentPrice - 1) * 100 : 0;
    var dropPct = currentPrice > 0 && newAvg > 0 && currentPrice < newAvg ? (1 - currentPrice / newAvg) * 100 : 0;
    var asymmetryRatio = dropPct > 0 && recoverToAvgPct > 0 ? recoverToAvgPct / dropPct : null;

    var rows = [{
      step: 0, label: "기존 보유", price: avgPrice, qty: qty, amount: existingAmount,
      cumQty: qty, cumAmount: existingAmount, cumAvg: qty > 0 ? avgPrice : 0,
      pnlPct: qty > 0 && avgPrice > 0 && currentPrice > 0 ? (currentPrice / avgPrice - 1) * 100 : null,
    }];
    for (var k = 0; k < buys.length; k++) {
      var bb = buys[k];
      bb.pnlPct = currentPrice > 0 && bb.cumAvg > 0 ? (currentPrice / bb.cumAvg - 1) * 100 : null;
      rows.push({
        step: bb.step, label: bb.step + "차", price: bb.price, qty: bb.qty, amount: bb.amount,
        cumQty: bb.cumQty, cumAmount: bb.cumAmount, cumAvg: bb.cumAvg, pnlPct: bb.pnlPct,
      });
    }

    var minPrice = Infinity;
    var maxPrice = -Infinity;
    var pts = [];
    if (avgPrice > 0) pts.push(avgPrice);
    for (var bi = 0; bi < buys.length; bi++) pts.push(buys[bi].price);
    if (newAvg > 0) pts.push(newAvg);
    if (breakevenPrice > 0) pts.push(breakevenPrice);
    if (currentPrice > 0) pts.push(currentPrice);
    for (var pi = 0; pi < pts.length; pi++) {
      if (pts[pi] < minPrice) minPrice = pts[pi];
      if (pts[pi] > maxPrice) maxPrice = pts[pi];
    }
    if (!pts.length) { minPrice = 0; maxPrice = 0; }

    // 목표 평단가 역산 (기존 보유 기준 · 현재가로 추가 매수 가정)
    var targetAvg = clamp(num(p.targetAvg, 0), 0, 1e9);
    var target = { targetAvg: targetAvg, status: "none", needQty: 0, needAmount: 0, needFee: 0, message: "" };
    if (targetAvg > 0) {
      if (qty <= 0 || avgPrice <= 0) {
        target.status = "no_holding";
        target.message = "기존 보유 수량과 평균 단가를 입력해야 목표 평단을 역산할 수 있습니다.";
      } else if (targetAvg >= avgPrice) {
        target.status = "already";
        target.message = "이미 기존 평균단가(" + formatPrice(avgPrice, currency) + ")가 목표(" + formatPrice(targetAvg, currency) + ") 이하입니다. 추가 매수가 필요 없습니다.";
      } else if (currentPrice <= 0) {
        target.status = "no_price";
        target.message = "현재가(또는 추가 매수 단가)를 입력해야 목표 평단을 역산할 수 있습니다.";
      } else if (targetAvg <= currentPrice) {
        target.status = "unreachable";
        target.message = "현재가(" + formatPrice(currentPrice, currency) + ") 이하로는 도달 불가 — 매수 단가가 목표 평단 이하이면 평단을 목표까지 내릴 수 없습니다.";
      } else {
        var needQty = qty * (avgPrice - targetAvg) / (targetAvg - currentPrice);
        if (!isFinite(needQty) || needQty > 1e12) {
          target.status = "too_large";
          target.message = "목표 평단이 현재가에 너무 가까워 필요 수량이 비현실적으로 커집니다. 목표를 조금 더 낮춰 보세요.";
        } else {
          target.status = "ok";
          target.needQty = needQty;
          target.needAmount = needQty * currentPrice;
          target.needFee = target.needAmount * f;
          target.message = "목표 " + formatPrice(targetAvg, currency) + "까지 현재가 " + formatPrice(currentPrice, currency) + " 기준 " + formatQty(needQty) + "주 추가 매수 (수수료 제외 순수 평단 기준)";
        }
      }
    }

    return {
      market: market,
      marketLabel: preset.label,
      marketNote: preset.taxNote,
      currency: currency,
      feePct: feePct,
      taxPct: taxPct,
      includeFee: includeFee,
      avgPrice: avgPrice,
      qty: qty,
      existingAmount: existingAmount,
      buys: buys,
      addQty: addQty,
      addAmount: addAmount,
      addFee: addFee,
      totalQty: totalQty,
      totalAmount: totalAmount,
      totalBuyFee: totalBuyFee,
      totalCost: totalCost,
      newAvg: newAvg,
      avgChangePct: avgChangePct,
      breakevenPrice: breakevenPrice,
      breakevenUpliftPct: breakevenUpliftPct,
      currentPrice: currentPrice,
      currentPriceSource: currentPriceSource,
      evalAmount: evalAmount,
      pnlAmount: pnlAmount,
      returnPct: returnPct,
      costBasis: costBasis,
      netProceed: netProceed,
      netPnlAmount: netPnlAmount,
      netReturnPct: netReturnPct,
      recoverToAvgPct: recoverToAvgPct,
      recoverToBreakevenPct: recoverToBreakevenPct,
      dropPct: dropPct,
      asymmetryRatio: asymmetryRatio,
      target: target,
      rows: rows,
      minPrice: minPrice,
      maxPrice: maxPrice,
    };
  }

  function avgDownToMarkdown(res) {
    if (!res || !res.rows) return "";
    var r = res;
    var cur = r.currency;
    var money = function (v) { return cur === "USD" ? formatUSD(v) : formatKRW(v); };
    var price = function (v) { return formatPrice(v, cur); };
    var srcLabel = r.currentPriceSource === "input" ? "입력한 현재가"
      : r.currentPriceSource === "lastBuy" ? "마지막 추가 매수 단가"
      : r.currentPriceSource === "avgPrice" ? "기존 평균단가(현재가 미입력)" : "없음";
    var L = [];
    L.push("# 물타기·평단가 계산 결과");
    L.push("");
    L.push("> 계산 결과는 입력한 가정치 기준 참고치이며 투자 권유나 수익 보장이 아닙니다. 세법·수수료는 변동될 수 있으니 실제 거래·신고 전 증권사·국세청 안내를 확인하세요.");
    L.push("");
    L.push("## 입력 가정");
    L.push("- 시장 프리셋: " + r.marketLabel + " (" + cur + ")");
    L.push("- 매매 수수료율(편도): " + formatPct(r.feePct, 4) + " · 매도 세율: " + formatPct(r.taxPct, 4) + " · 수수료·세금 반영: " + (r.includeFee ? "예" : "아니오"));
    L.push("- 기존 보유: 평균 단가 " + price(r.avgPrice) + " × " + formatQty(r.qty) + "주 = " + money(r.existingAmount));
    if (r.buys.length) {
      for (var i = 0; i < r.buys.length; i++) {
        var b = r.buys[i];
        L.push("- 추가 " + b.step + "차: " + price(b.price) + " × " + formatQty(b.qty) + "주 = " + money(b.amount));
      }
    } else {
      L.push("- 추가 매수: 없음");
    }
    L.push("- 현재가: " + (r.currentPrice > 0 ? price(r.currentPrice) + " (" + srcLabel + ")" : "미입력"));
    L.push("");
    L.push("## 요약");
    L.push("| 항목 | 값 | 비고 |");
    L.push("|---|---:|---|");
    L.push("| 새 평균단가 (수수료 제외) | " + price(r.newAvg) + " | 기존 " + price(r.avgPrice) + " 대비 " + (r.avgChangePct >= 0 ? "+" : "") + r.avgChangePct.toFixed(2) + "% · 총 " + formatQty(r.totalQty) + "주 |");
    L.push("| 실질 본전가 | " + price(r.breakevenPrice) + " | " + (r.includeFee ? "수수료·매도세 반영 · 순수 평단 대비 " + (r.breakevenUpliftPct >= 0 ? "+" : "") + r.breakevenUpliftPct.toFixed(2) + "%" : "수수료·세금 미반영 (순수 평단과 동일)") + " |");
    L.push("| 총 매수 원금 | " + money(r.totalAmount) + " | 기존 " + money(r.existingAmount) + " + 추가 " + money(r.addAmount) + (r.includeFee ? " · 매수 수수료 " + money(r.totalBuyFee) + " 별도" : "") + " |");
    L.push("| 현재가 기준 손익률 | " + (r.returnPct >= 0 ? "+" : "") + r.returnPct.toFixed(2) + "% | 현재가 " + (r.currentPrice > 0 ? price(r.currentPrice) : "—") + " · 평가손익 " + money(r.pnlAmount) + " · 평가금 " + money(r.evalAmount) + " |");
    L.push("| 본전 회복 필요 상승률 | " + (r.recoverToBreakevenPct >= 0 ? "+" : "") + r.recoverToBreakevenPct.toFixed(2) + "% | 현재가 → 실질 본전가 · 순수 평단까지 " + (r.recoverToAvgPct >= 0 ? "+" : "") + r.recoverToAvgPct.toFixed(2) + "% · 하락폭 " + r.dropPct.toFixed(2) + "% |");
    L.push("| 수수료·세금 반영 실현 가정 손익 | " + money(r.netPnlAmount) + " | " + (r.netReturnPct >= 0 ? "+" : "") + r.netReturnPct.toFixed(2) + "% · 총 투입 원금 " + money(r.costBasis) + " 기준 |");
    L.push("");
    L.push("## 차수별 누적");
    L.push("| 차수 | 단가 | 수량 | 매수금 | 누적 수량 | 누적 평단 | 현재 평가손익% |");
    L.push("|---|---:|---:|---:|---:|---:|---:|");
    for (var k = 0; k < r.rows.length; k++) {
      var row = r.rows[k];
      L.push("| " + row.label + " | " + price(row.price) + " | " + formatQty(row.qty) + " | " + money(row.amount) + " | " + formatQty(row.cumQty) + " | " + price(row.cumAvg) + " | " + (row.pnlPct === null ? "—" : (row.pnlPct >= 0 ? "+" : "") + row.pnlPct.toFixed(2) + "%") + " |");
    }
    L.push("");
    L.push("## 목표 평단가 역산");
    if (r.target.status === "none") {
      L.push("- 목표 평단가 미입력");
    } else {
      L.push("- " + r.target.message);
      if (r.target.status === "ok") {
        L.push("- 필요 수량: " + formatQty(r.target.needQty) + "주 · 필요 금액: " + money(r.target.needAmount) + " · 매수 수수료(가정): " + money(r.target.needFee));
      }
    }
    L.push("");
    L.push("※ 단순 수학 계산이며 투자·세무 자문이 아닙니다.");
    return L.join("\n");
  }

  /* ---------- 9. 배당·월배당 계산기 (입력 가정치 기반 순수 수학) ----------
   * · 원천징수(2026년 기준): 국내 상장주식·국내 ETF 분배금 15.4% / 미국 15.0% / 중국 14.4% / 직접 입력
   * · 경계선: 연 금융소득 1,000만 원 초과 → 건강보험 피부양자 자격 탈락 주의(참고)
   *           연 금융소득 2,000만 원 초과 → 금융소득종합과세(5월 확정신고)
   * · 월별 배당 달력: 지급 주기(월·분기·반기·연 1회 4월)에 따라 세후 연 배당금을 해당 월에 배분
   */
  var DIVIDEND_KINDS = {
    kr: { id: "kr", label: "국내 15.4%", ratePct: 15.4 },
    us: { id: "us", label: "미국 15.0%", ratePct: 15.0 },
    cn: { id: "cn", label: "중국 14.4%", ratePct: 14.4 },
    custom: { id: "custom", label: "직접 입력", ratePct: null },
  };
  var DIVIDEND_FREQS = {
    monthly: { id: "monthly", label: "월 배당", months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] },
    quarterly: { id: "quarterly", label: "분기(3·6·9·12)", months: [3, 6, 9, 12] },
    semiannual: { id: "semiannual", label: "반기(6·12)", months: [6, 12] },
    annual: { id: "annual", label: "연 1회(4월)", months: [4] },
  };
  var DIVIDEND_THRESHOLD1 = 10000000;
  var DIVIDEND_THRESHOLD2 = 20000000;
  var DIVIDEND_MAX_HOLDINGS = 8;
  var DIVIDEND_DEFAULTS = {
    fxRate: 1450, extraIncome: 0, targetMonthly: 1000000,
    holdings: [
      { name: "배당 포트폴리오 A", kind: "kr", principal: 30000000, yieldPct: 4.0, freq: "quarterly", customRatePct: 15.4 },
      { name: "ETF B", kind: "us", principal: 20000000, yieldPct: 6.0, freq: "monthly", customRatePct: 15.4 },
    ],
  };

  function dividendCalc(params) {
    var p = params || {};
    var fxRate = clamp(num(p.fxRate, DIVIDEND_DEFAULTS.fxRate), 1, 100000);
    var extraIncome = clamp(num(p.extraIncome, 0), 0, 1e15);
    var targetMonthly = clamp(num(p.targetMonthly, 0), 0, 1e12);
    var src = Array.isArray(p.holdings) ? p.holdings.slice(0, DIVIDEND_MAX_HOLDINGS) : [];

    var months = [];
    for (var m = 1; m <= 12; m++) months.push({ month: m, gross: 0, tax: 0, net: 0 });

    var holdings = [];
    var totalPrincipal = 0, totalGross = 0, totalTax = 0, totalNet = 0;

    for (var i = 0; i < src.length; i++) {
      var hh = src[i] || {};
      var kind = DIVIDEND_KINDS[hh.kind] ? hh.kind : "kr";
      var kdef = DIVIDEND_KINDS[kind];
      var taxRatePct = kind === "custom" ? clamp(num(hh.customRatePct, 15.4), 0, 100) : kdef.ratePct;
      var principal = clamp(num(hh.principal, 0), 0, 1e15);
      var yieldPct = clamp(num(hh.yieldPct, 0), 0, 50);
      var freq = DIVIDEND_FREQS[hh.freq] ? hh.freq : "quarterly";
      var fdef = DIVIDEND_FREQS[freq];
      var name = typeof hh.name === "string" && hh.name.trim() ? hh.name.trim().slice(0, 40) : ("종목 " + (i + 1));

      var grossAnnual = principal * yieldPct / 100;
      var taxAnnual = grossAnnual * taxRatePct / 100;
      var netAnnual = grossAnnual - taxAnnual;
      var netMonthlyAvg = netAnnual / 12;
      var payCount = fdef.months.length;
      var perGross = grossAnnual / payCount;
      var perTax = taxAnnual / payCount;
      var perNet = netAnnual / payCount;
      for (var j = 0; j < payCount; j++) {
        var mm = months[fdef.months[j] - 1];
        mm.gross += perGross;
        mm.tax += perTax;
        mm.net += perNet;
      }
      holdings.push({
        index: i, name: name, kind: kind, kindLabel: kdef.label,
        kindText: kind === "custom" ? "직접 " + taxRatePct.toFixed(1) + "%" : kdef.label,
        taxRatePct: taxRatePct, principal: principal, yieldPct: yieldPct,
        freq: freq, freqLabel: fdef.label, payMonths: fdef.months.slice(),
        grossAnnual: grossAnnual, taxAnnual: taxAnnual, netAnnual: netAnnual,
        netMonthlyAvg: netMonthlyAvg,
        effectiveTaxPct: grossAnnual > 0 ? (taxAnnual / grossAnnual) * 100 : 0,
      });
      totalPrincipal += principal;
      totalGross += grossAnnual;
      totalTax += taxAnnual;
      totalNet += netAnnual;
    }

    var totalNetMonthly = totalNet / 12;
    var grossYieldPct = totalPrincipal > 0 ? (totalGross / totalPrincipal) * 100 : 0;
    var netYieldPct = totalPrincipal > 0 ? (totalNet / totalPrincipal) * 100 : 0;
    var effectiveTaxRatePct = totalGross > 0 ? (totalTax / totalGross) * 100 : 0;

    var maxMonthNet = 0;
    for (var q = 0; q < 12; q++) if (months[q].net > maxMonthNet) maxMonthNet = months[q].net;

    var financialIncome = totalGross + extraIncome;
    var status = financialIncome > DIVIDEND_THRESHOLD2 ? "over" : financialIncome > DIVIDEND_THRESHOLD1 ? "careful" : "safe";
    var statusLabel = status === "over" ? "종합과세 대상" : status === "careful" ? "피부양자 주의" : "안전";
    var headroom1 = Math.max(0, DIVIDEND_THRESHOLD1 - financialIncome);
    var headroom2 = Math.max(0, DIVIDEND_THRESHOLD2 - financialIncome);
    var over1 = Math.max(0, financialIncome - DIVIDEND_THRESHOLD1);
    var over2 = Math.max(0, financialIncome - DIVIDEND_THRESHOLD2);
    var gaugePct = clamp((financialIncome / DIVIDEND_THRESHOLD2) * 100, 0, 100);

    var target = {
      targetMonthly: targetMonthly, status: "none", netYieldPct: netYieldPct,
      requiredPrincipal: 0, additionalPrincipal: 0, alreadyReached: false,
      requiredGrossAnnual: 0, requiredFinancialIncome: 0,
      requiredStatus: "safe", message: "",
    };
    if (targetMonthly > 0) {
      if (netYieldPct > 0) {
        var requiredPrincipal = (targetMonthly * 12) / (netYieldPct / 100);
        var requiredGrossAnnual = grossYieldPct > 0 ? (requiredPrincipal * grossYieldPct) / 100 : 0;
        var requiredFinancialIncome = requiredGrossAnnual + extraIncome;
        target.status = "ok";
        target.requiredPrincipal = requiredPrincipal;
        target.additionalPrincipal = Math.max(0, requiredPrincipal - totalPrincipal);
        target.alreadyReached = totalNetMonthly >= targetMonthly;
        target.requiredGrossAnnual = requiredGrossAnnual;
        target.requiredFinancialIncome = requiredFinancialIncome;
        target.requiredStatus = requiredFinancialIncome > DIVIDEND_THRESHOLD2 ? "over" : requiredFinancialIncome > DIVIDEND_THRESHOLD1 ? "careful" : "safe";
      } else {
        target.status = "no_yield";
        target.message = "예상 연 배당률(가정치)이 0%면 필요한 투자금을 역산할 수 없습니다.";
      }
    }

    return {
      fxRate: fxRate,
      extraIncome: extraIncome,
      targetMonthly: targetMonthly,
      holdings: holdings,
      months: months,
      maxMonthNet: maxMonthNet,
      totalPrincipal: totalPrincipal,
      totalGross: totalGross,
      totalTax: totalTax,
      totalNet: totalNet,
      totalNetMonthly: totalNetMonthly,
      grossYieldPct: grossYieldPct,
      netYieldPct: netYieldPct,
      effectiveTaxRatePct: effectiveTaxRatePct,
      financialIncome: financialIncome,
      threshold1: DIVIDEND_THRESHOLD1,
      threshold2: DIVIDEND_THRESHOLD2,
      status: status,
      statusLabel: statusLabel,
      headroom1: headroom1,
      headroom2: headroom2,
      over1: over1,
      over2: over2,
      gaugePct: gaugePct,
      target: target,
    };
  }

  function dividendToMarkdown(res) {
    if (!res || !res.holdings) return "";
    var r = res;
    var L = [];
    L.push("# 배당·월배당 시뮬레이션 결과");
    L.push("");
    L.push("> 계산 결과는 입력한 가정치 기준 참고치이며 투자 권유나 수익 보장이 아닙니다. 세법·수수료는 변동될 수 있으니 실제 거래·신고 전 증권사·국세청 안내를 확인하세요.");
    L.push("");
    L.push("## 요약");
    L.push("| 항목 | 금액 | 비고 |");
    L.push("|---|---:|---|");
    L.push("| 세전 연 배당 (가정) | " + formatKRW(r.totalGross) + " | 투자 원금 " + formatKRW(r.totalPrincipal) + " · 가중평균 배당률 " + r.grossYieldPct.toFixed(2) + "% |");
    L.push("| 세후 연 배당 | " + formatKRW(r.totalNet) + " | 원천징수 " + formatKRW(r.totalTax) + " 차감 후 · 평균 세후 배당률 " + r.netYieldPct.toFixed(2) + "% |");
    L.push("| 세후 월 평균 | " + formatKRW(r.totalNetMonthly) + " | 세후 연 배당 ÷ 12 |");
    L.push("| 예상 원천징수 세액 | " + formatKRW(r.totalTax) + " | 실효세율 " + r.effectiveTaxRatePct.toFixed(2) + "% (국내 15.4% · 미국 15.0% · 중국 14.4% · 직접 입력) |");
    L.push("");
    L.push("## 금융소득 경계선");
    L.push("- 총 금융소득(배당 세전 + 추가 이자): " + formatKRW(r.financialIncome) + " (배당 세전 " + formatKRW(r.totalGross) + " + 추가 이자 " + formatKRW(r.extraIncome) + ")");
    L.push("- 판정: " + r.statusLabel + " (연 1,000만 원 초과 시 건강보험 피부양자 자격 탈락 주의 · 연 2,000만 원 초과 시 금융소득종합과세)");
    L.push("- 1,000만 원까지 남은 금액: " + formatKRW(r.headroom1) + " · 2,000만 원까지 남은 금액: " + formatKRW(r.headroom2));
    if (r.over1 > 0) L.push("- 1,000만 원 초과 금액: " + formatKRW(r.over1));
    if (r.over2 > 0) L.push("- 2,000만 원 초과 금액: " + formatKRW(r.over2));
    L.push("");
    L.push("## 12개월 월별 세후 배당금 달력 (가정)");
    L.push("| 월 | 세전 | 원천징수 | 세후 |");
    L.push("|---|---:|---:|---:|");
    for (var i = 0; i < r.months.length; i++) {
      var mm = r.months[i];
      L.push("| " + mm.month + "월 | " + formatKRW(mm.gross) + " | " + formatKRW(mm.tax) + " | " + formatKRW(mm.net) + " |");
    }
    L.push("");
    L.push("## 종목별 상세");
    L.push("| 종목 | 구분 | 투자 원금 | 예상 배당률(가정) | 지급 주기 | 세전 연 배당 | 원천징수 | 세후 연 배당 | 세후 월평균 |");
    L.push("|---|---|---:|---:|---|---:|---:|---:|---:|");
    for (var h = 0; h < r.holdings.length; h++) {
      var x = r.holdings[h];
      L.push("| " + x.name.replace(/\|/g, "/") + " | " + x.kindText + " | " + formatKRW(x.principal) + " | " + x.yieldPct.toFixed(2) + "% | " + x.freqLabel + " | " + formatKRW(x.grossAnnual) + " | " + formatKRW(x.taxAnnual) + " | " + formatKRW(x.netAnnual) + " | " + formatKRW(x.netMonthlyAvg) + " |");
    }
    L.push("");
    L.push("## 목표 월 세후 배당금 역산");
    if (r.target.status === "none") {
      L.push("- 목표 월 세후 배당금 미입력");
    } else if (r.target.status === "no_yield") {
      L.push("- " + r.target.message);
    } else {
      L.push("- 목표 월 세후 배당금: " + formatKRW(r.target.targetMonthly) + " · 평균 세후 배당률(가정): " + r.target.netYieldPct.toFixed(2) + "%");
      L.push("- 필요 투자 원금: " + formatKRW(r.target.requiredPrincipal) + (r.target.alreadyReached ? " (현재 세후 월평균 " + formatKRW(r.totalNetMonthly) + " — 이미 목표 달성)" : " · 현재 대비 추가 " + formatKRW(r.target.additionalPrincipal)));
      L.push("- 이때 세전 연 배당(가정): " + formatKRW(r.target.requiredGrossAnnual) + " · 총 금융소득(추가 이자 포함): " + formatKRW(r.target.requiredFinancialIncome));
    }
    L.push("");
    L.push("- 환율 참고: " + formatKRW(r.fxRate) + "/USD (원화 환산 도우미 전용)");
    L.push("※ 단순 가정치 기반 시뮬레이션이며 투자·세무 자문이 아닙니다.");
    return L.join("\n");
  }

  /* ---------- 숫자 서식 ---------- */
  function thousands(intStr) {
    return String(intStr).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }

  function formatKRW(v) {
    var n = num(v, 0);
    if (Math.abs(n) < 0.05) return "0원";
    if (Math.abs(n) < 100) return n.toFixed(1) + "원";
    var rounded = Math.round(n);
    var sign = rounded < 0 ? "-" : "";
    return sign + thousands(Math.abs(rounded)) + "원";
  }

  function formatUSD(v) {
    var n = num(v, 0);
    var abs = Math.abs(n);
    var rounded = Math.round(abs * 100) / 100;
    var parts = rounded.toFixed(2).split(".");
    var neg = n < 0 && rounded !== 0;
    return (neg ? "-$" : "$") + thousands(parts[0]) + "." + parts[1];
  }

  function formatQty(v) {
    var n = Math.round(num(v, 0) * 100) / 100;
    var neg = n < 0;
    var parts = Math.abs(n).toFixed(2).split(".");
    var frac = parts[1].replace(/0+$/, "");
    return (neg ? "-" : "") + thousands(parts[0]) + (frac ? "." + frac : "");
  }

  function formatPrice(v, currency) {
    var n = num(v, 0);
    if (currency === "USD") return formatUSD(n);
    var neg = n < 0 && Math.round(Math.abs(n)) !== 0;
    return (neg ? "-" : "") + thousands(String(Math.round(Math.abs(n)))) + "원";
  }

  function formatPct(v, digits) {
    var n = num(v, 0);
    var d = digits === undefined ? 4 : digits;
    return n.toFixed(d).replace(/\.?0+$/, function (m) { return m.indexOf(".") === 0 ? "" : m; }) + "%";
  }

  return {
    DEFAULTS: DEFAULTS,
    domesticSideCost: domesticSideCost,
    usFxCost: usFxCost,
    usSideFee: usSideFee,
    evaluateBroker: evaluateBroker,
    evaluateAll: evaluateAll,
    subscriptionBreakeven: subscriptionBreakeven,
    sideBySideCompare: sideBySideCompare,
    signedCompareWon: signedCompareWon,
    formatManwonWon: formatManwonWon,
    formatVolumeShort: formatVolumeShort,
    withJosa: withJosa,
    capitalGainsTax: capitalGainsTax,
    sanitizeEntry: sanitizeEntry,
    checklistStats: checklistStats,
    emotionLabel: emotionLabel,
    checklistToMarkdown: checklistToMarkdown,
    PAYMENT_CHANNELS: PAYMENT_CHANNELS,
    paymentChannel: paymentChannel,
    paymentFee: paymentFee,
    netReceipt: netReceipt,
    breakEvenVolume: breakEvenVolume,
    paymentComparison: paymentComparison,
    COMPOUND_DEFAULTS: COMPOUND_DEFAULTS,
    compoundGrowth: compoundGrowth,
    compoundToMarkdown: compoundToMarkdown,
    AVGDOWN_PRESETS: AVGDOWN_PRESETS,
    AVGDOWN_DEFAULTS: AVGDOWN_DEFAULTS,
    AVGDOWN_MAX_BUYS: AVGDOWN_MAX_BUYS,
    avgDownCalc: avgDownCalc,
    avgDownToMarkdown: avgDownToMarkdown,
    DIVIDEND_KINDS: DIVIDEND_KINDS,
    DIVIDEND_FREQS: DIVIDEND_FREQS,
    DIVIDEND_THRESHOLD1: DIVIDEND_THRESHOLD1,
    DIVIDEND_THRESHOLD2: DIVIDEND_THRESHOLD2,
    DIVIDEND_MAX_HOLDINGS: DIVIDEND_MAX_HOLDINGS,
    DIVIDEND_DEFAULTS: DIVIDEND_DEFAULTS,
    dividendCalc: dividendCalc,
    dividendToMarkdown: dividendToMarkdown,
    formatKRW: formatKRW,
    formatUSD: formatUSD,
    formatQty: formatQty,
    formatPrice: formatPrice,
    formatPct: formatPct,
  };
});
