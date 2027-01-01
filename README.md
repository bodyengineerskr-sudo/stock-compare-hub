# 주식메이트 (https://bodyengineerskr-sudo.github.io/stock-compare-hub/) — 정적 웹앱

**주식메이트 (`https://bodyengineerskr-sudo.github.io/stock-compare-hub/`)** — 국내·미국주식 증권사 7곳의 **실질 총비용 계산기**, **10초 스타일 증권사 진단(탭 2 최상단)**, **양도소득세 간편 계산기**, **3문항 자동화·도구 맞춤 매칭(탭 6 최상단)**, **복리·적립식 계산기(탭 7)**, **물타기·평단가 계산기(탭 8)**, **배당·월배당 계산기(탭 9)**, **1클릭 공유 카드 PNG(복리·물타기·배당)**, **결과 공유 링크(탭 1·3·7·8·9)**, **비리딩 매매 복기 체크리스트(+리딩 자동 필터)**, **2027년 1월 체크포인트**, **비리딩 도구 제작·매칭 디렉토리(탭 6) + 법적 고지·신뢰센터(`legal.html`)**, **SEO 가이드 7편(`guides/`)**, **PWA `manifest.json` + 앱 아이콘 3종**, **브랜드 `404.html`**을 담은 무료 정적 웹앱입니다.

## 현행 상태 (2027-01-01 · v1.4.2 데이터 갱신 · `?v=20270101`)

