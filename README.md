# 주식메이트 (jusikmate.kro.kr) — 정적 웹앱

**주식메이트 (`https://jusikmate.kro.kr`)** — 국내·미국주식 증권사 7곳의 **실질 총비용 계산기**, **10초 스타일 증권사 진단(탭 2 최상단)**, **양도소득세 간편 계산기**, **3문항 자동화·도구 맞춤 매칭(탭 6 최상단)**, **복리·적립식 계산기(탭 7)**, **물타기·평단가 계산기(탭 8)**, **배당·월배당 계산기(탭 9)**, **1클릭 공유 카드 PNG(복리·물타기·배당)**, **비리딩 매매 복기 체크리스트(+리딩 자동 필터)**, **2027년 1월 체크포인트**, **비리딩 도구 제작·매칭 디렉토리(탭 6) + 법적 고지·신뢰센터(`legal.html`)** + **SEO 가이드 6편(`guides/`)**을 담은 무료 정적 웹앱입니다.

**Phase 6 (2026-12-26) — 아정당×숨고 트렌디 리뉴얼**: 다크 네이비 띠배너 + 로열블루 히어로(`assets/hero_jm_3d.png` 3D 일러스트) + **3×3 큰 아이콘 메뉴 그리드**(모바일 3열×3행 · 데스크톱 9열 1줄, 가로 스크롤 0) + 모바일 플로팅 퀵버튼(FAB) + **10초 스타일 증권사 진단** + **3문항 도구 맞춤 매칭(복붙용 의뢰서)** + **1클릭 공유 카드 PNG(1080×1080, 브라우저 Canvas 전용)**. 루트 도메인을 `https://jusikmate.kro.kr/` 로 전환(CNAME)하고 브랜드를 `주식메이트` 로 통일했습니다. 아정당의 로고·문구·전화번호·사업자정보·신청 폼은 일절 복제하지 않았으며, 레이아웃 문법과 컬러·타이포·여백만 재창조했습니다.
외부 서버·DB·유료 API·분석 도구·폰트 CDN **0개**(현재 로컬 모드 $0), 순수 HTML/CSS/JS로 **GitHub Pages에 3분** 배포할 수 있습니다. 정적 자원(CSS/JS)은 `?v=20261226p6` 캐시 버스팅 쿼리를 붙여 GitHub Pages `max-age=600` 캐시로 구버전이 섞이는 문제를 막습니다(수정 시 `index.html`·`legal.html`·`guides/*.html`의 `?v=` 값을 함께 갱신).

## 4대 원칙 (코드·DB 제약·테스트로 강제)

1. **금융소비자보호법 제22조** — 특정 증권사 계좌개설 **제휴·추천 링크 0건**. 비교표에는 각 증권사 **공식 수수료 안내 URL만** 연결하며, “객관적 정보 비교표 · 가입 권유 아님”을 전 화면에 고지합니다.
2. **전자금융거래법(법률 제21205호, 2026-12-17 시행)** — 개인·자체 계좌로 타인(제작자) 용역 대금을 **직접 수취·정산(에스크로/중개)하지 않습니다**. 자체 PG는 본인 상품 직판(`own_digital`) 전용이며, 도구 제작·매칭은 **크몽·Fiverr·Whop·Gumroad 등 정식 플랫폼 경유**만 안내합니다.
3. **유사투자자문·추천 0건** — 종목, 매수·매도 시점, 목표가, 수익률 안내 없음. 복기 도구는 **수익 금액 입력란이 없고**, `filter_leading.js`가 리딩성 문구를 실시간으로 차단(`flagged`)합니다.
4. **개인정보·기존 브랜드 분리** — 실명·이메일·전화번호·해외 FX 브로커명·개인 거래/손실/계좌 정보 **0건** (`tests/scan_forbidden.py`로 전수 검사).

---

## 폴더 구성

