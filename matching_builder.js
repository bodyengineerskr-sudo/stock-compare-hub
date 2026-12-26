/*!
 * matching_builder.js — 도구 제작·매칭 화면의 순수 로직(마크다운 생성·URL 검증·필터 게이트)
 * 순수 JS(네트워크·DOM 의존 없음). 브라우저에서는 window.MatchingBuilder,
 * Node/quickjs 테스트에서는 module.exports 로 노출됩니다.
 *
 * · 견적 요청서/제작자 입점 신청서 마크다운을 생성한다.
 * · 포트폴리오 URL 은 https:// 만 허용하고 단축링크·오픈채팅·텔레그램 초대 링크를 차단한다.
 * · 모든 자유 입력은 LeadingFilter(filter_leading.js)로 검사해 flagged 면 생성을 차단한다.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(root);
  } else {
    root.MatchingBuilder = factory(root);
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  var VERSION = "matching-builder-1.0";

  var SPEC_BUDGETS = ["5만 원 미만", "5~15만", "15~30만", "30만+"];
  var SPEC_DEADLINES = ["3일", "1주", "2주", "협의"];
  var SPEC_PLATFORMS = ["크몽", "Fiverr", "Gumroad", "협의 (개인 계좌 직접 송금 금지)"];
  var CREATOR_PLATFORMS = ["크몽", "Fiverr", "Whop", "Gumroad"];

  // 단축링크·오픈채팅·텔레그램·디스코드 등 초대/메신저 링크 호스트 (소문자)
  var BLOCKED_HOSTS = [
    "bit.ly", "litt.ly", "link.cr", "vo.la", "t.me", "telegram.me",
    "open.kakao.com", "kakao.com", "discord.gg", "band.us", "linktr.ee"
  ];
  var BLOCKED_HOST_SUBSTR = ["kakao", "telegram", "openchat", "discord.gg", "linktr.ee", "bit.ly", "litt.ly"];

  function getFilter() {
    if (root && root.LeadingFilter) return root.LeadingFilter;
    if (typeof LeadingFilter !== "undefined") return LeadingFilter; // eslint-disable-line no-undef
    return null;
  }

  function checkText(text) {
    var F = getFilter();
    if (!F) return { status: "pass", flags: [], tickers: [], version: "unavailable" };
    return F.check(String(text || ""));
  }

  function summarizeFlags(res) {
    if (!res || res.status !== "flagged") return "";
    var parts = [];
    for (var i = 0; i < res.flags.length; i++) {
      parts.push(res.flags[i].label + " (" + res.flags[i].matches.join(", ") + ")");
    }
    return parts.join(" / ");
  }

  function clean(s) {
    return String(s === null || s === undefined ? "" : s).replace(/\r\n/g, "\n").trim();
  }

  /**
   * 포트폴리오 URL 검증 — https:// 만 허용, 단축링크·오픈채팅·텔레그램 초대 링크 차단
   * @returns {{ok:boolean, code:string, reason:string, host?:string}}
   */
  function validatePortfolioUrl(raw) {
    var url = clean(raw);
    if (!url) return { ok: false, code: "empty", reason: "포트폴리오 URL을 입력하세요. (https:// 로 시작)" };

    var lower = url.toLowerCase();

    // 1) 단축링크·메신저 초대 링크는 스킴과 무관하게 먼저 차단
    for (var b = 0; b < BLOCKED_HOST_SUBSTR.length; b++) {
      if (lower.indexOf(BLOCKED_HOST_SUBSTR[b]) !== -1) {
        return {
          ok: false, code: "blocked",
          reason: "단축링크·오픈채팅·텔레그램 등 초대 링크는 사용할 수 없습니다. 일반 포트폴리오 페이지(https://...)를 입력하세요."
        };
      }
    }

    // 2) https 스킴만 허용
    if (!/^https:\/\//i.test(url)) {
      return { ok: false, code: "scheme", reason: "https:// 로 시작하는 URL만 허용합니다. (http·메신저 주소 불가)" };
    }
    if (/\s/.test(url)) {
      return { ok: false, code: "format", reason: "URL에 공백이 있습니다. 공백 없이 입력하세요." };
    }

    // 3) 호스트 추출 및 차단 목록 재확인
    var m = /^https:\/\/([^\/?#]+)/i.exec(url);
    if (!m) return { ok: false, code: "format", reason: "올바른 URL 형식이 아닙니다." };
    var host = m[1].toLowerCase().replace(/:\d+$/, "");
    if (host.indexOf("@") !== -1) {
      return { ok: false, code: "format", reason: "URL에 사용자 정보(@)가 포함된 형식은 허용하지 않습니다." };
    }
    for (var i = 0; i < BLOCKED_HOSTS.length; i++) {
      if (host === BLOCKED_HOSTS[i] || host.slice(-(BLOCKED_HOSTS[i].length + 1)) === "." + BLOCKED_HOSTS[i]) {
        return { ok: false, code: "blocked", reason: "단축링크·오픈채팅·텔레그램 등 초대 링크는 사용할 수 없습니다." };
      }
    }

    // 4) filter_leading.js 의 외부 초대 링크 규칙과 교차 확인
    var f = checkText(url);
    if (f.status === "flagged") {
      var hasLink = false;
      for (var k = 0; k < f.flags.length; k++) {
        if (f.flags[k].id === "channel_link" || f.flags[k].id === "channel_lure") hasLink = true;
      }
      if (hasLink) {
        return { ok: false, code: "blocked", reason: "외부 초대 링크(채널 유도)는 사용할 수 없습니다." };
      }
    }

    return { ok: true, code: "ok", reason: "https:// 포트폴리오 URL 확인됨 (" + host + ")", host: host };
  }

  function todayISO() {
    var d = new Date();
    var mm = String(d.getMonth() + 1).padStart(2, "0");
    var dd = String(d.getDate()).padStart(2, "0");
    return d.getFullYear() + "-" + mm + "-" + dd;
  }

  /**
   * 견적 요청서 검증
   * @param {{memo?:string, category?:string, budget?:string, deadline?:string, platform?:string}} f
   */
  function validateSpec(f) {
    f = f || {};
    var errors = [];
    var memo = clean(f.memo);
    if (!clean(f.category)) errors.push("필요 카테고리를 선택하세요.");
    if (!clean(f.budget)) errors.push("예산 범위를 선택하세요.");
    if (!clean(f.deadline)) errors.push("희망 납기를 선택하세요.");
    if (!clean(f.platform)) errors.push("선호 결제 플랫폼을 선택하세요.");
    if (memo.length < 2) errors.push("요구사항 메모를 2자 이상 입력하세요.");
    var filter = checkText(memo);
    if (filter.status === "flagged") {
      errors.push("리딩·종목추천·목표가·수익 보장 문구 또는 개인 연락처가 감지되어 생성이 차단되었습니다.");
    }
    return { ok: errors.length === 0, errors: errors, filter: filter };
  }

  /**
   * 제작자 입점 신청서 검증
   * @param {{nickname?:string, category?:string, platform?:string, portfolioUrl?:string, bio?:string, settleAck?:boolean}} f
   */
  function validateCreator(f) {
    f = f || {};
    var errors = [];
    var nickname = clean(f.nickname);
    var bio = clean(f.bio);
    var urlRes = validatePortfolioUrl(f.portfolioUrl);
    var filter = checkText(nickname + "\n" + bio);

    if (nickname.length < 2 || nickname.length > 24) errors.push("활동 닉네임은 2~24자로 입력하세요. (실명 금지)");
    if (!clean(f.category)) errors.push("전문 분야를 선택하세요.");
    if (!clean(f.platform)) errors.push("주력 외부 결제 플랫폼을 선택하세요.");
    if (!urlRes.ok) errors.push(urlRes.reason);
    if (bio.length < 5) errors.push("소개글을 5자 이상 입력하세요.");
    if (f.settleAck !== true) errors.push("외부 플랫폼 직접 정산 이해 체크박스를 확인하세요.");
    if (filter.status === "flagged") {
      errors.push("리딩·종목추천·목표가·수익 보장 문구 또는 개인 연락처가 감지되어 생성이 차단되었습니다.");
    }
    return { ok: errors.length === 0, errors: errors, filter: filter, url: urlRes };
  }

  /** 견적 요청서 마크다운 */
  function buildSpecMarkdown(f) {
    f = f || {};
    var memo = clean(f.memo);
    var lines = [
      "# 맞춤 도구 견적 요청서 (비리딩 도구)",
      "",
      "- 작성일: " + (clean(f.date) || todayISO()),
      "- 필요 카테고리: " + (clean(f.categoryLabel) || clean(f.category) || "-"),
      "- 예산 범위: " + (clean(f.budget) || "-"),
      "- 희망 납기: " + (clean(f.deadline) || "-"),
      "- 선호 결제 플랫폼: " + (clean(f.platform) || "-"),
      "",
      "## 요구사항 메모",
      memo ? memo : "(메모 없음)",
      "",
      "## 결제·안전 원칙",
      "- 결제·정산은 Fiverr·크몽·Gumroad·Whop 등 외부 정식 플랫폼에서만 진행합니다. (개인 계좌 직접 송금 금지)",
      "- 이 사이트는 결제·에스크로·대리 정산을 하지 않습니다.",
      "- 종목 추천·매매 시점·목표가·수익 보장 문구는 접수되지 않습니다. (비리딩 원칙)",
      "- 이 문서는 브라우저에서 생성된 초안이며 서버로 전송되지 않았습니다.",
      ""
    ];
    return lines.join("\n");
  }

  /** 제작자 입점 신청서 마크다운 */
  function buildCreatorApplicationMarkdown(f) {
    f = f || {};
    var lines = [
      "# 제작자 입점 신청서 (비리딩·비금융 도구)",
      "",
      "- 작성일: " + (clean(f.date) || todayISO()),
      "- 활동 닉네임: " + (clean(f.nickname) || "-"),
      "- 전문 분야: " + (clean(f.categoryLabel) || clean(f.category) || "-"),
      "- 주력 외부 결제 플랫폼: " + (clean(f.platform) || "-"),
      "- 포트폴리오 URL: " + (clean(f.portfolioUrl) || "-"),
      "- 외부 플랫폼 직접 정산 이해: " + (f.settleAck === true ? "예" : "아니오"),
      "",
      "## 소개글",
      clean(f.bio) || "(소개글 없음)",
      "",
      "## 확인 사항",
      "- [x] 본인 정산은 외부 플랫폼에서 직접 처리함을 이해했습니다.",
      "- [x] 비리딩·비금융 도구만 등록합니다. (종목 추천·목표가·수익 보장 문구 없음)",
      "- [x] 실명·전화번호·이메일·계좌번호를 포함하지 않았습니다.",
      "",
      "> Phase 2 정식 DB 연동(Supabase) 전까지는 로컬 생성/복사 방식으로 동작하며, 실제 입점 승인은 수동 검수 후 반영됩니다.",
      "> 이 신청서는 브라우저에서 생성된 초안이며 서버로 전송되지 않았습니다.",
      ""
    ];
    return lines.join("\n");
  }

  return {
    VERSION: VERSION,
    SPEC_BUDGETS: SPEC_BUDGETS,
    SPEC_DEADLINES: SPEC_DEADLINES,
    SPEC_PLATFORMS: SPEC_PLATFORMS,
    CREATOR_PLATFORMS: CREATOR_PLATFORMS,
    BLOCKED_HOSTS: BLOCKED_HOSTS,
    validatePortfolioUrl: validatePortfolioUrl,
    validateSpec: validateSpec,
    validateCreator: validateCreator,
    buildSpecMarkdown: buildSpecMarkdown,
    buildCreatorApplicationMarkdown: buildCreatorApplicationMarkdown,
    summarizeFlags: summarizeFlags
  };
});