- **9개 탭**: 실질 비용 · 증권사 비교 · 양도세 250 · 매매 복기 · 2027 체크 · 도구·매칭 · 복리 계산 · 물타기 평단 · 배당·월배당 (3×3 큰 아이콘 타일 그리드, 모바일 3열×3행 / 데스크톱 9열 1줄)
- **10초 스타일 증권사 진단** (탭 2 상단): 3단계 원탭 → 월 실부담 TOP 3 · 증권사 공식 안내 링크만
- **3문항 자동화·도구 맞춤 매칭** (탭 6 상단): TOP 추천 + 복붙용 견적 요청서 자동 생성 · 견적/입점 신청서 빌더
- **1클릭 공유 카드 PNG**: 복리·물타기·배당 결과를 1080×1080 이미지로 저장 (브라우저 Canvas 전용, 서버 전송 없음)
- **결과 공유 링크**: 탭 1·3·7·8·9의 '결과 복사' 옆 '링크 복사' → 입력값·탭을 URL 파라미터로 복원(새 브라우저에서도 100% 동일 재현, 화이트리스트·범위 클램핑)
- **연말 양도세 마감 자동 전환 띠배너**: `2026-12-30 09:50 KST` 이전에는 "미국주식 양도세 마감 12/29(화) · 12/30 오전 9:50 전후"(→ 마감 가이드), 같은 시각 이후에는 "2027-01 해외주식 현금·경품 금지 · 10초 점검"(→ `#event` 2027 체크 탭)으로 자동 전환. 페이지를 열어 둔 채 시각을 넘겨도 타이머로 전환
- **가이드 7편** (`guides/`): 2026 미국주식 양도세 마지막 매도일(12/29) · 2027년 1월 해외주식 현금·경품 이벤트 금지 · 환전 95% 우대의 함정 · 해외주식 양도소득세 250만 원 공제 · 복리·72법칙·실질가치 · 물타기·평단가·실질 본전가 · 배당금·배당소득세·금융소득 경계선
- **PWA 설치 지원**: `manifest.json`(`name`/`short_name`/`lang: ko`/`start_url: "/stock-compare-hub/"`/`scope: "/stock-compare-hub/"`/`display: standalone`/`theme_color: #1b5cff`) + `assets/icon-192.png` · `assets/icon-512.png` · `assets/apple-touch-icon.png`. `index.html`·`legal.html`·`guides/*.html` 헤드에 `manifest` · `apple-touch-icon` · `theme-color #1b5cff` 연결. 순수 HTTP 환경에서는 Service Worker가 등록되지 않으므로 경량 `manifest.json`만 사용합니다
- **브랜드 `404.html`**: `meta robots noindex`, 인라인 경량 CSS(라이트/다크), 서브패스 절대 링크(`/stock-compare-hub/`, `/stock-compare-hub/#cost`, `/stock-compare-hub/#tax`, `/stock-compare-hub/guides/2026-us-stock-tax-deadline-dec29.html`)로 어느 깊이의 없는 주소에서도 깨지지 않음. 외부 CDN·제휴 링크 0건
- **Phase 9 (2026-12-27)**: ① **기본 밝은 테마 고정** + 헤더 `🌙/☀️` 토글(`:root[data-theme="dark"]` · localStorage `jm_theme`, 다크 폰에서도 기본 LIGHT) ② **무료 이메일 알림 구독** `#alert-signup` → Supabase `alert_subscribers` ③ **탭 6 견적 실접수** `#inquiry-submit-btn` + 푸터 **협업·광고 문의** 모달 → `tool_inquiries`(`filter_leading.js` flagged 차단, `Prefer: return=minimal`) ④ **GA4** `G-KHJTLCZCTM` 익명 통계 + 커스텀 이벤트 4종(`select_tab`·`share_click`·`alert_subscribe`·`inquiry_submit`) ⑤ **새 브랜드 로고** 헤더 마크(`assets/icon-192.png?v=20261228p13`) · `favicon-64.png` · 탭 6 자체 한국어 상품 1건(리틀리 `https://litt.ly/jusikmate`, ₩9,900)
- **Phase 10 (2026-12-27)**: ① **홈 유료 시트 쇼케이스** `#own-sheet-showcase`(가이드 매거진 바로 아래 · `#alert-signup` → `#guides-showcase` 순서 유지) — `assets/sheet_preview_thumb.jpg`(960×675 · 93.8KB) · 배지 `유료 상품 · 정보 제공용 · 광고 포함` · 제목 `올인원 투자 관리 시트 v1.0 (런칭 특가 9,900원)` · 정가 `19,000원` 취소선 `48%↓` · 버튼 `리틀리에서 자세히 보기 →`(`https://litt.ly/jusikmate`, `target="_blank" rel="noopener noreferrer sponsored"`) · 면책 1줄 ② **PWA 설치 칩** `#pwa-install-btn` `📲 앱처럼 설치`(푸터 상단) — `beforeinstallprompt` 네이티브 설치 팝업 · 미지원 시 1줄 토스트(`Safari 공유 버튼 → '홈 화면에 추가'`) · standalone 자동 숨김 ③ **가이드 7편 하단 `.guide-cta-box`** — 무료 계산기(`../`) + 유료 시트(9,900원 · sponsored) 투명 표기 ④ **GA4** `sheet_cta_click`(`home_showcase`·`tab6`) · `pwa_install_click`(`native`·`guide`)
- **Phase 11 (2026-12-27)**: 달고나랩(dream boat 첫 실사용자) 피드백 2건 반영 ① **구독료 손익분기 1줄 배지** `#calc-breakeven` — 구독료가 있는 증권사(NH 나무 월 2,900원, 우대 요율)와 구독료 0원 최저 비용 증권사를 비교해 `구독료 ÷ (구독 없는 1위 요율 − 구독 증권사 요율)`로 **월 거래액 손익분기(만 원 단위)**를 자동 계산·표시(예: 미국주식 우대·정규시간 `100만 원 × 월 1회` → “구독료(2,900원) 포함 시 키움증권이 더 유리 — 월 약 290만 원 이상 거래 시 NH투자증권 나무 구독이 유리해요”, `500만 원 × 월 4회` → “NH투자증권 나무가 키움증권보다 월 17,100원 유리”). 모든 숫자는 `data/brokers_2026_12.json` 정본에서 `calc.js`의 `subscriptionBreakeven()`이 계산 ② **양도세 매수·매도 환율 분리 + 환차익 분해** — `#in-taxfx-buy`(매수 환율·취득일 기준) / `#in-taxfx`(매도 환율·양도일 기준) 2칸 + `매수·매도 환율 동일하게 맞추기` 버튼(`#tax-fx-sync`), 선택 입력 `#in-taxbuy`(취득가액 USD)·`#in-taxcost`(필요경비 원). 원화 양도차익 = 매도 달러 × 매도 환율 − 매수 달러 × 매수 환율 − 필요경비, `#tax-fx-rows`에 **순수 주가 손익(달러 기준)** vs **환차익·환차손(환율 변동분)** 분해. 두 환율 기본값 1,450원·취득가액 0이면 기존 결과와 100% 동일(하위호환). 공유 링크 `fxBuy`·`fxSell`(기존 `fx`는 두 환율 동일 값으로 복원)
- **Phase 12 / v1.2 (2026-12-27)**: 드림보트 2번째 실사용자 `오늘의 생활노트(@livingchecknote)` 피드백 반영 ① **막대 아래 1줄 비교** — 미국주식 + 환전 포함 시 각 증권사 막대 아래에 `정규 60,412원 (4위) ↔ 시간 외·주말 240,412원 (7위) · 차이 +180,000원` 같은 1줄 보조 문구 자동 표시(토스증권 4위→7위, KB증권 5위→6위 등) ② **⚖️ 조건 나란히 비교 토글** `#calc-compare-bar` — `#calc-breakeven` 바로 아래 `[정규 vs 시간 외]` · `[우대 vs 기본]` · `[현재만]` 3버튼. `[정규 vs 시간 외]`는 증권사별 `정규시간 월 비용(순위)` / `시간 외·주말 월 비용(순위)` / `차이(+원, 순위 변동)`을 3열 카드로, `[우대 vs 기본]`은 `우대 적용 월 비용(순위)` / `기본 요율 월 비용(순위)` / `차이(+원)`를 나란히 비교. 기본 `현재만`은 Phase 11 화면 그대로이며 미국주식에서는 힌트 배지 `#calc-compare-hint`(“밤·주말 환전 시 최대 +18만 원 차이 — 나란히 비교 보기”)를 누르면 바로 `[정규 vs 시간 외]`가 열림. 국내주식은 환전 시간대 비교가 없어 `[정규 vs 시간 외]` 버튼 비활성, `[우대 vs 기본]`만 동작. 모든 수치는 `data/brokers_2026_12.json` 정본에서 `calc.js` `sideBySideCompare()`가 실시간 계산(동점은 공동 순위)
- **Phase 13 / v1.3 (2026-12-28)**: ① `#alert-email` 깨진 placeholder 수정(`이메일 주소 (예: 홍길동)` → `이메일 주소 (예: you@example.com)`) + 무료 알림 보조 링크 클릭 시 `#alert-signup` 스크롤·`#alert-email` 포커스 하이라이트 ② **결과 직후 단일 문맥 CTA 박스** `#cost-result-cta`(조건 비교 패널 바로 아래) · `#tax-result-cta`(양도세 요약 카드 바로 아래) — 주 버튼 `9,900원 시트 보기 →`(`https://litt.ly/jusikmate` · `target="_blank" rel="noopener noreferrer"`) 1개 + 보조 링크 1개(무료 알림 스크롤 / `신고 대행 없음 · 시트/도구 세팅 문의만` → 탭 6 요청서 빌더). 세무사법 안전 문구 `신고 대행 없음` 명시, `29,000원` 번들·TradingView 제휴 없음 ③ **GA4 퍼널 이벤트** — `sheet_cta_click`에 `cta_location`(`cost_result`·`tax_result`·`bottom_showcase`·`tab6`) 추가(기존 `location` 호환 유지) · `calc_complete`(`tab`: `cost`·`tax`·`compound`·`avgdown`·`dividend` · 650ms 디바운스) · `email_signup`(`status`: `success`·`local_fallback`) · `matching_submit`(`status`: `success`·`local_fallback`) — gtag 가드 유지 · 이메일·연락처·금액 등 개인정보 전송 0건 ④ `guides/2027-overseas-stock-event-ban.html` `meta description`·`og:description`·`twitter:description` 동기화(151자, 120~155자) ⑤ 캐시버스트 `?v=20261228p13` 통일
- **검색 인증 메타 3종 보존**: `index.html` 헤드의 `google-site-verification` 2개(`NJvqgGqVEdmzXsPDi8qZPuS81yNnIzWklNAK8xn8XjI`, `7wE_HIfJJZB0bnVVgxYLEq-_Mu4gRqWuCYyZ1mrx94k`)와 `msvalidate.01`(`1BE6752C584DC100C995223C94EE9EC6`)은 원문 그대로 유지합니다

