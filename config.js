/*!
 * config.js — 주식메이트 공개 런타임 설정 (비밀값 0개)
 * · 여기에는 service_role key 같은 비밀값을 절대 넣지 않습니다.
 * · SUPABASE_ANON_KEY 는 RLS 로 보호되는 공개 publishable(anon) 키 전용입니다.
 *   (public.alert_subscribers · public.tool_inquiries 는 anon INSERT 만 허용 · SELECT/UPDATE/DELETE 차단)
 * · 이 값을 비우면 "로컬 모드 ($0 · 서버 미연결)"로 동작하며 리드 저장 네트워크 요청을 보내지 않습니다.
 * · 연결 방법은 SUPABASE_SETUP.md 참고.
 */
window.STOCK_HUB_CONFIG = {
  SUPABASE_URL: "https://dwbdyhtclrwuxbwqaltf.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable__UpFxerfbPaOMykbLTsL0w_Kf0_VZ3y",
  MODE: "live"
};