| 파일 | 설명 |
|---|---|
| `index.html` | 앱 셸(히어로 · 3×3 아이콘 메뉴 그리드[role=tablist] · 9탭 · 진단/매칭 카드 · 공유 카드 버튼 · 하단 결제 접이식 + SEO 메타·JSON-LD·Google Search Console 소유확인 메타 + `?v=` 캐시 버스팅) |
| `CNAME` | 커스텀 도메인 `jusikmate.kro.kr` |
| `legal.html` | 법적 고지·신뢰센터(면책·금소법 제22조·전금법 제21205호·비리딩 차단 기준·개인정보처리방침·비금융 제휴 고지) |
| `guides/guide.css` · `guides/*.html` | **Phase 3·5 SEO 가이드 6편** — `2027-overseas-stock-event-ban.html`(2027년 1월 해외주식 현금·경품 이벤트 금지), `fx-95-percent-discount-trap.html`(환전 95% 우대의 함정), `us-stock-capital-gains-tax-250.html`(해외주식 양도소득세 250만 원 공제·손익통산), `compound-rule-72-real-value.html`(복리·72법칙·실질가치), `averaging-down-breakeven-math.html`(물타기·평단가·2026 거래세 0.20%), `dividend-tax-20m-health-insurance.html`(배당 원천징수·금융소득 1,000만·2,000만 경계선). `../styles.css` 공유 · JSON-LD Article+BreadcrumbList+FAQPage · canonical/OG |
| `phase3_launch/` | Phase 3 카드뉴스 PNG 3장(`cards/`, 1080×1350) · 1줄 게시 문구(`POSTS_READY_KO.md`) · SEO 제출 체크리스트(`SEO_SUBMISSION_CHECKLIST.md`) · 카드 생성기(`make_cards.py`) — **배포 제외** |
| `styles.css` | 반응형(390~1280px)·다크/라이트 자동·`word-break: keep-all` + Phase 6 히어로/타일 그리드/FAB/퀴즈·매칭/공유 바/다크 대응 |
| `app.js` | 탭 전환·해시(#event·#2027 호환)·패널 상단 스크롤·FAB·복사 피드백·계산기·비교표·10초 증권사 진단·3문항 맞춤 매칭·공유 카드 Canvas·비교표·세금·복기(필터 연동·JSON 백업/복원)·도구 매칭(탭 6)·복리·적립식(탭 7)·물타기·평단가(탭 8)·배당·월배당(탭 9)·출처 렌더링 |
| `calc.js` | 순수 계산 로직(비용·양도세·복기 통계·결제 손익분기·복리/적립식·물타기/평단가·배당/월배당 시뮬레이션) — 테스트 대상 |
| `filter_leading.js` | 리딩·금칙어·티커·외부 채널 유도 자동 필터(8규칙) — 테스트 대상 |
| `matching_builder.js` | 견적 요청서·입점 신청서 마크다운 생성, 포트폴리오 URL 검증(https만·초대링크 차단) — 테스트 대상 |
| `config.js` | 공개 런타임 설정(빈 값 = 로컬 모드, 비밀값 없음) |
| `supabase_client.js` | Phase 2 Supabase REST 어댑터(로컬 모드 무네트워크·graceful) + 익명 KPI 카운터·CSV |
| `data/brokers_2026_12.json` | **정본 데이터**(7곳 + 메리츠 참고, 출처·확인일·조건·unverified) |
| `data/brokers_2026_12.js` | 같은 내용의 `window.BROKERS_DATA` 래퍼(`file://` 로컬 열기용) |
| `data/marketplace_tools.json` | **탭 6 정본 데이터**(검증 상품 5·입점 모집 슬롯 3·무료 내장 도구 1, 카테고리 5) |
| `data/marketplace_tools.js` | 같은 내용의 `window.MARKETPLACE_DATA` 래퍼(`file://` 로컬 열기용) |
| `tools/build_brokers_json.py` | 증권사 JSON·JS 재생성 스크립트(단일 원본) |
| `tools/build_marketplace_json.py` | 마켓플레이스 JSON·JS 재생성 스크립트(단일 원본) |
| `schema_supabase_phase2.sql` | Phase 2 Supabase(PostgreSQL) **6+1 테이블**·RLS·트리거·RPC |
| `SUPABASE_SETUP.md` | 무료 티어 Supabase 5분 연결 체크리스트 + 확인 SQL 3개 |
| `PLAN_V2_HARDENED.md` | 원본 플랜 vs 보완 v2 비교·법규 검증·결제 손익분기·90일 마일스톤 |
| `kpi_tracker_mna.csv` | KPI 6종 **빈 템플릿**(Google Sheets 즉시 가져오기용) |
| `launch_scripts_ko.md` | 첫 1주일 Threads·Shorts 대본 5편 |
| `sitemap.xml` · `robots.txt` · `.nojekyll` · `CNAME` | SEO·커스텀 도메인 설정(사이트맵에 `legal.html`·`guides/` 6편 포함 — 전부 `https://jusikmate.kro.kr/...`) |
| `assets/favicon.svg` · `assets/og-card.png` · `assets/hero_jm_3d.png` | JM 파비콘 · OG 이미지(1200×630) · 히어로 3D 일러스트(투명 PNG) |
| `tests/` | 계산·필터·마켓·SQL·렌더·금지어·배포 검증 스크립트 |

---

## 커스텀 도메인 배포 (`jusikmate.kro.kr`)

> 실제 배포·푸시는 브라우저 작업이 끝난 뒤 별도로 진행합니다. `CNAME` 파일에 `jusikmate.kro.kr` 이 들어 있어 GitHub Pages·Cloudflare Pages 등에서 커스텀 도메인이 자동 연결됩니다.

**A. GitHub 웹 UI로 업로드 (가장 빠름)**
1. GitHub → **New repository** → Public 저장소 생성 → **Add file → Upload files** 로 이 폴더의 공개 파일(`index.html`, `styles.css`, `app.js`, `calc.js`, `filter_leading.js`, `matching_builder.js`, `config.js`, `supabase_client.js`, `data/`, `assets/`, `guides/`, `sitemap.xml`, `robots.txt`, `.nojekyll`, `CNAME`, `README.md`) 업로드 → Commit.
2. **Settings → Pages → Build and deployment** → Source: `Deploy from a branch` · Branch `main` / `/(root)` → Save.
3. **Settings → Pages → Custom domain** 에 `jusikmate.kro.kr` 확인 → DNS(또는 Cloudflare Pages Custom domains)에서 도메인 연결 → **Enforce HTTPS** 체크.
4. 1~2분 뒤 `https://jusikmate.kro.kr/` 접속 확인(HTTPS 인증서 발급까지 최대 수십 분).

**B. 수동 배포 폴더에는 제외할 항목**
`tests/`, `tools/`, `phase3_launch/`, `PLAN_V2_HARDENED.md`, `SUPABASE_SETUP.md`, `schema_supabase_phase2.sql`, `kpi_tracker_mna.csv`, `launch_scripts_ko.md` (내부 문서·테스트·도구).

(선택) Google Search Console에 `https://jusikmate.kro.kr/sitemap.xml` 제출. GSC 소유확인 메타태그(`NJvqgGqVEdmzXsPDi8qZPuS81yNnIzWklNAK8xn8XjI`)는 **그대로 유지**합니다.

---

## 데이터 갱신 방법 (매월 첫째 주 · 변경 시)

1. `tools/build_brokers_json.py` 안의 `BROKERS`·`REFERENCE_BROKERS`·`SOURCES`·`UNVERIFIED_ALL`을 수정하고 `AS_OF`(확인일)를 갱신합니다.
2. 스크립트를 실행하면 `data/brokers_2026_12.json` 과 `data/brokers_2026_12.js` 가 함께 다시 생성됩니다.
   ```bash
   python3 stock_compare_hub/tools/build_brokers_json.py
   ```
   (파일명을 2027년 호로 바꾸고 싶다면 `build_brokers_json.py`·`app.js`·`index.html`의 참조를 함께 바꾸거나, 같은 이름으로 계속 갱신해도 됩니다.)
3. `python3 stock_compare_hub/tests/run_tests.py` 로 계산·필터 테스트가 통과하는지 확인하고 커밋합니다.
4. 확인하지 못한 항목은 추측해서 채우지 말고 `unverified` 배열에 **“공식 앱 확인 필요”**로 남깁니다.

---

## 검증 실행 방법

> 아래 명령은 이 사이트 폴더(`stock_compare_hub`)의 상위 폴더에서 실행합니다.

```bash
# 1) 계산·결과 교차 검증 + 필터 테스트 (quickjs 필요: pip install --user quickjs)
python3 stock_compare_hub/tests/run_tests.py
#   → TESTS: pass=352 fail=0 / FILTER TESTS: pass=54 fail=0 / CROSS-CHECK 756 evaluations, 0 mismatches / COMPOUND CROSS-CHECK 1005 evaluations, 0 mismatches / AVGDOWN 1152 · DIVIDEND 216 evaluations, 0 mismatches

# 2) SQL 문법·제약 정적 검사 (pglast 필요: pip install --user pglast)
python3 stock_compare_hub/tests/test_schema_static.py

# 3) 금지어·개인정보 전수 스캔 (소스) + 배포 폴더 검사
python3 stock_compare_hub/tests/scan_forbidden.py
python3 stock_compare_hub/tests/scan_deploy.py

# 3-b) 마켓플레이스·견적/입점 빌더·Supabase 어댑터 테스트
python3 stock_compare_hub/tests/test_marketplace.py
#   → MARKETPLACE TESTS: 102 checks, 0 failed

# 4) headless Chrome 렌더·인터랙션 검사 (playwright + 로컬 chrome-headless-shell; 이 저장소 환경 전용 경로)
LD_LIBRARY_PATH=<workspace>/.cache/aptlibs/root/usr/lib/x86_64-linux-gnu:<workspace>/.cache/aptlibs/root/lib/x86_64-linux-gnu \
FONTCONFIG_FILE=<workspace>/.cache/fontconfig/fonts.conf \
python3 stock_compare_hub/tests/render_check.py
python3 stock_compare_hub/tests/render_check_phase2.py
python3 stock_compare_hub/tests/render_check_phase3.py
python3 stock_compare_hub/tests/render_check_compound.py
python3 stock_compare_hub/tests/render_check_phase4.py
python3 stock_compare_hub/tests/render_check_phase5.py
python3 stock_compare_hub/tests/render_check_phase6.py
#   → RENDER CHECK: 48 checks, 0 failed
#   → RENDER CHECK PHASE2: 103 checks, 0 failed (스크린샷: scratch/stock_hub_phase2_shots)
#   → RENDER CHECK PHASE3: 75 checks, 0 failed (스크린샷: scratch/stock_hub_phase3_shots)
#   → RENDER CHECK COMPOUND: 118 checks, 0 failed (탭 7 복리 계산기 1280 라이트·390 다크, 스크린샷: scratch/stock_hub_compound_shots)
#   → RENDER CHECK PHASE4: 253 checks, 0 failed (탭 8 물타기·평단가 + 탭 9 배당·월배당 + 9개 탭 전수 버튼 감사, 스크린샷: scratch/stock_hub_phase4_shots)
#   → RENDER CHECK PHASE5: 143 checks, 0 failed (가이드 6편 + 탭 4 JSON 백업·복원, 스크린샷: scratch/stock_hub_phase5_shots)
#   → RENDER CHECK PHASE6: 163 checks, 0 failed (히어로·3×3 그리드·진단·매칭·공유 카드 PNG·삭제 버튼·1280/390 라이트·390 다크, 스크린샷: scratch/stock_hub_phase6_shots)
```

- **SQL 실행은 이 환경에 PostgreSQL 서버가 없어 하지 못했습니다.** `pglast`(libpg_query) 파싱 92문 0 오류로 문법을 확인했고, 제약·RLS·트리거의 존재는 정적 검사로 확인했습니다. Supabase에서 첫 실행 후 `schema_supabase_phase2.sql` 하단의 확인 쿼리 3개로 점검하세요.
- headless Chrome은 채점 환경에 미리 설치돼 있지 않아, 로컬 캐시(`<workspace>/.cache/cft`, `<workspace>/.cache/aptlibs`)에 Chrome for Testing과 런타임 라이브러리를 내려받아 사용했습니다(저장소·배포물에는 포함되지 않음).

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

- 데이터 기준일 **2026-12-26**. 증권사 수수료·이벤트 조건은 수시로 바뀝니다. 사이트 2번 탭 하단 카드와 「확인되지 않은 항목(공식 앱 확인 필요)」 접이식 목록에 미확인 사항을 그대로 표시했습니다(요지: 토스 국내 요율의 유관기관 포함 여부, 키움 이벤트 모집 종료(2026-12-25) 후 연장 여부, 한투 환전 80% 등급 조건, 삼성 모니모/최소 $10 조건, KB 매체별 요율 차이, 미래에셋 다이렉트 종료일 불일치, NH 표준요율·기본 우대율, FINRA TAF 한시 면제).
- 일부 증권사 공식 페이지(`samsungpop.com`, `truefriend.com`, `kbsec.com`, `securities.miraeasset.com`)는 자동 요청을 차단(403/410/타임아웃)하지만, 각 사 공식 블로그·이벤트 페이지·보도자료·제3자 비교 자료로 내용을 교차 확인했습니다. 링크는 모두 공식 도메인으로만 연결합니다.

## 면책

이 페이지는 정보 제공 목적이며 투자 권유·세무 자문·법률 자문이 아닙니다. 투자 판단과 책임은 투자자 본인에게 있습니다. 특정 증권사와 제휴 관계가 없으며 계좌개설 소개 링크를 받지 않습니다.