유료 API·폰트 CDN·광고 픽셀 **0개**($0 — Supabase Free 리드 DB 2종 + Google Analytics 4 익명 통계). 순수 HTML/CSS/JS로 **GitHub Pages에 3분** 배포할 수 있습니다. 정적 자원(CSS/JS)은 `?v=` 캐시 버스팅 쿼리를 붙여 GitHub Pages `max-age=600` 캐시로 구버전이 섞이는 문제를 막습니다(수정 시 `index.html`·`legal.html`·`guides/*.html`의 `?v=` 값을 함께 갱신).

## 4대 원칙 (코드·DB 제약·테스트로 강제)

1. **금융소비자보호법 제22조** — 특정 증권사 계좌개설 **제휴·추천 링크 0건**. 비교표에는 각 증권사 **공식 수수료 안내 URL만** 연결하며, “객관적 정보 비교표 · 가입 권유 아님”을 전 화면에 고지합니다.
2. **전자금융거래법(법률 제21205호, 2026-12-17 시행)** — 개인·자체 계좌로 타인(제작자) 용역 대금을 **직접 수취·정산(에스크로/중개)하지 않습니다**. 자체 PG는 본인 상품 직판(`own_digital`) 전용이며, 도구 제작·매칭은 **크몽·Fiverr·Whop·Gumroad 등 정식 플랫폼 경유**만 안내합니다.
3. **유사투자자문·추천 0건** — 종목, 매수·매도 시점, 목표가, 수익률 안내 없음. 복기 도구는 **수익 금액 입력란이 없고**, `filter_leading.js`가 리딩성 문구를 실시간으로 차단(`flagged`)합니다.
4. **개인정보·기존 브랜드 분리** — 실명·이메일·전화번호·해외 FX 브로커명·개인 거래/손실/계좌 정보 **0건** (`tests/scan_forbidden.py`로 전수 검사).

