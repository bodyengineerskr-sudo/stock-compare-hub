/*!
 * filter_leading.js — 비리딩(非어드바이스) 금칙어·종목 티커·외부 채널 유도 자동 필터
 * 순수 JS(네트워크·DOM 의존 없음). 브라우저에서는 window.LeadingFilter,
 * Node/quickjs 테스트에서는 module.exports 로 노출됩니다.
 *
 * 목적: 매매 복기 기록·커뮤니티 글에 섞일 수 있는
 *   ① 매수/매도/목표가 추천·지시 ② 리딩방·오픈채팅·텔레그램 유도
 *   ③ 수익/원금 보장 표현 ④ 종목 티커 과다·가격 제시 ⑤ 홍보성 문구
 *   ⑥ 개인 연락처·초대 링크 를 탐지해 flagged 처리한다.
 * DB 스키마의 review_posts_leading_guard 트리거(2차 방어선)와 같은 규칙 계열입니다.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.LeadingFilter = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var VERSION = "leading-filter-1.0";

  var TICKER_WHITELIST = [
    "ETF", "ETN", "SEC", "USD", "KRW", "JPY", "EUR", "FAQ", "API", "AI", "UI", "UX",
    "SNS", "YMYL", "KPI", "MAU", "MRR", "ARR", "CAC", "LTV", "ROE", "ROA", "EPS", "PER", "PBR",
    "VAT", "PG", "SQL", "HTML", "CSS", "JS", "URL", "UTM", "OK", "TV", "ATR", "RSI", "MACD",
    "EMA", "SMA", "VWAP", "MDD", "RR", "MTS", "HTS", "WTS", "CEO", "CFO", "IPO", "MNA", "DX"
  ];

  var RULES = [
    {
      id: "advice_call",
      label: "매매 지시·추천 표현",
      patterns: [
        /(매수|매도|익절|손절|목표)\s*(가|가격|타점|시점|타이밍)?\s*(추천|공유|알려|드립|드려|찍어|찍|잡아|하세요|하라|하자|가세요|각|콜)/i,
        /(지금|오늘|내일|시초|장\s*시작)\s*(매수|매도|사세요|파세요|풀매수|풀매도|몰빵|진입하)/i,
        /(사세요|파세요|매수하세요|매도하세요|풀매수|풀매도|몰빵|추격\s*매수|손절\s*치세요|익절\s*하세요)/i,
        /(진입\s*타점|매매\s*타점|매수\s*타이밍|매도\s*타이밍)\s*(알려|공유|드림|공개|정리)/i,
        /(매수|매도)\s*(신호|사인)\s*(보내|공유|알림|줄게|드림)/i
      ]
    },
    {
      id: "price_target",
      label: "구체적 가격 목표 제시",
      patterns: [
        /(목표가|목표\s*주가|적정\s*주가|익절가|손절가|매수가|매도가)\s*[:：]?\s*[0-9][0-9,\.]*\s*(원|만원|달러|불|엔|%|퍼센트)?/i
      ]
    },
    {
      id: "channel_lure",
      label: "외부 채널(리딩방·메신저) 유도",
      patterns: [
        /(리딩\s*방|리딩룸|오픈\s*채팅|오카\s*방|카카오\s*톡|카톡\s*방|텔레그램|텔그|비밀\s*방|단톡\s*방|단체\s*방|디스코드\s*방|네이버\s*밴드|VIP\s*방|유료\s*방|체험\s*방|방\s*입장|입장\s*코드|초대\s*링크)/i
      ]
    },
    {
      id: "channel_link",
      label: "외부 초대 링크",
      patterns: [
        /(t\.me\/|telegram\.me\/|open\.kakao\.com|discord\.gg\/|band\.us\/|kakao\.com\/|linktr\.ee\/|link\.cr\/|litt\.ly\/|bit\.ly\/)/i
      ]
    },
    {
      id: "guarantee",
      label: "수익·원금 보장 또는 확정 표현",
      patterns: [
        /(수익|원금|손실|손해)\s*(보장|확정|100\s*%|백\s*프로)/i,
        /(절대|무조건|100\s*%)\s*(오릅|오른|상승|수익|번다|이긴다|손해\s*안|안전|성공)/i,
        /(확정\s*수익|보장\s*수익|원금\s*보전|손실\s*없는|노\s*리스크|세\s*번\s*이상\s*수익)/i
      ]
    },
    {
      id: "ticker_price",
      label: "종목 티커·가격 언급 패턴",
      patterns: [
        /\$[A-Z]{1,5}\s*[0-9]/,
        /(삼성전자|SK하이닉스|테슬라|엔비디아|애플|마이크로소프트|아마존|메타|비트코인|이더리움|나스닥|코스피|코스닥|S&P\s*500)\s*(목표|매수|매도|전망|급등|상승|하락|\d)/i
      ]
    },
    {
      id: "promo_hype",
      label: "홍보성·급등주 유도 문구",
      patterns: [
        /(급등주|대박\s*종목|떡상|급등\s*예상|유료\s*회원|구독\s*전용\s*신호|무료\s*리딩|수익률\s*인증\s*방|단타\s*신호\s*공유|리딩\s*서비스)/i
      ]
    },
    {
      id: "personal_contact",
      label: "개인 연락처·메일 주소",
      patterns: [
        /(010|011|016|017|018|019)[-\s.]?\d{3,4}[-\s.]?\d{4}/,
        /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/,
        /카톡\s*(id|아이디)?\s*[:：]?\s*[a-z0-9_.-]{3,}/i
      ]
    }
  ];

  function truncate(s, n) {
    s = String(s);
    return s.length > n ? s.slice(0, n) + "…" : s;
  }

  function unique(arr) {
    var out = [];
    for (var i = 0; i < arr.length; i++) if (out.indexOf(arr[i]) === -1) out.push(arr[i]);
    return out;
  }

  function countTickers(text) {
    var hits = [];
    var re = /\$?[A-Z]{2,5}\b/g;
    var m;
    while ((m = re.exec(text)) !== null) {
      var tok = m[0].replace("$", "");
      if (TICKER_WHITELIST.indexOf(tok) !== -1) continue;
      hits.push(tok);
    }
    return unique(hits);
  }

  function countKrCodes(text) {
    var hits = [];
    var re = /(^|[^0-9])(\d{6})(?=[^0-9]|$)/g;
    var m;
    while ((m = re.exec(text)) !== null) {
      // 날짜(202612 등) 앞 4자리가 19xx/20xx 인 경우는 제외
      if (/^(19|20)\d{4}$/.test(m[2])) continue;
      hits.push(m[2]);
    }
    return unique(hits);
  }

  /**
   * @param {string} text 검사할 문자열
   * @returns {{status:'pass'|'flagged', flags:Array<{id:string,label:string,matches:string[]}>, tickers:string[], version:string}}
   */
  function check(text) {
    var src = typeof text === "string" ? text : "";
    var normalized = src.replace(/\s+/g, " ").trim();
    var flags = [];
    if (normalized.length === 0) {
      return { status: "pass", flags: [], tickers: [], version: VERSION };
    }
    for (var i = 0; i < RULES.length; i++) {
      var rule = RULES[i];
      var matches = [];
      for (var j = 0; j < rule.patterns.length; j++) {
        var re = new RegExp(rule.patterns[j].source, rule.patterns[j].flags.indexOf("g") === -1 ? rule.patterns[j].flags + "g" : rule.patterns[j].flags);
        var m;
        while ((m = re.exec(src)) !== null) {
          if (m[0].length === 0) { re.lastIndex++; continue; }
          matches.push(truncate(m[0].replace(/\s+/g, " ").trim(), 40));
          if (!re.global) break;
        }
      }
      if (matches.length > 0) {
        flags.push({ id: rule.id, label: rule.label, matches: unique(matches).slice(0, 6) });
      }
    }

    // 티커 과다(3개 이상) 또는 한국 종목코드 2개 이상
    var tickers = countTickers(normalized);
    var krCodes = countKrCodes(normalized);
    if (tickers.length >= 3) {
      flags.push({ id: "ticker_overuse", label: "종목 티커 과다 언급", matches: tickers.slice(0, 8) });
    }
    if (krCodes.length >= 2) {
      flags.push({ id: "ticker_overuse", label: "종목코드 과다 언급", matches: krCodes.slice(0, 8) });
    }

    return {
      status: flags.length > 0 ? "flagged" : "pass",
      flags: flags,
      tickers: tickers,
      version: VERSION
    };
  }

  function isClean(text) {
    return check(text).status === "pass";
  }

  /** flagged 사유를 한 줄 요약으로 */
  function summarize(result) {
    if (!result || result.status !== "flagged") return "";
    var parts = [];
    for (var i = 0; i < result.flags.length; i++) {
      parts.push(result.flags[i].label + " (" + result.flags[i].matches.join(", ") + ")");
    }
    return parts.join(" / ");
  }

  /**
   * 저장 전 확인: flagged 면 저장 차단.
   * @returns {{allowed:boolean, result:object, message:string}}
   */
  function gate(text) {
    var result = check(text);
    if (result.status === "flagged") {
      return {
        allowed: false,
        result: result,
        message: "리딩·추천·외부 채널 유도 표현이 감지되어 저장이 차단되었습니다(flagged): " + summarize(result)
      };
    }
    return { allowed: true, result: result, message: "" };
  }

  return {
    VERSION: VERSION,
    RULES: RULES,
    TICKER_WHITELIST: TICKER_WHITELIST,
    check: check,
    isClean: isClean,
    summarize: summarize,
    gate: gate,
    _countTickers: countTickers,
    _countKrCodes: countKrCodes
  };
});
