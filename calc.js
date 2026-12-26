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

  /* ---------- 미국주식 양도소득세 간편 계산 ---------- */
  function capitalGainsTax(profitUsd, fxRate) {
    var usd = num(profitUsd, 0);
    var rate = clamp(num(fxRate, DEFAULTS.fxRate), 1, 100000);
    var profitKRW = usd * rate;
    var positive = Math.max(0, profitKRW);
    var deductionUsed = Math.min(positive, DEFAULTS.deductionKRW);
    var taxable = Math.max(0, profitKRW - DEFAULTS.deductionKRW);
    var national = taxable * pct(DEFAULTS.nationalRatePct);
    var local = taxable * pct(DEFAULTS.localRatePct);
    var tax = national + local;
    return {
      profitUsd: usd,
      fxRate: rate,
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
    return "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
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
    formatKRW: formatKRW,
    formatUSD: formatUSD,
    formatPct: formatPct,
  };
});