---

## 폴더 구성

| 파일 | 설명 |
|---|---|
| `index.html` | 앱 셸(히어로 · 3×3 아이콘 메뉴 그리드[role=tablist] · 9탭 · 진단/매칭 카드 · 공유 카드 버튼 · 결과 공유 링크 버튼 · 자동 전환 띠배너 · 이메일 알림 카드 · 협업 문의 모달 · 가이드 매거진 7편 · 유료 시트 쇼케이스 · PWA 설치 칩/토스트 · SEO 메타·JSON-LD · 검색 인증 메타 3종 · PWA 헤드 태그 · GA4 · `?v=20261228p13`) |
| `legal.html` | 법적 고지·신뢰센터(면책·금소법 제22조·전금법 제21205호·비리딩 차단 기준·개인정보처리방침·비금융 제휴 고지) |
| `manifest.json` | PWA 웹 앱 매니페스트(`name`/`short_name`/`lang`/`start_url`/`scope`/`display`/`background_color`/`theme_color`/`icons` 192·512) |
| `404.html` | 브랜드 404 페이지(noindex · 인라인 CSS · 라이트/다크 · 주요 버튼 4종 · 서브패스 `/stock-compare-hub/` 절대 링크 · 외부 CDN 0) |
| (없음) | `CNAME` — 2026-12-27 GitHub Pages 커스텀 도메인 `jusikmate.kro.kr` 해제로 제거(원격 저장소에서도 삭제됨). 정식 주소는 `https://bodyengineerskr-sudo.github.io/stock-compare-hub/`(정식 HTTPS)이며, `jusikmate.kro.kr`은 내도메인.한국 웹 포워딩으로 이 주소에 연결합니다 |
| `guides/guide.css` · `guides/*.html` | **SEO 가이드 7편** — `2026-us-stock-tax-deadline-dec29.html`(연말 양도세 마지막 매도일 12/29·12/30 09:50), `2027-overseas-stock-event-ban.html`(2027년 1월 해외주식 현금·경품 이벤트 금지), `fx-95-percent-discount-trap.html`(환전 95% 우대의 함정), `us-stock-capital-gains-tax-250.html`(해외주식 양도소득세 250만 원 공제·손익통산), `compound-rule-72-real-value.html`(복리·72법칙·실질가치), `averaging-down-breakeven-math.html`(물타기·평단가·2026 거래세 0.20%), `dividend-tax-20m-health-insurance.html`(배당 원천징수·금융소득 1,000만·2,000만 경계선). `../styles.css` 공유 · JSON-LD Article+BreadcrumbList+FAQPage · canonical/OG · PWA 헤드 태그 |
| `phase3_launch/` · `phase7_launch/` | **배포 제외** — 카드뉴스 PNG·게시 문구·SEO 제출 체크리스트·카드 생성기 |
| `styles.css` | 반응형(390~1280px)·기본 밝은 테마 + `:root[data-theme="dark"]` 토글·`word-break: keep-all` + 히어로/타일 그리드/FAB/퀴즈·매칭/공유 바/띠배너 변형/가이드 매거진/알림 카드/문의 모달 |
| `app.js` | 탭 전환·해시(`#event`·`#2027` 호환)·패널 상단 스크롤·FAB·복사 피드백·계산기·비교표·10초 증권사 진단·3문항 맞춤 매칭·공유 카드 Canvas·결과 공유 링크(생성/파싱/복원)·띠배너 자동 스위치(`topNoticeVariant`)·복기(필터 연동·JSON 백업/복원)·도구 매칭(탭 6)·복리·적립식(탭 7)·물타기·평단가(탭 8)·배당·월배당(탭 9)·출처 렌더링 |
| `calc.js` | 순수 계산 로직(비용·양도세·복기 통계·결제 손익분기·복리/적립식·물타기/평단가·배당/월배당 시뮬레이션) — 테스트 대상 |
| `filter_leading.js` | 리딩·금칙어·티커·외부 채널 유도 자동 필터(8규칙) — 테스트 대상 |
| `matching_builder.js` | 견적 요청서·입점 신청서 마크다운 생성, 포트폴리오 URL 검증(https만·초대링크 차단) — 테스트 대상 |
| `config.js` | 공개 런타임 설정(Phase 9 `MODE: "live"` · Supabase URL + publishable 키만, 비밀값 0) |
| `supabase_client.js` | Supabase REST 어댑터(`submitAlertSubscriber`·`submitToolInquiry` · `Prefer: return=minimal` · 409/네트워크 graceful) + 익명 KPI 카운터·CSV |
| `data/brokers_2026_12.json` | **정본 데이터**(7곳 + 메리츠 참고, 출처·확인일·조건·unverified) |
| `data/brokers_2026_12.js` | 같은 내용의 `window.BROKERS_DATA` 래퍼(`file://` 로컬 열기용) |
| `data/marketplace_tools.json` | **탭 6 정본 데이터**(검증 상품 6 — 리틀리 한국어 시트 포함 · 입점 모집 슬롯 3 · 무료 내장 도구 1, 카테고리 5) |
| `data/marketplace_tools.js` | 같은 내용의 `window.MARKETPLACE_DATA` 래퍼(`file://` 로컬 열기용) |
| `tools/build_brokers_json.py` | 증권사 JSON·JS 재생성 스크립트(단일 원본) — **배포 제외** |
| `tools/build_marketplace_json.py` | 마켓플레이스 JSON·JS 재생성 스크립트(단일 원본) — **배포 제외** |
| `schema_supabase_phase2.sql` · `schema_supabase_leads.sql` | Supabase(PostgreSQL) **6+1 테이블**·RLS·트리거·RPC + Phase 9 리드 2테이블(`alert_subscribers`·`tool_inquiries`, anon INSERT만) — **배포 제외** |
| `SUPABASE_SETUP.md` · `PLAN_V2_HARDENED.md` | 내부 설계·설정 문서 — **배포 제외** |
| `kpi_tracker_mna.csv` · `launch_scripts_ko.md` | 내부 운영 템플릿·대본 — **배포 제외** |
| `sitemap.xml` · `robots.txt` · `.nojekyll` | SEO 설정 — 사이트맵 9 URL(홈·`legal.html`·가이드 7편) 전부 `https://bodyengineerskr-sudo.github.io/stock-compare-hub/...` · `robots.txt` `Sitemap` 동일 + `/stock-compare-hub/tests/`·`/stock-compare-hub/tools/` 차단 |
| `assets/favicon.svg` · `assets/og-card.png` · `assets/hero_jm_3d.png` | JM 파비콘 · OG 이미지(1200×630 · 3D 로고 `icon-512.png` + 정사각 630×630 크롭 안전영역 중앙 배치 · Phase 6.1 문구) · 히어로 3D 일러스트(투명 PNG) |
| `assets/icon-192.png` · `assets/icon-512.png` · `assets/apple-touch-icon.png` · `assets/favicon-64.png` | 새 브랜드 로고(3D 화이트&골드) 아이콘 4종(192·512·180·64) — **배포 대상**. 후보 파일 `brand_logo_v1_royal.png`·`brand_logo_v2_navy_gold.png`·`brand_logo_v3_3d_friendly.png`·`brand_logo_master.png` 는 **배포 제외** |
| `assets/sheet_preview_thumb.jpg` | Phase 10 홈 유료 시트 쇼케이스 썸네일(960×675 · 93.8KB JPG · `products/all_in_one_sheet_v1/preview_dashboard.png` 경량 최적화, 원본 무수정) — **배포 대상** |
| `tests/` | 계산·필터·마켓·SQL·렌더·금지어·배포 검증 스크립트 — **배포 제외** |

