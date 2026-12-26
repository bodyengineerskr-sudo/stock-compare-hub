/*!
 * config.js — 주식비용 비교허브 공개 런타임 설정 (비밀값 0개)
 * · 여기에는 service_role key 같은 비밀값을 절대 넣지 않습니다.
 * · SUPABASE_ANON_KEY 는 RLS 로 보호되는 공개 anon 키 전용입니다.
 * · 비워 두면 "로컬 모드 ($0 · 서버 미연결)"로 동작하며 네트워크 요청을 전혀 보내지 않습니다.
 * · 연결 방법은 SUPABASE_SETUP.md 참고 (무료 티어 Supabase 프로젝트 생성 5분).
 */
window.STOCK_HUB_CONFIG = {
  SUPABASE_URL: "",      // 예: "https://<project-ref>.supabase.co"
  SUPABASE_ANON_KEY: "", // Supabase Dashboard → Project Settings → API → anon public key
  MODE: "local"          // "local" | "live"  (URL·ANON_KEY 를 채우고 "live" 로 바꾸면 연결)
};
