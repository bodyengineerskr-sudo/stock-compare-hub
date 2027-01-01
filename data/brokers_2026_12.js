/* 자동 생성 파일 — data/brokers_2026_12.json 과 동일 내용. 직접 수정하지 말고 tools/build_brokers_json.py 를 실행하세요. */
window.BROKERS_DATA = {
  "meta": {
    "as_of": "2027-01-01",
    "title": "국내·미국주식 증권사 수수료 비교 데이터 (2027년 1월 기준)",
    "description": "공식 안내·공개 자료를 교차 확인해 정리한 2027-01-01 기준 수수료·환전 우대 데이터. 특정 증권사 가입을 권유하지 않으며 계좌개설 제휴·소개 링크를 포함하지 않습니다.",
    "disclaimer": "수수료·환전 우대·이벤트 조건은 증권사 사정에 따라 수시로 바뀝니다. 실제 거래 전 각 증권사 공식 앱·홈페이지에서 최신 조건을 반드시 확인하세요. 이 데이터는 정보 제공 목적이며 투자·세무 자문이 아닙니다.",
    "update_rule": "월 1회(매월 첫째 주) 및 증권사 공지 변경 확인 시 갱신"
  },
  "constants": {
    "krx_related_fee_pct": 0.0036396,
    "krx_related_fee_breakdown": "거래소 0.0027209% + 예탁결제원 0.0009187% (2026년 안내 기준)",
    "nxt_related_fee_pct": {
      "maker": 0.0027033,
      "taker": 0.0031833,
      "single": 0.0029433
    },
    "sec_fee_pct": 0.00206,
    "sec_fee_min_usd": 0.01,
    "sec_fee_note": "미국주식 매도 금액에만 부과 (2026-04-02 체결분부터 0.00206%, 증권사별로 '최소 $0.01' 적용). SEC 요율은 변동될 수 있어 주문 전 앱 예상비용 확인 필요.",
    "domestic_tax_pct": 0.2,
    "domestic_tax_note": "국내 상장 보통주 매도 시: 코스피 0.05% + 농어촌특별세 0.15% = 0.20%, 코스닥 0.20% (ETF·ETN 등은 다름). 어느 증권사를 쓰든 동일.",
    "capital_gains_deduction_krw": 2500000,
    "capital_gains_rate_pct": 22,
    "capital_gains_note": "해외주식 양도소득세: 연간 실현손익 합산 − 250만 원 기본공제 × 22%(지방소득세 포함). 다음 해 5월 신고.",
    "usd_krw_default": 1450
  },
  "key_points": [
    {
      "id": "kp1",
      "title": "해외주식 '현금·경품' 이벤트, 2027-01-01 시행 예정(2026-10-28 발표)",
      "body": "금융감독원·금융투자협회가 2026-10-28 발표한 '증권업계 재산상 이익 제공 기준 강화 방안'의 2027-01-01 시행 예정 내용입니다(최종 개정 규정문은 공식 공시 재확인 필요). 해외주식·레버리지·인버스 ETP·파생상품·신용공여에는 현금·상품권·경품(유관기관 수수료 대납 포함) 제공 이벤트가 금지될 예정입니다. 다만 자체 매매·환전 수수료 할인·면제와 이자 감면은 '가격 인하'로 보아 계속 허용됩니다.",
      "source_urls": [
        "https://www.hankyung.com/article/202610280966i",
        "https://www.raonnews.com/news/article.html?no=62275",
        "https://www.mk.co.kr/news/stock/12188354",
        "https://www.mk.co.kr/news/stock/12188644"
      ]
    },
    {
      "id": "kp2",
      "title": "미국주식 매도 SEC Fee 0.00206% (변동 가능)",
      "body": "2026-04-02 체결분부터 미국주식 매도 금액의 0.00206%(최소 $0.01, 증권사별로 최소액 차이)가 부과됩니다. 매수에는 붙지 않으며, 요율은 SEC가 수시로 바꿀 수 있어 주문 화면의 예상 비용을 기준으로 확인해야 합니다.",
      "source_urls": [
        "https://corp.tossinvest.com/ko/business?tab=commission",
        "https://economykr.com/brokerage-fees-comparison-2027/"
      ]
    },
    {
      "id": "kp3",
      "title": "유관기관제비용 '별도' vs '포함'을 구분해야 실제 부담이 보인다",
      "body": "국내주식 KRX 유관기관제비용은 0.0036396%(거래소 0.0027209% + 예탁결제원 0.0009187%)입니다. 같은 '0.015%'처럼 보여도 키움증권은 0.015% + 유관기관 0.0036396% = 실부담 0.0186396%로 별도이고, 미래에셋증권 다이렉트는 0.010% + 유관기관 0.0036396% = 0.0136396%로 합산됩니다. 반대로 한국투자 뱅키스 0.0140527%, KB 0.0044792%(평생 우대), 삼성 0.0036396%(우대)는 유관기관 비용이 요율에 포함된 형태로 안내됩니다.",
      "source_urls": [
        "https://www.brokers-search-engine.com/stock-fees-2/",
        "https://www.samsungpop.com/ux/kor/customer/guide/workproductguide/commission.do"
      ]
    },
    {
      "id": "kp4",
      "title": "'환전 95% 우대'는 환전비용의 95%를 깎는다는 뜻이고, 기준 스프레드에 따라 실질 비용이 달라진다",
      "body": "증권사 기본 스프레드는 보통 1% 안팎이지만 달러당 5원·1원처럼 원 단위로 고시하는 곳도 있어 우대율 숫자만으로는 비교할 수 없습니다. 스프레드 1% × (1 − 우대율) 또는 '달러당 N원'으로 환산해 같은 시점 실제 적용 환율로 비교해야 합니다. 토스증권처럼 정규시간 95%·시간 외 50%로 시간대에 따라 10배 차이나는 곳도 있습니다.",
      "source_urls": [
        "https://finzoom.kr/%eb%af%b8%ea%b5%ad%ec%a3%bc%ec%8b%9d-%ed%99%98%ec%a0%84-%ec%88%98%ec%88%98%eb%a3%8c-%eb%b9%84%ea%b5%90-%eb%b0%8f-%ec%a6%9d%ea%b6%8c%ec%82%ac%eb%b3%84-%ed%99%98%ec%9c%a8-%ec%9a%b0%eb%8c%80-%eb%b0%9b/",
        "https://simpleinvest.co.kr/%ec%a6%9d%ea%b6%8c%ec%82%ac-%ed%99%98%ec%a0%84%ec%88%98%ec%88%98%eb%a3%8c-%eb%b9%84%ea%b5%90/"
      ]
    },
    {
      "id": "kp5",
      "title": "메리츠증권 Super365 무료 혜택 종료(2026-12-31) — 2027-01-01부터 플랜제",
      "body": "국내주식 무료(유관기관 제비용 포함)와 2026-01-04 이전 개설 계좌의 미국주식 무료 혜택은 2026-12-31 종료됐습니다. 2027-01-01부터 플랜을 신청하지 않으면 기본 요율(국내 0.009%·유관기관 포함, 미국 0.07%·소수점 포함, USD 환전 90% 우대, 신용융자 7일 이하 연 5.9%)이 적용됩니다. CORE는 월 거래 5천만 원 이하에서 국내 0.004%·미국 0.01%·월 500만 원 이하 환전 99%, PRO는 국내 0.006~0.004%·미국 0.05~0.02%·월 500만 원 초과 환전 99%·신용 연 4.8%, PRIME은 전월 말 총자산 기준 국내 0.006~0.004%·미국 0.05~0.02%·환전 90%·예수금 자동투자 원화 발행어음 연 2.75%입니다(가입비·구독료 없음, 매월 변경 가능).",
      "source_urls": [
        "https://moumevent.com/super365plan",
        "https://biz.newdaily.co.kr/site/data/html/2026/12/22/2026122250099.html",
        "https://www.pbdfinance.com/2026/12/super365plan.html",
        "https://www.sateconomy.co.kr/news/view/1065597502810850"
      ]
    },
    {
      "id": "kp6",
      "title": "'모집 종료일'과 '우대 종료일'은 다르다",
      "body": "2026년 안에 이벤트를 신청한 계좌는 2027년까지 우대가 이어질 수 있지만, 2027년에 새로 가입한 사람이 같은 혜택을 받는다는 뜻은 아닙니다. 비교표에서 모집 종료일과 혜택(우대) 종료일을 나눠 표기합니다.",
      "source_urls": [
        "https://economykr.com/brokerage-fees-comparison-2027/"
      ]
    }
  ],
  "brokers": [
    {
      "id": "toss",
      "name": "토스증권",
      "short": "토스",
      "app": "토스증권 앱",
      "in_calculator": true,
      "tone": "#3186ff",
      "official_urls": [
        {
          "label": "토스증권 수수료 및 증거금 (공식)",
          "url": "https://corp.tossinvest.com/ko/business?tab=commission"
        }
      ],
      "domestic": {
        "base": {
          "broker_fee_pct": 0.015,
          "related_fee_pct": 0.0036396,
          "related_fee_included": false,
          "fixed_fee_krw": 0,
          "min_fee_pct": 0
        },
        "event": {
          "broker_fee_pct": 0.015,
          "related_fee_pct": 0.0036396,
          "related_fee_included": false,
          "fixed_fee_krw": 0,
          "min_fee_pct": 0
        },
        "base_summary": "KRX 0.015% (유관기관제비용 별도 0.0036396%)",
        "event_summary": "상시 동일 요율 — 별도 국내 수수료 이벤트 없음",
        "event_condition": "2025-12-15~2026-06-30 국내주식 수수료 무료 이벤트는 종료됨. 주식모으기 매수만 무료(1천주·1억 원 이하 동시 충족).",
        "recruit_end": null,
        "benefit_end": null,
        "unverified": [
          "0.015%에 유관기관제비용이 포함인지 별도인지 공식 앱 수수료 화면 확인 필요(제3자 자료는 '별도'로 안내)."
        ]
      },
      "us": {
        "base": {
          "fee_pct": 0.1,
          "min_fee_usd": 0
        },
        "event": {
          "fee_pct": 0.1,
          "min_fee_usd": 0
        },
        "base_summary": "0.10% (주문당 $10 이하 무료)",
        "event_summary": "상시 동일 요율 — 주식모으기 매수 무료(1천주·$10만 이하)",
        "event_condition": "매도 시 0.10%. 주식모으기 매수는 무료지만 매도 시 0.10% 부과.",
        "recruit_end": null,
        "benefit_end": null,
        "unverified": []
      },
      "fx": {
        "base": {
          "mode": "percent",
          "spread_pct": 1.0,
          "regular": {
            "buy": 95,
            "sell": 95
          },
          "offhours": {
            "buy": 50,
            "sell": 50
          }
        },
        "event": {
          "mode": "percent",
          "spread_pct": 1.0,
          "regular": {
            "buy": 95,
            "sell": 95
          },
          "offhours": {
            "buy": 50,
            "sell": 50
          }
        },
        "base_summary": "정규시간(09:00~15:30) 95% 우대(0.05%) / 시간 외 50% 우대(0.5%)",
        "event_summary": "상시 적용 (2026-04-22부터 시간 외 50%)",
        "condition": "환전 시간대에 따라 자동 적용. 별도 신청 없음.",
        "unverified": [
          "정규시간 경계(09:10~15:20 등)를 안내하는 자료가 있어 환전 직전 앱 표시 우대율 확인 필요."
        ]
      },
      "monthly_subscription_krw": {
        "base": 0,
        "event": 0
      },
      "notes": "미국주식 온라인 0.1%, 주문당 총 체결금액 $10 이하 매매수수료 무료. 협의수수료 별도 조건.",
      "sources": [
        {
          "label": "토스증권 공식 수수료·환전·세금 안내",
          "url": "https://corp.tossinvest.com/ko/business?tab=commission",
          "checked_on": "2026-12-26"
        },
        {
          "label": "토스증권 Open API FAQ (수수료 요약)",
          "url": "https://p.tossinvest.com/en/open-api",
          "checked_on": "2026-12-26"
        }
      ]
    },
    {
      "id": "kiwoom",
      "name": "키움증권",
      "short": "키움",
      "app": "영웅문S#",
      "in_calculator": true,
      "tone": "#b02a37",
      "official_urls": [
        {
          "label": "키움증권 수수료 안내 (공식)",
          "url": "https://www.kiwoom.com/h/help/fee/VHelpFoFeeView"
        },
        {
          "label": "키움증권 신규 고객 수수료 이벤트 (공식)",
          "url": "https://evt.kiwoom.com/e/home/event/VEvent20260001View"
        }
      ],
      "domestic": {
        "base": {
          "broker_fee_pct": 0.015,
          "related_fee_pct": 0.0036396,
          "related_fee_included": false,
          "fixed_fee_krw": 0,
          "min_fee_pct": 0
        },
        "event": {
          "broker_fee_pct": 0.0,
          "related_fee_pct": 0.0036396,
          "related_fee_included": false,
          "fixed_fee_krw": 0,
          "min_fee_pct": 0
        },
        "base_summary": "0.015% + 유관기관 0.0036396% = 실부담 0.0186396% (KRX)",
        "event_summary": "유관기관 0.0036396%만 부담 (최대 6개월) · 모집 2026-12-25 종료",
        "event_condition": "비대면 최초 신규(또는 개설 1개월 내 신청)·휴면 고객. 계좌 개설 후 이벤트 별도 신청 필수.",
        "recruit_end": "2026-12-25",
        "benefit_end": "신청일로부터 최대 6개월",
        "recruit_ended_flag": true,
        "unverified": [
          "국내 신규 고객 수수료 이벤트 모집이 2026-12-25 종료 — 2027년 연장·재개 여부는 신정 공휴일 기준 미확인, 공식 앱 이벤트 화면 확인 필요."
        ]
      },
      "us": {
        "base": {
          "fee_pct": 0.25,
          "min_fee_usd": 0
        },
        "event": {
          "fee_pct": 0.07,
          "min_fee_usd": 0
        },
        "base_summary": "0.25% (온라인, 소수점 0.1%·최소 $0.01)",
        "event_summary": "0.07% (신청일로부터 24개월, 거래 시 1년 단위 자동연장)",
        "event_condition": "해외주식 거래 비대면 계좌별 이벤트 신청 필수. 신청하지 않으면 0.25% 적용.",
        "recruit_end": null,
        "benefit_end": "신청일로부터 24개월(거래 시 연장)",
        "unverified": [
          "계좌별 신청·자동연장 조건은 앱 이벤트 화면에서 확인 필요.",
          "0.044~0.049% 우대를 언급하는 자료가 있으나 복수 출처에서 0.07%로 확인되어 0.07%를 채택."
        ]
      },
      "fx": {
        "base": {
          "mode": "percent",
          "spread_pct": 1.0,
          "regular": {
            "buy": 0,
            "sell": 0
          },
          "offhours": {
            "buy": 0,
            "sell": 0
          }
        },
        "event": {
          "mode": "percent",
          "spread_pct": 1.0,
          "regular": {
            "buy": 95,
            "sell": 95
          },
          "offhours": {
            "buy": 95,
            "sell": 95
          }
        },
        "base_summary": "우대 없음(스프레드 1%)",
        "event_summary": "최대 95% 우대 (24시간 동일, 스프레드 0.05%) — 원화주문 서비스 신청 시 100% 우대",
        "condition": "해외주식 수수료 이벤트와 함께 계좌별 신청. 원화주문 서비스는 별도 신청.",
        "unverified": [
          "2027-01-01 기준 신규 계좌의 환전 95% 우대 적용 여부·원화주문 100% 조건은 공식 앱 확인 필요."
        ]
      },
      "monthly_subscription_krw": {
        "base": 0,
        "event": 0
      },
      "notes": "미국주식 기본 온라인 0.25%, 오프라인 0.50%. 주식 더모으기 매수 무료(매도 시 계좌 적용 수수료).",
      "sources": [
        {
          "label": "키움증권 공식 수수료 안내",
          "url": "https://www.kiwoom.com/h/help/fee/VHelpFoFeeView",
          "checked_on": "2026-12-26"
        },
        {
          "label": "키움증권 공식 이벤트 페이지",
          "url": "https://evt.kiwoom.com/e/home/event/VEvent20260001View",
          "checked_on": "2026-12-26"
        },
        {
          "label": "economykr 증권사 수수료 비교 2027 (2026-12-05)",
          "url": "https://economykr.com/brokerage-fees-comparison-2027/",
          "checked_on": "2026-12-26"
        },
        {
          "label": "불스토리 키움 해외주식 수수료 (2026-07-23)",
          "url": "https://bullstory.io/blog/%ED%82%A4%EC%9B%80%EC%A6%9D%EA%B6%8C-%ED%95%B4%EC%99%B8%EC%A3%BC%EC%8B%9D-%EC%88%98%EC%88%98%EB%A3%8C-%EC%B4%9D%EC%A0%95%EB%A6%AC-%EC%98%A8%EB%9D%BC%EC%9D%B8-%EB%A7%A4%EB%A7%A4-%EA%B8%B0%EC%A4%80-%EB%AF%B8%EA%B5%AD-%EC%A3%BC%EC%8B%9D%EC%9D%80-%EC%96%BC%EB%A7%88%EB%82%98-%EB%82%BC%EA%B9%8C",
          "checked_on": "2026-12-26"
        }
      ]
    },
    {
      "id": "kis",
      "name": "한국투자증권 뱅키스",
      "short": "한투 뱅키스",
      "app": "한국투자증권 앱",
      "in_calculator": true,
      "tone": "#e5533d",
      "official_urls": [
        {
          "label": "한국투자증권 국내주식 수수료 안내 (공식)",
          "url": "https://www.truefriend.com/main/customer/guide/_static/TF04ae040100.shtm"
        },
        {
          "label": "한국투자증권 해외주식 수수료 안내 (공식)",
          "url": "https://www.truefriend.com/main/bond/research/_static/TF03ca050000.jsp"
        },
        {
          "label": "카카오뱅크 한국투자증권 제휴 계좌 안내 (공식)",
          "url": "https://www.kakaobank.com/products/hantuStockAccount"
        },
        {
          "label": "한국투자증권 모으기서비스 이용약관 전문 (2027-01-04 개정, 공식 PDF)",
          "url": "https://file.koreainvestment.com/updata/namo/%EB%AA%A8%EC%9C%BC%EA%B8%B0%EC%84%9C%EB%B9%84%EC%8A%A4%EC%9D%B4%EC%9A%A9%EC%95%BD%EA%B4%80_%EC%A0%84%EB%AC%B8.pdf"
        }
      ],
      "domestic": {
        "base": {
          "broker_fee_pct": 0.0140527,
          "related_fee_pct": 0.0,
          "related_fee_included": true,
          "fixed_fee_krw": 0,
          "min_fee_pct": 0
        },
        "event": {
          "broker_fee_pct": 0.0036396,
          "related_fee_pct": 0.0,
          "related_fee_included": true,
          "fixed_fee_krw": 0,
          "min_fee_pct": 0
        },
        "base_summary": "뱅키스 0.0140527% (유관기관 포함, ≒ 0.0104% + 0.0036396%)",
        "event_summary": "0.0036396% (90일 + 연장 90일) · 2027-01-04부터 '모으기' 매수 0%(국내 유관기관 제비용 별도)",
        "event_condition": "최초 신규 고객 이벤트는 모집 2026-12-31 마감(2027년 연장 여부 미확인). 개설 30일 내 신청, 종료 전후 14일 내 연장 신청 필요. '모으기' 매수 0%는 2027-01-04 시행 약관 기준으로 일반 주문·매도와 별도.",
        "recruit_end": "2026-12-31",
        "benefit_end": "신청 후 90일(+연장 90일)",
        "recruit_ended_flag": true,
        "unverified": [
          "영업점 개설 계좌의 온라인 수수료는 0.147%로 별도 — 비대면(BanKIS) 계좌 여부 확인 필요.",
          "2026-12-31 모집 종료된 신규 고객 수수료 우대 이벤트의 2027년 연장·재개 여부는 신정 공휴일 기준 미확인 — 공식 앱 이벤트 화면 확인 필요."
        ]
      },
      "us": {
        "base": {
          "fee_pct": 0.25,
          "min_fee_usd": 0
        },
        "event": {
          "fee_pct": 0.25,
          "min_fee_usd": 0
        },
        "base_summary": "0.25% (미국, 온라인)",
        "event_summary": "확인된 미국주식 일반 주문 우대 이벤트 없음 (기존 0.09% 이벤트는 2025-12-31 신청 종료) · 2027-01-04부터 '모으기' 매수 0%",
        "event_condition": "'모으기' 매수 0%는 2027-01-04 시행 약관 기준 — 일반 주문·매도 수수료, 자동환전 수수료는 별도.",
        "recruit_end": null,
        "benefit_end": null,
        "unverified": [
          "미국주식 '모으기' 매수 0%는 주문 금액 기준 자동매수에만 적용 — 종목·한도·자동환전 우대 조건은 공식 앱 확인 필요."
        ]
      },
      "fx": {
        "base": {
          "mode": "percent",
          "spread_pct": 1.0,
          "regular": {
            "buy": 60,
            "sell": 60
          },
          "offhours": {
            "buy": 60,
            "sell": 60
          }
        },
        "event": {
          "mode": "percent",
          "spread_pct": 1.0,
          "regular": {
            "buy": 80,
            "sell": 80
          },
          "offhours": {
            "buy": 80,
            "sell": 80
          }
        },
        "base_summary": "기본 60% 우대 (스프레드 0.40%)",
        "event_summary": "최대 80% 우대 (스프레드 0.20%) — 고객 등급(골드 이상) 등 조건",
        "condition": "기본 우대 60%는 상시, 80%는 등급·환전 규모 조건(거액 우대 별도 협의).",
        "unverified": [
          "시간대별 우대율 차이 여부와 80% 우대 대상 등급 조건은 공식 앱 환전 화면 확인 필요."
        ]
      },
      "monthly_subscription_krw": {
        "base": 0,
        "event": 0
      },
      "notes": "미국주식 오프라인 0.50%, 매도 시 SEC Fee 별도. 환전 우대는 '최대 80%'로 안내. 2027-01-04부터 개정 모으기서비스 이용약관 시행으로 한국주식·미국주식·미국주식 소수점 '모으기' 매수 수수료 0% — 국내 유관기관 제비용은 고객 부담, 일반 주문·매도 수수료는 별도.",
      "sources": [
        {
          "label": "한국투자증권 공식 국내주식 수수료 안내",
          "url": "https://www.truefriend.com/main/customer/guide/_static/TF04ae040100.shtm",
          "checked_on": "2026-12-26"
        },
        {
          "label": "한국투자증권 공식 해외주식 수수료 안내",
          "url": "https://www.truefriend.com/main/bond/research/_static/TF03ca050000.jsp",
          "checked_on": "2026-12-26"
        },
        {
          "label": "economykr 증권사 수수료 비교 2027 (2026-12-05)",
          "url": "https://economykr.com/brokerage-fees-comparison-2027/",
          "checked_on": "2026-12-26"
        },
        {
          "label": "Simple Investment 증권사 환전수수료 비교 (2026-10-17)",
          "url": "https://simpleinvest.co.kr/%ec%a6%9d%ea%b6%8c%ec%82%ac-%ed%99%98%ec%a0%84%ec%88%98%ec%88%98%eb%a3%8c-%eb%b9%84%ea%b5%90/",
          "checked_on": "2026-12-26"
        },
        {
          "label": "한국투자증권 모으기서비스 이용약관 전문 (2027-01-04 개정, 공식 PDF)",
          "url": "https://file.koreainvestment.com/updata/namo/%EB%AA%A8%EC%9C%BC%EA%B8%B0%EC%84%9C%EB%B9%84%EC%8A%A4%EC%9D%B4%EC%9A%A9%EC%95%BD%EA%B4%80_%EC%A0%84%EB%AC%B8.pdf",
          "checked_on": "2027-01-01"
        },
        {
          "label": "EBN 한국투자증권 모으기 매수 수수료 0% (2026-12-04)",
          "url": "https://www.ebn.co.kr/news/articleView.html?idxno=1733911",
          "checked_on": "2027-01-01"
        },
        {
          "label": "self-motivate 증권사별 미국주식 수수료 비교 (2026-12-11)",
          "url": "https://self-motivate.tistory.com/117",
          "checked_on": "2027-01-01"
        }
      ]
    },
    {
      "id": "samsung",
      "name": "삼성증권",
      "short": "삼성",
      "app": "mPOP",
      "in_calculator": true,
      "tone": "#1f4e9c",
      "official_urls": [
        {
          "label": "삼성증권 수수료 안내 (공식)",
          "url": "https://www.samsungpop.com/ux/kor/customer/guide/workproductguide/commission.do"
        },
        {
          "label": "삼성증권 공식 홈페이지 (고객센터 > 해외주식 수수료 안내)",
          "url": "https://www.samsungpop.com/"
        },
        {
          "label": "삼성증권 국내주식 수수료 우대 이벤트 (공식)",
          "url": "https://www.onestopsamsungpop.co.kr/event/domestic-stock/"
        },
        {
          "label": "삼성증권 11월 이벤트 총정리 (공식 블로그)",
          "url": "https://blog.onestopsamsungpop.co.kr/samsung-securities-november-event-2026"
        }
      ],
      "domestic": {
        "base": {
          "broker_fee_pct": 0.147216,
          "related_fee_pct": 0.0,
          "related_fee_included": true,
          "fixed_fee_krw": 1500,
          "min_fee_pct": 0.497216,
          "min_fee_below_krw": 500000,
          "tiers": [
            {
              "below": 10000000,
              "rate": 0.147216,
              "fixed": 1500
            },
            {
              "below": 50000000,
              "rate": 0.127216,
              "fixed": 3000
            },
            {
              "below": 100000000,
              "rate": 0.117216,
              "fixed": 0
            },
            {
              "below": 300000000,
              "rate": 0.097216,
              "fixed": 0
            },
            {
              "below": null,
              "rate": 0.077216,
              "fixed": 0
            }
          ]
        },
        "event": {
          "broker_fee_pct": 0.0036396,
          "related_fee_pct": 0.0,
          "related_fee_included": true,
          "fixed_fee_krw": 0,
          "min_fee_pct": 0
        },
        "base_summary": "온라인 구간별 0.077216~0.147216% + 정액(1천만 원 미만 +1,500원) / 50만 원 미만 최저 0.497216%",
        "event_summary": "KRX 0.0036396% (신청일 포함 366일)",
        "event_condition": "2026-07-01~12-31 비대면 신규·휴면 고객, 별도 신청 필수, 1인 1계좌. 모집은 2026-12-31 마감 — 2027년 연장 여부 미확인. 우대 종료 후 0.015% 안내. 중개형 ISA 평생혜택은 2026년 개설 시 평생.",
        "recruit_end": "2026-12-31",
        "benefit_end": "신청일 포함 366일",
        "recruit_ended_flag": true,
        "unverified": [
          "표준 온라인 요율은 거래금액 구간·정액 구조이며 계좌·매체에 따라 달라 공식 앱 확인 필요.",
          "2026-12-31 마감된 국내주식 신규 고객 우대 이벤트의 2027년 연장 여부는 신정 공휴일 기준 미확인 — 공식 앱 이벤트 화면 확인 필요."
        ]
      },
      "us": {
        "base": {
          "fee_pct": 0.25,
          "min_fee_usd": 10
        },
        "event": {
          "fee_pct": 0.07,
          "min_fee_usd": 0
        },
        "base_summary": "0.25% + 기타 거래비용 (온라인 최소 $10)",
        "event_summary": "모니모 채널 0.07% + 기타 거래비용",
        "event_condition": "모니모 채널 주문 시. 2025-12-31 종료된 신규 고객 0.03% 우대 이벤트는 별도.",
        "recruit_end": null,
        "benefit_end": null,
        "unverified": [
          "모니모 채널 최소수수료 적용 여부, 온라인 최소 $10의 현행 적용 범위는 공식 앱 확인 필요."
        ]
      },
      "fx": {
        "base": {
          "mode": "percent",
          "spread_pct": 1.0,
          "regular": {
            "buy": 0,
            "sell": 0
          },
          "offhours": {
            "buy": 0,
            "sell": 0
          }
        },
        "event": {
          "mode": "percent",
          "spread_pct": 1.0,
          "regular": {
            "buy": 0,
            "sell": 100
          },
          "offhours": {
            "buy": 0,
            "sell": 100
          }
        },
        "base_summary": "우대 없음(스프레드 1.00%) — 과거 95% 우대 이벤트는 2025-12-31 신청 종료",
        "event_summary": "RIA 계좌 외화→원화 환전 100% 우대 (매도 환전만, 2027-01-06 환전분까지)",
        "condition": "RIA(국내시장 복귀계좌) 개설 이벤트는 2026-12-31 마감, 외화→원화 100% 우대는 2027-01-06 환전분까지 유지. 납입한도 전 증권사 합산 5천만 원.",
        "unverified": [
          "원화→달러(매수) 방향 우대는 확인된 공개 이벤트 없음. 계좌별 등록 우대는 앱에서 확인 필요."
        ]
      },
      "monthly_subscription_krw": {
        "base": 0,
        "event": 0
      },
      "notes": "연금저축계좌 온라인 무료는 2026-12-31 종료(유관기관 제비용 제외), 2027년 연장 여부는 공식 앱 확인 필요. 미국주식 매도 시 SEC Fee 별도.",
      "sources": [
        {
          "label": "삼성증권 공식 수수료 안내 (일반수수료표)",
          "url": "https://www.samsungpop.com/ux/kor/customer/guide/workproductguide/commission.do",
          "checked_on": "2026-12-26"
        },
        {
          "label": "삼성증권 공식 국내주식 우대 이벤트",
          "url": "https://www.onestopsamsungpop.co.kr/event/domestic-stock/",
          "checked_on": "2026-12-26"
        },
        {
          "label": "삼성증권 공식 블로그 11월 이벤트 총정리",
          "url": "https://blog.onestopsamsungpop.co.kr/samsung-securities-november-event-2026",
          "checked_on": "2026-12-26"
        },
        {
          "label": "qqqinvest 삼성증권 수수료 (2026-12-24)",
          "url": "https://qqqinvest.com/brokers/samsung/",
          "checked_on": "2026-12-26"
        }
      ]
    },
    {
      "id": "kb",
      "name": "KB증권",
      "short": "KB",
      "app": "M-able",
      "in_calculator": true,
      "tone": "#b8860b",
      "official_urls": [
        {
          "label": "KB증권 수수료 안내 (공식)",
          "url": "https://www.kbsec.com/go.able?linkcd=s06030701P100"
        },
        {
          "label": "KB증권 공식 블로그 국내주식 매매 비용 (2026-12-18)",
          "url": "https://blog.kbsec.com/%ea%b5%ad%eb%82%b4%ec%a3%bc%ec%8b%9d/%eb%a7%a4%eb%a7%a4-%ec%88%98%ec%88%98%eb%a3%8c-%ec%a6%9d%ea%b6%8c%ea%b1%b0%eb%9e%98%ec%84%b8-%ea%b3%84%ec%82%b0/"
        },
        {
          "label": "KB증권 공식 블로그 해외주식 시작하기 (2026-12-23)",
          "url": "https://blog.kbsec.com/%ed%95%b4%ec%99%b8%ec%a3%bc%ec%8b%9d/%ea%b3%84%ec%a2%8c-%ea%b0%9c%ec%84%a4-%ec%b2%ab-%ec%a3%bc%eb%ac%b8-%ec%88%9c%ec%84%9c/"
        },
        {
          "label": "카카오뱅크 KB증권 제휴 계좌 안내 (공식)",
          "url": "https://www.kakaobank.com/products/KBStockAccount"
        }
      ],
      "domestic": {
        "base": {
          "broker_fee_pct": 0.015,
          "related_fee_pct": 0.0,
          "related_fee_included": true,
          "fixed_fee_krw": 0,
          "min_fee_pct": 0
        },
        "event": {
          "broker_fee_pct": 0.0044792,
          "related_fee_pct": 0.0,
          "related_fee_included": true,
          "fixed_fee_krw": 0,
          "min_fee_pct": 0
        },
        "base_summary": "비대면 HTS 0.015% (KRX/NXT 포함) — 모바일(MTS·WTS)은 0.119~0.12%",
        "event_summary": "평생 0.0044792% (KB 유관기관 수수료율과 동일, M-able·H-able 적용)",
        "event_condition": "2026-06-01~2027-05-31 비대면 개설 후 3개월 내 이벤트 신청 필수. 협의수수료·지점 변경 시 해지.",
        "recruit_end": "2027-05-31",
        "benefit_end": "조건 충족 시 평생",
        "unverified": [
          "기본 요율은 주문 매체(HTS 0.015% vs 모바일 0.12%)에 따라 크게 달라 매체 확인 필요."
        ]
      },
      "us": {
        "base": {
          "fee_pct": 0.25,
          "min_fee_usd": 0
        },
        "event": {
          "fee_pct": 0.25,
          "min_fee_usd": 0
        },
        "base_summary": "0.25% (미국, HTS·MTS)",
        "event_summary": "확인된 진행 이벤트 없음 (과거 REAL ZERO 6개월 무료는 2026-04 기준 신규 신청 미확인)",
        "event_condition": "—",
        "recruit_end": null,
        "benefit_end": null,
        "unverified": [
          "REAL ZERO 등 미국주식 수수료 이벤트의 2027년 1월 현재 신청 가능 여부 앱 확인 필요."
        ]
      },
      "fx": {
        "base": {
          "mode": "percent",
          "spread_pct": 1.0,
          "regular": {
            "buy": 0,
            "sell": 0
          },
          "offhours": {
            "buy": 0,
            "sell": 0
          }
        },
        "event": {
          "mode": "krw_per_usd",
          "regular": {
            "buy": 0.5,
            "sell": 0.5
          },
          "offhours": {
            "buy": 5,
            "sell": 5
          }
        },
        "base_summary": "직접 환전: 국민은행 전신환율 스프레드 1% (KB스타클럽 등급별 최대 50% 우대)",
        "event_summary": "글로벌원마켓플러스 자동환전: 정규시간 0.5원/달러, 야간·휴일 5원/달러",
        "condition": "글로벌원마켓플러스 사전 신청 필요. 정규시간은 서울외환시장 정규시간(09:00~15:30) 기준.",
        "unverified": [
          "KB스타클럽 등급별 우대율(VIP·VVIP 온라인 기본 50% 할인 등)은 등급 확인 필요."
        ]
      },
      "monthly_subscription_krw": {
        "base": 0,
        "event": 0
      },
      "notes": "미국주식 매도 제비용 0.00206% 또는 $0.01 중 큰 금액. NXT 체결 시 KRX보다 0.001% 낮음.",
      "sources": [
        {
          "label": "KB증권 공식 블로그 국내주식 매매 비용 (2026-12-18)",
          "url": "https://blog.kbsec.com/%ea%b5%ad%eb%82%b4%ec%a3%bc%ec%8b%9d/%eb%a7%a4%eb%a7%a4-%ec%88%98%ec%88%98%eb%a3%8c-%ec%a6%9d%ea%b6%8c%ea%b1%b0%eb%9e%98%ec%84%b8-%ea%b3%84%ec%82%b0/",
          "checked_on": "2026-12-26"
        },
        {
          "label": "KB증권 공식 블로그 해외주식 시작하기 (2026-12-23)",
          "url": "https://blog.kbsec.com/%ed%95%b4%ec%99%b8%ec%a3%bc%ec%8b%9d/%ea%b3%84%ec%a2%8c-%ea%b0%9c%ec%84%a4-%ec%b2%ab-%ec%a3%bc%eb%ac%b8-%ec%88%9c%ec%84%9c/",
          "checked_on": "2026-12-26"
        },
        {
          "label": "카카오뱅크 KB증권 제휴 계좌 안내",
          "url": "https://www.kakaobank.com/products/KBStockAccount",
          "checked_on": "2026-12-26"
        },
        {
          "label": "KB증권 웰컴 M-able 평생 수수료 이벤트 페이지",
          "url": "https://welcomemable.kbsec.com/",
          "checked_on": "2026-12-26"
        }
      ]
    },
    {
      "id": "mirae",
      "name": "미래에셋증권 다이렉트",
      "short": "미래에셋",
      "app": "M-STOCK",
      "in_calculator": true,
      "tone": "#f06a00",
      "official_urls": [
        {
          "label": "미래에셋증권 매매수수료 안내 (공식)",
          "url": "https://securities.miraeasset.com/public/mw/guide/html/20191119095045.html"
        },
        {
          "label": "미래에셋증권 다이렉트 우대 이벤트 (공식)",
          "url": "https://securities.miraeasset.com/hki/hki7000/v05.do?cs_ecis_id=202606003&strEnd=S"
        },
        {
          "label": "미래에셋증권 다이렉트 계좌 안내 (공식)",
          "url": "https://digital.securities.miraeasset.com/ptry/"
        }
      ],
      "domestic": {
        "base": {
          "broker_fee_pct": 0.01,
          "related_fee_pct": 0.0036396,
          "related_fee_included": false,
          "fixed_fee_krw": 0,
          "min_fee_pct": 0
        },
        "event": {
          "broker_fee_pct": 0.0,
          "related_fee_pct": 0.0036396,
          "related_fee_included": false,
          "fixed_fee_krw": 0,
          "min_fee_pct": 0
        },
        "base_summary": "다이렉트 0.010% + 유관기관 0.0036396% = 실부담 0.0136396% (KRX)",
        "event_summary": "신청 다음 날부터 90일 0% → 이후 유관기관 0.0036396% (최초 1년, 거래 시 1년 연장)",
        "event_condition": "비대면 다이렉트 계좌(영업점 선택 시 제외) 대상, 별도 신청 필수, 1인 1계좌. 누적 매매 1조 원 초과 시 0% 종료. 모집 2026-12-31 마감 — 2027년 신규 적용 여부 미확인.",
        "recruit_end": "2026-12-31",
        "benefit_end": "90일 0% → 0.0036396% (거래 시 1년 단위 연장)",
        "recruit_ended_flag": true,
        "unverified": [
          "이벤트 페이지 상단 종료일(2027-03-31)과 본문 계좌 개설 기한(2026-12-31), 카카오뱅크 제휴 안내(2026-12-31 종료)가 서로 달라 불일치 미해소 — 2027년 신규 적용 여부 공식 앱 확인 필요."
        ]
      },
      "us": {
        "base": {
          "fee_pct": 0.25,
          "min_fee_usd": 0
        },
        "event": {
          "fee_pct": 0.07,
          "min_fee_usd": 0
        },
        "base_summary": "0.25% (미국, 온라인)",
        "event_summary": "90일 0% → 이후 0.07% (거래 시 1년 단위 연장)",
        "event_condition": "다이렉트 우대 이벤트 신청 시. 1인 1계좌, 계좌 폐쇄 시 혜택 소멸.",
        "recruit_end": "2026-12-31",
        "benefit_end": "90일 0% → 0.07% (거래 시 연장)",
        "unverified": [
          "다이렉트 우대 이벤트 신청 가능 기간의 본문·카카오뱅크 제휴 안내(2026-12-31)와 상단 종료일(2027-03-31) 불일치 미해소 — 앱 확인 필요."
        ]
      },
      "fx": {
        "base": {
          "mode": "krw_per_usd",
          "regular": {
            "buy": 5,
            "sell": 5
          },
          "offhours": {
            "buy": 5,
            "sell": 5
          }
        },
        "event": {
          "mode": "krw_per_usd",
          "regular": {
            "buy": 1,
            "sell": 1
          },
          "offhours": {
            "buy": 1,
            "sell": 1
          }
        },
        "base_summary": "표준 환전수수료 1달러당 5원",
        "event_summary": "다이렉트 우대 1달러당 1원 (원화→달러·달러→원화)",
        "condition": "다이렉트 우대 이벤트 신청 계좌 대상. 이벤트 종료 시 표준 5원으로 복귀.",
        "unverified": [
          "2027-01-01 기준 1달러당 1원 우대가 신규 신청 계좌에 적용되는지 공식 앱 확인 필요."
        ]
      },
      "monthly_subscription_krw": {
        "base": 0,
        "event": 0
      },
      "notes": "해외주식 국가별 제비용(미국 매도 SEC Fee 등) 별도. 통합증거금 자동환전 시 적용 환율·시점 확인 필요.",
      "sources": [
        {
          "label": "미래에셋증권 공식 매매수수료 안내",
          "url": "https://securities.miraeasset.com/public/mw/guide/html/20191119095045.html",
          "checked_on": "2026-12-26"
        },
        {
          "label": "미래에셋증권 공식 다이렉트 우대 이벤트",
          "url": "https://securities.miraeasset.com/hki/hki7000/v05.do?cs_ecis_id=202606003&strEnd=S",
          "checked_on": "2026-12-26"
        },
        {
          "label": "economykr 증권사 수수료 비교 2027 (2026-12-05)",
          "url": "https://economykr.com/brokerage-fees-comparison-2027/",
          "checked_on": "2026-12-26"
        },
        {
          "label": "불스토리 미래에셋 M-STOCK 수수료 (2026-08-05 업데이트)",
          "url": "https://bullstory.io/blog/%EB%AF%B8%EB%9E%98%EC%97%90%EC%85%8B-%EC%A6%9D%EA%B6%8C-%EC%95%B1-mstock-%EC%99%84%EC%A0%84-%EC%A0%95%EB%B3%B5-%EA%B3%84%EC%A2%8C-%EA%B0%9C%EC%84%A4%EB%B6%80%ED%84%B0-%ED%95%B4%EC%99%B8%EC%A3%BC%EC%8B%9D-%EC%88%98%EC%88%98%EB%A3%8C%EA%B9%8C%EC%A7%80-2026",
          "checked_on": "2026-12-26"
        }
      ]
    },
    {
      "id": "nh",
      "name": "NH투자증권 나무",
      "short": "NH 나무",
      "app": "나무증권 앱",
      "in_calculator": true,
      "tone": "#00a36c",
      "official_urls": [
        {
          "label": "나무증권 국내주식 수수료 이벤트 (공식)",
          "url": "https://www.mynamuhbegin.com/stock"
        },
        {
          "label": "나무증권 해외주식 수수료 안내 (공식 블로그)",
          "url": "https://www.mynamuhbegin.com/blog/%ed%95%b4%ec%99%b8%ec%a3%bc%ec%8b%9d-%ec%88%98%ec%88%98%eb%a3%8c-%ec%b4%9d%ec%a0%95%eb%a6%ac-%eb%a7%a4%eb%a7%a4-%ec%88%98%ec%88%98%eb%a3%8c%eb%b6%80%ed%84%b0-%ed%99%98%ec%a0%84-%ec%9a%b0%eb%8c%80"
        },
        {
          "label": "나무증권 국내주식 수수료 구조 (공식 블로그)",
          "url": "https://www.mynamuhbegin.com/blog/%ea%b5%ad%eb%82%b4%ec%a3%bc%ec%8b%9d-%ec%88%98%ec%88%98%eb%a3%8c-%ea%b1%b0%eb%9e%98%ed%95%a0-%eb%95%8c-%ec%96%bc%eb%a7%88%eb%82%98-%eb%82%98%ea%b0%88%ea%b9%8c-%ea%b5%ac%ec%a1%b0-%eb%b9%84%ea%b5%90/"
        },
        {
          "label": "카카오뱅크 NH투자증권 제휴 계좌 안내 (공식)",
          "url": "https://www.kakaobank.com/products/NHStockAccount"
        }
      ],
      "domestic": {
        "base": {
          "broker_fee_pct": 0.015,
          "related_fee_pct": 0.0,
          "related_fee_included": true,
          "fixed_fee_krw": 0,
          "min_fee_pct": 0
        },
        "event": {
          "broker_fee_pct": 0.0,
          "related_fee_pct": 0.0,
          "related_fee_included": true,
          "fixed_fee_krw": 0,
          "min_fee_pct": 0
        },
        "base_summary": "표준 온라인 0.015% (유관기관 포함) — 온라인 0.01~0.50% 구간별",
        "event_summary": "국내주식 완전 무료 (위탁 + 유관기관 수수료 모두 면제, 24개월)",
        "event_condition": "2026-07-01~12-31 나무 비대면 계좌 개설 신규 고객(개설일로부터 24개월) 또는 휴면 고객(2026-07-01~2028-06-30). 별도 신청 불필요. 1인 1계좌. 신규 고객 모집은 2026-12-31 마감 — 2027년 연장 여부 미확인.",
        "recruit_end": "2026-12-31",
        "benefit_end": "개설일로부터 24개월 (휴면 2028-06-30)",
        "recruit_ended_flag": true,
        "unverified": [
          "이벤트 종료 후 표준 수수료율이 0.015%(카카오뱅크 안내)인지 0.01%(나무 안내)인지 공식 앱 확인 필요.",
          "2026-12-31 마감된 국내주식 신규 고객 우대 이벤트의 2027년 연장 여부는 신정 공휴일 기준 미확인 — 공식 앱 이벤트 화면 확인 필요. 나무 멤버스(월 2,900원, 미국 0.07% + 환전 최대 100%)는 기존 유지."
        ]
      },
      "us": {
        "base": {
          "fee_pct": 0.25,
          "min_fee_usd": 0
        },
        "event": {
          "fee_pct": 0.07,
          "min_fee_usd": 0
        },
        "base_summary": "0.25% (미국, 온라인)",
        "event_summary": "0.07% + 환전 우대 최대 100% (나무 멤버스, 월 2,900원 / 첫 달 무료)",
        "event_condition": "나무 멤버스 유료 구독(월 2,900원). 나무 MTS·HTS·홈페이지 거래 기준. 주식모으기 매수는 0.09%.",
        "recruit_end": null,
        "benefit_end": "구독 유지 기간",
        "unverified": [
          "나무 멤버스 혜택 제외 계좌·매체 여부 확인 필요."
        ]
      },
      "fx": {
        "base": {
          "mode": "percent",
          "spread_pct": 1.0,
          "regular": {
            "buy": 0,
            "sell": 0
          },
          "offhours": {
            "buy": 0,
            "sell": 0
          }
        },
        "event": {
          "mode": "percent",
          "spread_pct": 1.0,
          "regular": {
            "buy": 100,
            "sell": 100
          },
          "offhours": {
            "buy": 100,
            "sell": 100
          }
        },
        "base_summary": "스프레드 1% 기준 등급·금액별 5~80% 우대 (일반 고객 기본 우대 5%)",
        "event_summary": "나무 멤버스 최대 100% 우대 (USD·CNY·JPY·HKD)",
        "condition": "수동 환전은 일 5억 원 또는 4회 초과 시 멤버스 우대 미적용 가능. 원화주문 자동환전은 제한 없이 우대.",
        "unverified": [
          "일반 계좌 기본 환전 우대율은 고객등급·금액별 차등 — 계산기는 보수적으로 0%(스프레드 1%) 가정."
        ]
      },
      "monthly_subscription_krw": {
        "base": 0,
        "event": 2900
      },
      "notes": "미국주식 매도 시 SEC Fee 0.00206%(최소 $0.01) 별도. 주식 모으기 해외주식 수수료 0.09%.",
      "sources": [
        {
          "label": "나무증권 공식 국내주식 수수료 이벤트",
          "url": "https://www.mynamuhbegin.com/stock",
          "checked_on": "2026-12-26"
        },
        {
          "label": "나무증권 공식 해외주식 수수료 안내",
          "url": "https://www.mynamuhbegin.com/blog/%ed%95%b4%ec%99%b8%ec%a3%bc%ec%8b%9d-%ec%88%98%ec%88%98%eb%a3%8c-%ec%b4%9d%ec%a0%95%eb%a6%ac-%eb%a7%a4%eb%a7%a4-%ec%88%98%ec%88%98%eb%a3%8c%eb%b6%80%ed%84%b0-%ed%99%98%ec%a0%84-%ec%9a%b0%eb%8c%80",
          "checked_on": "2026-12-26"
        },
        {
          "label": "카카오뱅크 NH투자증권 제휴 계좌 안내 (표준 수수료)",
          "url": "https://www.kakaobank.com/products/NHStockAccount",
          "checked_on": "2026-12-26"
        },
        {
          "label": "stock.theplace 나무증권 해외주식 수수료 (2026-11-30)",
          "url": "https://stock.theplace.io.kr/namuh-overseas-stock-fees-by-country/",
          "checked_on": "2026-12-26"
        }
      ]
    }
  ],
  "reference_brokers": [
    {
      "id": "meritz",
      "name": "메리츠증권 Super365",
      "short": "메리츠(참고)",
      "app": "SMART",
      "in_calculator": false,
      "tone": "#7a5cff",
      "warning": "무료 혜택 종료(2026-12-31) · 2027-01-01부터 플랜별 유료 요율 적용",
      "official_urls": [
        {
          "label": "메리츠증권 Super365 플랜 안내 (공식 이벤트)",
          "url": "https://moumevent.com/super365plan"
        },
        {
          "label": "메리츠증권 Super365 안내 (공식)",
          "url": "https://home.imeritz.com/mobile/content/super365/super365_guide.html"
        }
      ],
      "domestic": {
        "base": {
          "broker_fee_pct": 0.009,
          "related_fee_pct": 0.0,
          "related_fee_included": true,
          "fixed_fee_krw": 0,
          "min_fee_pct": 0
        },
        "event": {
          "broker_fee_pct": 0.009,
          "related_fee_pct": 0.0,
          "related_fee_included": true,
          "fixed_fee_krw": 0,
          "min_fee_pct": 0
        },
        "base_summary": "2027-01-01부터 플랜 미신청 기본 0.009% (유관기관 포함) — 신용융자 7일 이하 연 5.9%",
        "event_summary": "2027-01-01부터 플랜제 — 미신청 기본 0.009%, CORE 0.004%(월 5천만 원 이하)·PRO·PRIME 0.006~0.004% (유관기관 포함)",
        "event_condition": "플랜 미신청 시 기본 0.009%. CORE는 월 거래 5천만 원 이하 0.004%(초과분 0.009%), PRO는 월 거래 3억 이하 0.006%·10억 초과 0.004%, PRIME은 전월 말 총자산 1억 이하 0.006%·10억 초과 0.004%. 가입비·구독료 없음, 매월 변경 가능. 플랜 사전신청은 2026-12-31 마감.",
        "recruit_end": "2026-12-31",
        "benefit_end": "2027-01-01부터 플랜별 적용",
        "unverified": []
      },
      "us": {
        "base": {
          "fee_pct": 0.07,
          "min_fee_usd": 0
        },
        "event": {
          "fee_pct": 0.07,
          "min_fee_usd": 0
        },
        "base_summary": "2027-01-01부터 플랜 미신청 기본 0.07% (소수점 포함) — CORE 월 5천만 원 이하 0.01%, PRO·PRIME 0.05~0.02%",
        "event_summary": "2027-01-01부터 플랜제 — 미신청 기본 0.07%, CORE 0.01%(월 5천만 원 이하)·PRO·PRIME 0.05~0.02% (소수점 포함)",
        "event_condition": "플랜 미신청 시 0.07%. CORE는 월 거래 5천만 원 이하 0.01%(초과분 0.07%), PRO는 월 거래 3억 이하 0.05%·10억 초과 0.02%, PRIME은 전월 말 총자산 1억 이하 0.05%·10억 초과 0.02%. 2026-12-31까지 무료 혜택은 종료.",
        "recruit_end": "2026-01-04",
        "benefit_end": "2026-12-31 (무료 혜택 종료)",
        "unverified": []
      },
      "fx": {
        "base": {
          "mode": "percent",
          "spread_pct": 1.0,
          "regular": {
            "buy": 90,
            "sell": 90
          },
          "offhours": {
            "buy": 90,
            "sell": 90
          }
        },
        "event": {
          "mode": "percent",
          "spread_pct": 1.0,
          "regular": {
            "buy": 90,
            "sell": 90
          },
          "offhours": {
            "buy": 90,
            "sell": 90
          }
        },
        "base_summary": "2027-01-01부터 플랜 미신청 기본 USD 90% 우대 (CORE 월 500만 원 이하 99%, PRO 월 500만 원 초과 99%, PRIME 90%)",
        "event_summary": "2027-01-01부터 플랜제 — 미신청 기본 90%, CORE(월 500만 원 이하)·PRO(월 500만 원 초과) 99%, PRIME 90%",
        "condition": "2027년 플랜별 환전 우대 적용 기준은 월 원화 환전액·전월 말 총자산. 2026-12-31까지 100% 우대는 종료.",
        "unverified": [
          "PRIME 예수금 자동투자 USD RP 수익률은 출처별 연 2.95% vs 연 3.15%로 차이 — 공식 앱 최신 수익률 확인 필요."
        ]
      },
      "monthly_subscription_krw": {
        "base": 0,
        "event": 0
      },
      "notes": "2027-01-01부터 Super365 플랜제 정식 적용(가입비·구독료 없음, 매월 변경) — 플랜 미신청 시 국내 0.009%(유관기관 포함)·미국 0.07%(소수점 포함)·USD 환전 90% 우대·신용융자 7일 이하 연 5.9%. PRIME은 예수금 자동투자로 원화 발행어음 연 2.75%·USD RP(출처별 2.95%~3.15% 차이) 제공, PRO는 신용융자 7일 이하 연 4.8%. 유관기관 제비용 포함 요율 구조(별도 표기 없음).",
      "sources": [
        {
          "label": "메리츠증권 공식 Super365 플랜 페이지",
          "url": "https://moumevent.com/super365plan",
          "checked_on": "2026-12-26"
        },
        {
          "label": "뉴데일리 메리츠 Super365 무료 종료 (2026-12-22)",
          "url": "https://biz.newdaily.co.kr/site/data/html/2026/12/22/2026122250099.html",
          "checked_on": "2026-12-26"
        },
        {
          "label": "뉴스1 파이낸셜뉴스 플랜형 수수료 도입 (2026-11-12)",
          "url": "https://www.fnnews.com/news/202611120601125451",
          "checked_on": "2026-12-26"
        },
        {
          "label": "pbdfinance 메리츠 Super365 플랜 총정리 (2026-12-05)",
          "url": "https://www.pbdfinance.com/2026/12/super365plan.html",
          "checked_on": "2027-01-01"
        },
        {
          "label": "sateconomy 메리츠 Super365 플랜 보도 (2026-12-04)",
          "url": "https://www.sateconomy.co.kr/news/view/1065597502810850",
          "checked_on": "2027-01-01"
        },
        {
          "label": "폴리뉴스 메리츠 Super365 플랜 도입 (2026-12-04)",
          "url": "https://www.polinews.co.kr/news/articleView.html?idxno=750013",
          "checked_on": "2027-01-01"
        },
        {
          "label": "뉴스핌 메리츠 Super365 플랜 도입 (2026-12-04)",
          "url": "https://www.newspim.com/news/view/20261204000287",
          "checked_on": "2027-01-01"
        }
      ]
    }
  ],
  "sources": [
    {
      "label": "금융감독원·금융투자협회 '증권업계 재산상 이익 제공 기준 강화 방안' 보도 (2026-10-28, 한국경제)",
      "url": "https://www.hankyung.com/article/202610280966i",
      "checked_on": "2026-12-26"
    },
    {
      "label": "금감원·금투협 발표 상세 (라온뉴스, 2026-10-28)",
      "url": "https://www.raonnews.com/news/article.html?no=62275",
      "checked_on": "2027-01-01"
    },
    {
      "label": "매일경제 거래금액 연동 이벤트 금지 (2026-10-28)",
      "url": "https://www.mk.co.kr/news/stock/12188354",
      "checked_on": "2027-01-01"
    },
    {
      "label": "금융소비자 보호에 관한 법률 제22조 (국가법령정보센터)",
      "url": "https://www.law.go.kr/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1031294935",
      "checked_on": "2026-12-26"
    },
    {
      "label": "전자금융거래법 [시행 2026-12-17] [법률 제21205호] (국가법령정보센터)",
      "url": "https://www.law.go.kr/lsInfoP.do?lsiSeq=280277",
      "checked_on": "2026-12-26"
    },
    {
      "label": "금융위원회 전자금융거래법 개정 공포 보도자료 (2025-12-16)",
      "url": "https://fsc.go.kr/po010101/85855",
      "checked_on": "2026-12-26"
    },
    {
      "label": "현명한투자 12월 해외주식 수수료·환전수수료 비교 (2026-12-04)",
      "url": "https://www.wisetuja.com/2026/11/us-stock-fee-event-202611.html",
      "checked_on": "2026-12-26"
    },
    {
      "label": "economykr 증권사 수수료 비교 2027 (2026-12-05)",
      "url": "https://economykr.com/brokerage-fees-comparison-2027/",
      "checked_on": "2026-12-26"
    },
    {
      "label": "brokers-search-engine 국내주식 수수료·유관기관 제비용 (2026-11-14)",
      "url": "https://www.brokers-search-engine.com/stock-fees-2/",
      "checked_on": "2026-12-26"
    },
    {
      "label": "Finzoom 미국주식 환전 수수료·환율 우대 (2026-12-13)",
      "url": "https://finzoom.kr/%eb%af%b8%ea%b5%ad%ec%a3%bc%ec%8b%9d-%ed%99%98%ec%a0%84-%ec%88%98%ec%88%98%eb%a3%8c-%eb%b9%84%ea%b5%90-%eb%b0%8f-%ec%a6%9d%ea%b6%8c%ec%82%ac%eb%b3%84-%ed%99%98%ec%9c%a8-%ec%9a%b0%eb%8c%80-%eb%b0%9b/",
      "checked_on": "2026-12-26"
    },
    {
      "label": "Simple Investment 증권사 환전수수료 비교 (2026-10-17)",
      "url": "https://simpleinvest.co.kr/%ec%a6%9d%ea%b6%8c%ec%82%ac-%ed%99%98%ec%a0%84%ec%88%98%ec%88%98%eb%a3%8c-%eb%b9%84%ea%b5%90/",
      "checked_on": "2026-12-26"
    },
    {
      "label": "sjhome7304 미국주식 수수료·환전우대 비교 (2026-12-19)",
      "url": "https://sjhome7304.tistory.com/139",
      "checked_on": "2026-12-26"
    },
    {
      "label": "stockinvesting.kr 증권사 수수료 비교표 (2026-10-06)",
      "url": "https://stockinvesting.kr/brokers/fee-comparison/",
      "checked_on": "2026-12-26"
    },
    {
      "label": "매일경제 금감원 해외주식 '이벤트 금지령' (2026-10-28)",
      "url": "https://www.mk.co.kr/news/stock/12188644",
      "checked_on": "2027-01-01"
    },
    {
      "label": "한국경제 해외주식 100주 지급 이벤트 내년부터 못한다 (2026-10-28)",
      "url": "https://www.hankyung.com/article/2026102814491",
      "checked_on": "2027-01-01"
    },
    {
      "label": "뉴스핌 증권사 거래금액 연동 이벤트 금지 (2026-10-28)",
      "url": "https://www.newspim.com/news/view/20261028000945",
      "checked_on": "2027-01-01"
    },
    {
      "label": "alzza24 2027 증권사 이벤트 금지·메리츠 Super365 요율 정리 (2026-12-21)",
      "url": "https://alzza24.com/articles/brokerage-trade-event-ban-2027-meritz-super365-fee",
      "checked_on": "2027-01-01"
    },
    {
      "label": "똑재TV 증권사 수수료 비교표 (2027-01-01 기준)",
      "url": "https://ttokjaetv.github.io/trading-fee/",
      "checked_on": "2027-01-01"
    }
  ],
  "unverified": [
    "토스증권: 국내주식 0.015%에 유관기관제비용(0.0036396%)이 포함인지 별도인지 — 앱 수수료 화면 확인 필요(계산기는 '별도' 가정).",
    "키움증권: 국내 신규 고객 수수료 이벤트 모집이 2026-12-25 종료 — 2027년 연장·재개 여부 공식 앱 확인 필요.",
    "키움증권: 2027년 신규 계좌의 해외주식 0.07%+환전 95% 우대 신청 가능 여부, 원화주문 100% 조건 — 앱 확인 필요.",
    "한국투자증권: 환전 우대 80%의 대상 등급·시간대 조건 — 앱 환전 화면 확인 필요.",
    "한국투자증권: 2026-12-31 모집 종료된 뱅키스 신규 고객 수수료 우대 이벤트의 2027년 연장·재개 여부 — 신정 공휴일 기준 미확인, 공식 앱 확인 필요.",
    "한국투자증권: 2027-01-04 시행 '모으기' 매수 0%는 국내 유관기관 제비용·자동환전 수수료와 별개 — 종목·한도 등 적용 조건 앱 확인 필요.",
    "삼성증권: 온라인 표준 수수료는 거래금액 구간·정액 구조(계산기 반영), 모니모 0.07%의 최소수수료·적용 조건 — 앱 확인 필요.",
    "삼성증권: RIA 외화→원화 100% 우대는 2027-01-06 환전분까지 유지(개설 이벤트는 2026-12-31 마감) — 기한·한도 확인 필요.",
    "삼성증권: 2026-12-31 마감된 국내주식 신규 고객 우대 이벤트의 2027년 연장 여부 — 신정 공휴일 기준 미확인, 공식 앱 확인 필요.",
    "KB증권: 기본 요율은 HTS 0.015% vs 모바일 0.12%로 차이가 큼 — 주문 매체 확인 필요.",
    "KB증권: 해외주식 수수료 이벤트(REAL ZERO 등)의 2027년 1월 현재 신청 가능 여부 — 앱 확인 필요.",
    "미래에셋증권: 다이렉트 우대 이벤트 종료일 불일치(상단 2027-03-31 vs 본문·카카오뱅크 제휴 안내 2026-12-31 종료) 미해소 — 2027년 신규 적용 여부 공식 앱 확인 필요.",
    "NH투자증권: 국내주식 이벤트 종료 후 표준요율(0.015% vs 0.01%)과 일반 계좌 환전 기본 우대율(등급·금액별) — 앱 확인 필요.",
    "NH투자증권: 2026-12-31 마감된 국내주식 신규 고객 우대 이벤트의 2027년 연장 여부 — 신정 공휴일 기준 미확인, 공식 앱 확인 필요. 나무 멤버스(월 2,900원, 미국 0.07% + 환전 최대 100%)는 기존 유지.",
    "메리츠증권: PRIME 예수금 자동투자 USD RP 수익률이 출처별 연 2.95% vs 연 3.15%로 차이 — 공식 앱 최신 수익률 확인 필요.",
    "미국주식 매도 시 FINRA TAF(매도 수량 기준)는 2026-10-01~12-31 한시 면제로 안내된 자료가 있음 — 2027년 면제 연장 여부 공식 확인 필요(계산기에 미반영).",
    "SEC Fee 0.00206%는 2026-12 기준 확인값이며 2027년 변동 가능 — 주문 전 앱 예상비용 확인 필요."
  ]
};