---

## GitHub Pages 배포 (서브패스 `/stock-compare-hub/` · 정식 HTTPS)

> 정식 주소는 **`https://bodyengineerskr-sudo.github.io/stock-compare-hub/`** 입니다(2026-12-27 전환). `jusikmate.kro.kr` 커스텀 도메인은 해제했고, 기존 도메인은 내도메인.한국 웹 포워딩으로 이 주소에 연결합니다. 모든 웹 자원은 상대 경로(`./`·`../`)와 서브패스 절대 경로(`/stock-compare-hub/...` — `404.html`·`manifest.json`·`robots.txt`)만 사용하므로 서브패스에서 깨지지 않습니다.

**A. GitHub 웹 UI로 업로드 (가장 빠름)**
1. GitHub 저장소(`stock-compare-hub`) → **Add file → Upload files** 로 이 폴더의 공개 파일(`index.html`, `legal.html`, `manifest.json`, `404.html`, `styles.css`, `app.js`, `calc.js`, `filter_leading.js`, `matching_builder.js`, `config.js`, `supabase_client.js`, `data/`, `assets/`, `guides/`, `sitemap.xml`, `robots.txt`, `.nojekyll`, `README.md`) 업로드 → Commit. **`CNAME` 파일은 올리지 않습니다**(올리면 커스텀 도메인이 다시 붙어 `github.io`가 301 리다이렉트됩니다).
2. **Settings → Pages → Build and deployment** → Source: `Deploy from a branch` · Branch `main` / `/(root)` → Save.
3. **Settings → Pages → Custom domain** 은 비워 둡니다(기본 `github.io` 도메인은 자동 HTTPS, `Enforce HTTPS` 체크).
4. 1~2분 뒤 `https://bodyengineerskr-sudo.github.io/stock-compare-hub/` 접속 확인. GitHub Pages는 루트의 `404.html`을 없는 주소 응답에 자동 사용합니다(서브패스 `/stock-compare-hub/` 기준 링크).

