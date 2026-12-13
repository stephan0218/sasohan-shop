/*
 * 사이트 설정. 여기만 고치면 돼요.
 *
 * 클릭 기록(분석) 켜기 — 둘 중 하나만 고르세요.
 *  - GoatCounter (추천, 무료): https://www.goatcounter.com 에서 사이트를 만들고
 *    analytics: { provider: "goatcounter", goatcounter: "내코드" }
 *    → https://내코드.goatcounter.com 에서 이벤트별 클릭 수를 볼 수 있어요.
 *  - Cloudflare Web Analytics (무료): 방문 수만 집계돼요(버튼별 이벤트는 안 남아요).
 *    analytics: { provider: "cloudflare", cloudflareToken: "토큰" }
 *  - null 이면 아무 데도 안 보내고 브라우저 콘솔에만 찍어요.
 */
window.SASOHAN_CONFIG = {
  analytics: { provider: null, goatcounter: "", cloudflareToken: "" },
  dataUrl: "data/products.json"
};
