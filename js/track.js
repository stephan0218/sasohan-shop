/*
 * track(name, props): 클릭·검색·필터 기록을 한곳으로 모아요.
 * 기본은 console 출력만. config.js의 analytics.provider로 무료 분석 도구를 켜요.
 */
(function () {
  var cfg = (window.SASOHAN_CONFIG && window.SASOHAN_CONFIG.analytics) || {};
  var provider = cfg.provider;

  function loadScript(src, attrs) {
    var s = document.createElement("script");
    s.async = true;
    s.src = src;
    Object.keys(attrs || {}).forEach(function (k) { s.setAttribute(k, attrs[k]); });
    document.head.appendChild(s);
  }

  if (provider === "goatcounter" && cfg.goatcounter) {
    loadScript("https://gc.zgo.at/count.js", {
      "data-goatcounter": "https://" + cfg.goatcounter + ".goatcounter.com/count"
    });
  } else if (provider === "cloudflare" && cfg.cloudflareToken) {
    loadScript("https://static.cloudflareinsights.com/beacon.min.js", {
      "data-cf-beacon": JSON.stringify({ token: cfg.cloudflareToken })
    });
  }

  // GoatCounter 이벤트 경로: name/key=value/... (대시보드에서 바로 묶어 보기 쉽게)
  function toPath(name, props) {
    var parts = [name];
    Object.keys(props || {}).forEach(function (k) {
      var v = props[k];
      if (v === undefined || v === null || v === "") return;
      parts.push(k + "=" + String(v));
    });
    return parts.join("/");
  }

  window.track = function track(name, props) {
    props = props || {};
    try { console.log("[track]", name, props); } catch (e) {}
    if (provider === "goatcounter" && window.goatcounter && window.goatcounter.count) {
      try {
        window.goatcounter.count({ path: toPath(name, props), title: name, event: true });
      } catch (e) {}
    }
    // Cloudflare Web Analytics는 사용자 정의 이벤트를 받지 않아요(방문 수만).
  };
})();