**B. 수동 배포 폴더에는 제외할 항목**
`tests/`, `tools/`, `phase3_launch/`, `phase7_launch/`, `PLAN_V2_HARDENED.md`, `SUPABASE_SETUP.md`, `schema_supabase_phase2.sql`, `kpi_tracker_mna.csv`, `launch_scripts_ko.md` (내부 문서·테스트·도구).

(선택) Google Search Console에 `https://bodyengineerskr-sudo.github.io/stock-compare-hub/sitemap.xml` 제출. `index.html`의 검색 인증 메타 3종(`google-site-verification` 2개 · `msvalidate.01` 1개)은 **원문 그대로 유지**합니다.

---

## 데이터 갱신 방법 (매월 첫째 주 · 변경 시)

1. `tools/build_brokers_json.py` 안의 `BROKERS`·`REFERENCE_BROKERS`·`SOURCES`·`UNVERIFIED_ALL`을 수정하고 `AS_OF`(확인일)를 갱신합니다.
2. 스크립트를 실행하면 `data/brokers_2026_12.json` 과 `data/brokers_2026_12.js` 가 함께 다시 생성됩니다.
   ```bash
   python3 tools/build_brokers_json.py
   ```
   (파일명을 2027년 호로 바꾸고 싶다면 `build_brokers_json.py`·`app.js`·`index.html`의 참조를 함께 바꾸거나, 같은 이름으로 계속 갱신해도 됩니다.)
3. `python3 tests/run_tests.py` 로 계산·필터 테스트가 통과하는지 확인하고 커밋합니다.
4. 확인하지 못한 항목은 추측해서 채우지 말고 `unverified` 배열에 **“공식 앱 확인 필요”**로 남깁니다.

---

## 검증 실행 방법

> 아래 명령은 이 사이트 폴더(`stock_compare_hub`)에서 실행합니다.

```bash
# 1) 계산·결과 교차 검증 + 필터 테스트 (quickjs 필요: pip install --user quickjs)
python3 tests/run_tests.py
#   → TESTS: pass=352 fail=0 / FILTER TESTS: pass=54 fail=0 / CROSS-CHECK 756 evaluations, 0 mismatches / TAX CROSS-CHECK 0 mismatches / COMPOUND 1005 · AVGDOWN 1152 · DIVIDEND 216 / RESULT: ALL PASS

# 2) SQL 문법·제약 정적 검사 (pglast 필요: pip install --user pglast)
python3 tests/test_schema_static.py
#   → SCHEMA STATIC: ALL PASS (0 failures)

# 3) 마켓플레이스·견적/입점 빌더·Supabase 어댑터 테스트
python3 tests/test_marketplace.py
#   → MARKETPLACE TESTS: 102 checks, 0 failed

# 4) 금지어·개인정보 전수 스캔 (소스) + 배포 폴더 검사
python3 tests/scan_forbidden.py
python3 tests/scan_deploy.py [배포폴더]
#   → scan_forbidden: HARD 0 · CONTEXT 0 · CLEAN
#   → scan_deploy: missing 0 · leaked 0 · bad_hits 0 · CLEAN

# 5) headless Chrome 렌더·인터랙션 검사 (Playwright + 로컬 chrome-headless-shell)
#    환경변수(LD_LIBRARY_PATH·FONTCONFIG_FILE)와 각 테스트 상단의 EXE 경로는 실행 환경의 Chrome 경로로 지정합니다.
python3 tests/render_check.py              # RENDER CHECK: 44 checks, 0 failed
python3 tests/render_check_phase2.py       # RENDER CHECK PHASE2: 103 checks, 0 failed
python3 tests/render_check_phase3.py       # RENDER CHECK PHASE3: 75 checks, 0 failed
python3 tests/render_check_compound.py     # RENDER CHECK COMPOUND: 118 checks, 0 failed (탭 7 복리)
python3 tests/render_check_phase4.py       # RENDER CHECK PHASE4: 257 checks, 0 failed (탭 8 물타기 · 탭 9 배당 · 버튼 전수 감사)
python3 tests/render_check_phase5.py       # RENDER CHECK PHASE5: 144 checks, 0 failed (가이드 + 탭 4 JSON 백업·복원)
python3 tests/render_check_phase6.py       # RENDER CHECK PHASE6: 170 checks, 0 failed (히어로·3×3 그리드·진단·매칭·공유 카드 PNG)
python3 tests/render_check_phase7.py       # RENDER CHECK PHASE7: 145 checks, 0 failed (가이드 매거진 7편·모바일 띠배너·KPI 상단)
python3 tests/render_check_phase8.py       # RENDER CHECK PHASE8: 197 checks, 0 failed (공유 링크·띠배너 자동 스위치·PWA manifest·404.html)
python3 tests/render_check_phase9.py       # RENDER CHECK PHASE9: 198 checks, 0 failed (기본 밝은 테마·알림 구독·협업 문의 모달)
python3 tests/render_check_phase10.py      # RENDER CHECK PHASE10: 109 checks, 0 failed (홈 9,900원 시트 쇼케이스·PWA 설치 칩·가이드 CTA)
```

- **SQL 실행은 이 환경에 PostgreSQL 서버가 없어 하지 못했습니다.** `pglast`(libpg_query) 파싱 0 오류로 문법을 확인했고, 제약·RLS·트리거의 존재는 정적 검사로 확인했습니다. Supabase에서 첫 실행 후 `schema_supabase_phase2.sql` 하단의 확인 쿼리 3개로 점검하세요.
- 렌더 검사 스크린샷은 각 테스트 상단에 지정된 로컬 출력 폴더에 저장되며, 저장소·배포물에는 포함되지 않습니다. 브라우저 바이너리·라이브러리 캐시도 저장소·배포물에 포함되지 않습니다.

---

## DB 스키마 (`schema_supabase_phase2.sql`) 요약

Supabase Dashboard → SQL Editor → 전체 붙여넣기 → **Run** (재실행 가능).

| 테이블 | 역할 | 법규 보완 |
|---|---|---|
| `users` | 회원 | 실명·전화·이메일 원문 미저장(`email_hash`만) |
| `broker_fee_offers` | 증권사 수수료 비교 | `affiliate_url`·`est_commission_krw` **제거**, `official_url`만 + 추천 파라미터/단축 URL CHECK |
| `partner_tool_offers` **(+1)** | 비금융 SaaS/툴 제휴 | `is_financial_product = FALSE` CHECK, 제휴 고지 필수 |
| `review_posts` | 비리딩 복기 글 | `filter_status` + `review_posts_leading_guard` 트리거 |
| `providers` | 제작자 | `settlement_mode = external_platform_direct`만, 계좌번호 원문 금지 |
| `orders` | 주문·결제 상태 | `item_type` **`own_digital`/`external_referral` CHECK 분리**, `funds_recipient`, `pg_tx_id UNIQUE`, `filter_status` |
| `tool_click_logs` | 아웃바운드 클릭 로그 | `est_commission_krw` 제거, `outbound_kind`(official_info/partner_tool), `session_hash`만 |

---

## 참고: 검증·미확인 항목

- 데이터 기준일 **2027-01-01**(2027-01-01 재검증: 메리츠 Super365 플랜제 정식 적용·한국투자 뱅키스 2027-01-04 모으기 매수 0%·공휴일로 연장 미확인 4곳). 증권사 수수료·이벤트 조건은 수시로 바뀝니다. 사이트 2번 탭 하단 카드와 「확인되지 않은 항목(공식 앱 확인 필요)」 접이식 목록에 미확인 사항을 그대로 표시했습니다(요지: 토스 국내 요율의 유관기관 포함 여부, 키움 이벤트 모집 종료(2026-12-25) 후 연장 여부, 한투 환전 80% 등급 조건, 삼성 모니모/최소 $10 조건, KB 매체별 요율 차이, 미래에셋 다이렉트 종료일 불일치, NH 표준요율·기본 우대율, FINRA TAF 한시 면제).
- 일부 증권사 공식 페이지(`samsungpop.com`, `truefriend.com`, `kbsec.com`, `securities.miraeasset.com`)는 자동 요청을 차단(403/410/타임아웃)하지만, 각 사 공식 블로그·이벤트 페이지·보도자료·제3자 비교 자료로 내용을 교차 확인했습니다. 링크는 모두 공식 도메인으로만 연결합니다.

## 면책

이 페이지는 정보 제공 목적이며 투자 권유·세무 자문·법률 자문이 아닙니다. 투자 판단과 책임은 투자자 본인에게 있습니다. 특정 증권사와 제휴 관계가 없으며 계좌개설 소개 링크를 받지 않습니다.
