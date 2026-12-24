(function () {
  "use strict";

  var cfg = window.SASOHAN_CONFIG || {};
  function pad2(n) { return n < 10 ? "0" + n : String(n); }

  var listEl = document.getElementById("list");
  var form = document.getElementById("search");
  var input = document.getElementById("search-input");
  var clearBtn = document.getElementById("search-clear");
  var msgEl = document.getElementById("search-msg");
  var detailEl = document.getElementById("detail");
  var detailBody = document.getElementById("detail-body");
  var detailClose = document.getElementById("detail-close");
  var detailFoot = document.getElementById("detail-foot");

  var products = [];
  var sections = [];          // [{ id, name, desc, order, products: [번호...] }]
  var searchTimer = null;
  var trackTimer = null;
  var openNo = null;          // 지금 열린 상세 번호
  var openedByPush = false;   // 우리가 history에 #N을 쌓아 열었으면 닫을 때 뒤로가기
  var lastFocus = null;

  // ---------- helpers ----------
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function won(n) {
    return typeof n === "number" ? n.toLocaleString("ko-KR") + '<span class="won">원</span>' : esc(n);
  }
  function hasLink(p) {
    return p.link && p.link !== "TODO" && /^https?:\/\//.test(p.link);
  }
  function ctaLabel(p) {
    if (!hasLink(p)) return "준비 중";
    if (p.type === "groupbuy") return "공동구매";
    return "구매하기";
  }
  // 버튼을 누르면 어디로 가는지 알리는 출처 표기
  function sourceNote(p) {
    if (p.type === "groupbuy") return "공동구매 페이지로 이동";
    if (p.type === "pb") return "SASOHAN 자체 상품";
    return "쿠팡 판매 상품";
  }
  // 가격대 배지는 가격에서 자동으로 붙여요
  function priceBand(n) {
    if (typeof n !== "number") return "";
    if (n < 10000) return "1만 원 이하";
    if (n < 20000) return "1만 원대";
    return "";
  }
  function badgesHtml(p) {
    var list = (p.badges || []).slice(0, 2);
    var band = priceBand(p.price);
    if (band) list.push(band);
    if (!list.length) return "";
    return '<ul class="trust">' + list.map(function (b) { return "<li>" + esc(b) + "</li>"; }).join("") + "</ul>";
  }
  // 릴스는 번호(no)로, 번호 없는 카드뉴스는 id(card-…)로 가리켜요
  function keyOf(p) { return typeof p.no === "number" ? p.no : p.id; }
  function isNumbered(p) { return typeof p.no === "number"; }
  function findByKey(k) {
    for (var i = 0; i < products.length; i++) if (keyOf(products[i]) === k) return products[i];
    return null;
  }
  // 번호 검색·#번호는 릴스만
  function findByNo(no) {
    for (var i = 0; i < products.length; i++) if (isNumbered(products[i]) && products[i].no === no) return products[i];
    return null;
  }
  function parseNo(v) {
    var m = String(v || "").match(/\d+/);
    return m ? parseInt(m[0], 10) : null;
  }
  // #12 → 12, #card-pungji → "card-pungji"
  function parseKey(v) {
    var s = String(v || "").replace(/^#/, "");
    try { s = decodeURIComponent(s); } catch (e) {}
    if (s && !/^\d+$/.test(s) && findByKey(s)) return s;
    return parseNo(s);
  }
  function attrKey(el, name) {
    var v = el.getAttribute(name || "data-key");
    return /^\d+$/.test(v) ? parseInt(v, 10) : v;
  }
  function noLabel(p) { return isNumbered(p) ? "NO. " + pad2(p.no) : "카드뉴스"; }

  // ---------- render ----------
  function hasPrice(p) { return typeof p.price === "number" && p.price > 0; }
  // 정확한 가격을 모르면 priceText("5천 원대")로
  function hasPriceText(p) { return hasPrice(p) || !!p.priceText; }
  function priceHtml(p) { return hasPrice(p) ? won(p.price) : esc(p.priceText || ""); }
  function tipsList(p) {
    if (Array.isArray(p.tip)) return p.tip.filter(Boolean);
    return p.tip ? [p.tip] : [];
  }

  function mediaHtml(p, cls, badge) {
    // 사진 칸은 인스타 그리드와 같은 3:4. 9:16 릴스 커버는 위아래가 잘리니 훅 문구가 걸리면 imagePosition으로 맞춰요
    var pos = p.imagePosition ? ' style="object-position:' + esc(p.imagePosition) + '"' : "";
    return (
      '<div class="' + cls + (p.image ? " has-image" : " is-empty") + '">' +
        '<div class="placeholder" aria-hidden="true"><span class="placeholder-mark">SASOHAN</span></div>' +
        (badge ? '<span class="no-badge' + (isNumbered(p) ? "" : " is-card") + '">' + noLabel(p) + "</span>" : "") +
        (p.image
          ? '<img src="' + esc(p.image) + '" alt="' + esc(p.title) + '" loading="lazy" decoding="async"' + pos + ' onerror="this.parentNode.classList.remove(\'has-image\');this.parentNode.classList.add(\'is-empty\');this.remove()">'
          : "") +
      "</div>"
    );
  }

  // NO. 07 · 주방 / 카드뉴스 · 창문
  function labelText(p) {
    return noLabel(p) + " · " + p.space;
  }

  // 구매 알약 버튼: 그리드·상세 공통. 링크가 없으면 비활성 "준비 중"
  function buyHtml(p, source) {
    return hasLink(p)
      ? '<a class="buy-btn" href="' + esc(p.link) + '" target="_blank" rel="sponsored nofollow noopener" data-key="' + keyOf(p) + '" data-source="' + source + '" aria-label="' + esc(p.title) + " " + ctaLabel(p) + " (" + sourceNote(p) + ', 새 탭)">' + ctaLabel(p) + "</a>"
      : '<span class="buy-btn" aria-disabled="true">' + ctaLabel(p) + "</span>";
  }

  // 목록 카드: 사진(번호 배지) → 상품명(2줄 고정) → 가격 → [구매하기]
  // 카드 어디를 눌러도 상세가 열려요(상품명 링크를 카드 전체로 늘림). 구매하기만 바로 쿠팡으로
  function tileHtml(p, withId) {
    return (
      '<article class="tile"' + (withId === false ? "" : ' id="no-' + keyOf(p) + '"') + ' data-key="' + keyOf(p) + '">' +
        mediaHtml(p, "tile-media", true) +
        '<div class="tile-body">' +
          '<h3 class="tile-title"><a class="tile-link" href="#' + keyOf(p) + '" data-key="' + keyOf(p) + '">' + esc(p.title) + "</a></h3>" +
          '<p class="tile-price' + (hasPriceText(p) ? "" : " is-empty") + '">' + (hasPriceText(p) ? priceHtml(p) : "&nbsp;") + "</p>" +
          buyHtml(p, "grid") +
        "</div>" +
      "</article>"
    );
  }

  // 상세: 큰 카드 내용 전부
  function detailHtml(p) {
    var name = [p.brand, p.title].filter(Boolean).join(" ") + (p.option ? " · " + p.option : "");
    return (
      mediaHtml(p, "detail-media") +
      '<div class="detail-text">' +
        '<p class="detail-label">' + esc(labelText(p)) + "</p>" +
        '<h2 class="detail-title" id="detail-title">' + esc(p.title) + "</h2>" +
        '<p class="problem">' + esc(p.problem) + "</p>" +
        '<p class="solution">' + esc(p.solution) + "</p>" +
        badgesHtml(p) +
        sizeGuideHtml(p) +
        tipHtml(p) +
        '<p class="product-name">' + esc(name) + "</p>" +
        altHtml(p) +
        (p.imageNote ? '<p class="image-note">' + esc(p.imageNote) + "</p>" : "") +
        relatedHtml(p) +
      "</div>"
    );
  }
  // 다른 선택지: 상세에만 작은 글자 링크로. 그리드 구매하기는 대표 링크만
  function altHtml(p) {
    var alts = (p.alternatives || []).filter(function (a) { return a && /^https?:\/\//.test(a.link || ""); });
    if (!alts.length) return "";
    return '<ul class="alt-list">' + alts.map(function (a, i) {
      return '<li><a class="alt-link" href="' + esc(a.link) + '" target="_blank" rel="sponsored nofollow noopener" data-key="' + keyOf(p) + '" data-source="detail" data-variant="alt-' + (i + 1) + '">' +
        '<span class="alt-kicker">다른 선택지 보기</span> ' + esc(a.label) + '<span aria-hidden="true">&nbsp;›</span></a></li>';
    }).join("") + "</ul>";
  }
  function tipHtml(p) {
    var tips = tipsList(p);
    if (!tips.length) return "";
    return '<div class="tip"><p class="section-title">후기에서 건진 팁</p><ul>' +
      tips.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul></div>";
  }
  // "사기 전에 재보세요" 같은 치수 표
  function sizeGuideHtml(p) {
    var g = p.sizeGuide;
    if (!g || !g.rows || !g.rows.length) return "";
    return '<div class="size-guide"><p class="section-title">' + esc(g.title || "사기 전에 재보세요") + "</p>" +
      '<table><tbody>' + g.rows.map(function (r) {
        return '<tr><th scope="row">' + esc(r[0]) + "</th><td>" + esc(r[1]) + "</td></tr>";
      }).join("") + "</tbody></table></div>";
  }
  // 상세 하단 고정: 가격 + 버튼 (스크롤해도 늘 보이게)
  function detailFootHtml(p) {
    return (
      '<div class="foot-price">' +
        (hasPriceText(p) ? '<p class="price">' + priceHtml(p) + "</p>" : "") +
      "</div>" +
      buyHtml(p, "detail")
    );
  }

  // ---------- 섹션: 방금 올라온 편 + 큐레이션 ----------
  var LATEST_COUNT = 3;
  var RELATED_COUNT = 3;

  // 살 수 있는 것 먼저, "준비 중"은 뒤로. 그 안에서는 넘겨받은 순서 그대로(sort가 안정적이라)
  function buyableFirst(list) {
    return list.slice().sort(function (a, b) { return (hasLink(b) ? 1 : 0) - (hasLink(a) ? 1 : 0); });
  }
  function sectionProducts(s) {
    return buyableFirst((s.products || []).map(findByKey).filter(Boolean));
  }
  // 업로드 최신순: date 최신 → 같은 날이면 dayOrder 큰 것(없으면 0) → 번호 큰 것. 링크가 아직 없어도 최신 3개를 그대로("준비 중"으로). 카드뉴스는 빼요
  function latestProducts() {
    var byNew = products.filter(isNumbered).sort(function (a, b) {
      var da = a.date || "", db = b.date || "";
      if (da !== db) return da < db ? 1 : -1;
      return (b.dayOrder || 0) - (a.dayOrder || 0) || b.no - a.no;
    });
    return byNew.slice(0, LATEST_COUNT);
  }
  function sectionsOf(no) {
    return sections.filter(function (s) { return (s.products || []).indexOf(no) >= 0; });
  }

  // 한 상품이 여러 섹션에 나와도 id="no-N"은 처음 나온 타일에만 붙여요
  function sectionHtml(s, items, seen, cls) {
    return (
      '<section class="sit' + (cls ? " " + cls : "") + '" id="sec-wrap-' + esc(s.id) + '" data-sec="' + esc(s.id) + '" aria-labelledby="sec-' + esc(s.id) + '">' +
        '<div class="sit-head">' +
          '<h2 class="sit-title" id="sec-' + esc(s.id) + '">' + esc(s.name) + "</h2>" +
          (s.desc ? '<p class="sit-desc">' + esc(s.desc) + "</p>" : "") +
        "</div>" +
        '<div class="sit-row is-scroll">' +
          items.map(function (p) {
            var first = !seen[keyOf(p)];
            seen[keyOf(p)] = true;
            return tileHtml(p, first);
          }).join("") +
        "</div>" +
      "</section>"
    );
  }

  // ---------- 섹션 이동 탭 ----------
  var tabsEl = document.getElementById("tabs");
  var tabsRow = document.getElementById("tabs-row");
  var tabObserver = null;
  var tabLockUntil = 0;   // 탭을 눌러 부드럽게 스크롤하는 동안엔 관찰 결과로 선택을 바꾸지 않아요

  function setActiveTab(id) {
    var active = null;
    tabsRow.querySelectorAll(".tab").forEach(function (b) {
      var on = b.getAttribute("data-sec") === id;
      if (on) { b.setAttribute("aria-current", "true"); active = b; } else b.removeAttribute("aria-current");
    });
    // 선택된 탭이 탭 줄 밖이면 가로로만 밀어서 보이게(페이지는 안 움직이게)
    if (active) {
      var l = active.offsetLeft - tabsRow.offsetLeft, r = l + active.offsetWidth;
      if (l < tabsRow.scrollLeft + 16) tabsRow.scrollTo({ left: Math.max(0, l - 16), behavior: "smooth" });
      else if (r > tabsRow.scrollLeft + tabsRow.clientWidth - 16) tabsRow.scrollTo({ left: r - tabsRow.clientWidth + 16, behavior: "smooth" });
    }
  }

  // tabs: [{ id, label }] 화면에 그려진 섹션 순서대로
  function renderTabs(tabs) {
    if (tabObserver) tabObserver.disconnect();
    if (!tabs.length) { tabsEl.hidden = true; return; }
    tabsRow.innerHTML = tabs.map(function (t) {
      return '<button type="button" class="tab" data-sec="' + esc(t.id) + '" aria-controls="sec-wrap-' + esc(t.id) + '">' + esc(t.label) + "</button>";
    }).join("");
    tabsEl.hidden = false;
    setActiveTab(tabs[0].id);
    if (!("IntersectionObserver" in window)) return;
    var visible = {};
    var navH = document.querySelector(".nav").offsetHeight + tabsEl.offsetHeight;
    tabObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { visible[e.target.getAttribute("data-sec")] = e.isIntersecting; });
      if (Date.now() < tabLockUntil) return;
      // 헤더·탭 바로 아래 띠에 걸린 섹션 중 맨 위 것
      for (var i = 0; i < tabs.length; i++) if (visible[tabs[i].id]) { setActiveTab(tabs[i].id); return; }
    }, { rootMargin: "-" + (navH + 8) + "px 0px -55% 0px", threshold: 0 });
    tabs.forEach(function (t) {
      var sec = document.getElementById("sec-wrap-" + t.id);
      if (sec) tabObserver.observe(sec);
    });
  }

  tabsRow.addEventListener("click", function (e) {
    var b = e.target.closest(".tab");
    if (!b) return;
    var id = b.getAttribute("data-sec");
    var sec = document.getElementById("sec-wrap-" + id);
    if (!sec) return;
    track("tab_click", { id: id });
    setActiveTab(id);
    tabLockUntil = Date.now() + 900;
    var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    sec.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  });

  function renderList() {
    var seen = {};
    var tabs = [];
    var latest = latestProducts();
    var html = "";
    if (latest.length) {
      html += sectionHtml({ id: "latest", name: "방금 올라온 편", desc: "릴스에서 방금 본 그 상품, 여기 있어요." }, latest, seen, "is-latest");
      tabs.push({ id: "latest", label: "방금 올라온 편" });
    }
    // 방금 올라온 편에 나온 상품은 아래 섹션에서 빼요(첫 화면에 같은 상품이 두 번 나오지 않게). 비는 섹션은 숨겨요
    var shown = {};
    latest.forEach(function (p) { shown[keyOf(p)] = true; });
    function notShown(p) { return !shown[keyOf(p)]; }
    html += sections.map(function (s) {
      var items = sectionProducts(s).filter(notShown);
      if (!items.length) return "";   // 상품이 없는 섹션은 탭도 숨겨요
      tabs.push({ id: s.id, label: s.tab || s.name });
      return sectionHtml(s, items, seen);
    }).join("");
    // 어느 섹션에도 안 묶인 상품은 맨 뒤 "그 밖의 해결템"으로
    var rest = products.filter(function (p) { return !sectionsOf(keyOf(p)).length; }).filter(notShown);
    if (rest.length) {
      html += sectionHtml({ id: "etc", name: "그 밖의 해결템", desc: "" }, rest, seen);
      tabs.push({ id: "etc", label: "그 밖의" });
    }
    listEl.innerHTML = products.length ? html : '<p class="empty">해결템을 준비 중이에요.</p>';
    renderTabs(products.length ? tabs : []);
    if (openNo != null) markTile(openNo);
  }

  // 같이 많이 보는 것: 같은 섹션의 다른 상품(구매 가능 우선), 모자라면 다른 섹션에서 채워요
  function relatedProducts(p) {
    var picked = [], seen = {};
    seen[keyOf(p)] = true;
    function add(list) {
      list.forEach(function (q) {
        if (picked.length < RELATED_COUNT && !seen[keyOf(q)]) { seen[keyOf(q)] = true; picked.push(q); }
      });
    }
    var own = [];
    sectionsOf(keyOf(p)).forEach(function (s) { own = own.concat(sectionProducts(s)); });
    add(buyableFirst(own));
    if (picked.length < RELATED_COUNT) {
      var others = [];
      sections.forEach(function (s) { others = others.concat(sectionProducts(s)); });
      add(buyableFirst(others.length ? others : products));
    }
    return picked;
  }
  function relatedHtml(p) {
    var list = relatedProducts(p);
    if (!list.length) return "";
    return '<div class="related"><p class="section-title">같이 많이 보는 것</p><ul class="related-list">' +
      list.map(function (q) {
        return '<li><a class="related-item" href="#' + keyOf(q) + '" data-from="' + keyOf(p) + '" data-to="' + keyOf(q) + '">' +
          mediaHtml(q, "related-media") +
          '<span class="related-label">' + noLabel(q) + "</span>" +
          '<span class="related-title">' + esc(q.title) + "</span>" +
          '<span class="related-price">' + (hasPriceText(q) ? priceHtml(q) : hasLink(q) ? "&nbsp;" : "준비 중") + "</span>" +
        "</a></li>";
      }).join("") + "</ul></div>";
  }

  // ---------- detail sheet ----------
  function urlWithHash(no) {
    var search = location.search.replace(/([?&])no=\d+&?/, "$1").replace(/[?&]$/, "");
    return location.pathname + search + (no != null ? "#" + no : "");
  }

  function markTile(no) {
    listEl.querySelectorAll(".tile.is-target").forEach(function (t) { t.classList.remove("is-target"); });
    var tiles = listEl.querySelectorAll('.tile[data-key="' + no + '"]');
    tiles.forEach(function (t) { t.classList.add("is-target"); });
    return tiles[0] || null;
  }

  function notFound(no) {
    var max = products.filter(isNumbered).reduce(function (m, p) { return Math.max(m, p.no); }, 0);
    msgEl.textContent = no + "번은 아직 없어요. 1~" + max + "번까지 있어요.";
  }

  // no: 번호 또는 카드뉴스 id. opts.source: tile | search | deeplink | hash | related, opts.push: history에 #N 쌓기
  function openDetail(no, opts) {
    opts = opts || {};
    var p = findByKey(no);
    if (!p) { notFound(no); return false; }
    msgEl.textContent = "";
    var tile = markTile(no);
    // 가로로 넘기는 줄 안에 있으면 그 줄도 타일이 보이게 같이 밀어요
    if (tile) tile.scrollIntoView({ block: "center", inline: "center" });

    if (opts.push) {
      try { history.pushState({ detail: no }, "", urlWithHash(no)); openedByPush = true; } catch (e) {}
    } else if (opts.replace) {
      try { history.replaceState(null, "", urlWithHash(no)); } catch (e) {}
    }

    if (openNo == null) lastFocus = document.activeElement;
    openNo = no;
    detailBody.innerHTML = detailHtml(p);
    detailFoot.innerHTML = detailFootHtml(p);
    detailBody.scrollTop = 0;
    detailEl.hidden = false;
    document.documentElement.classList.add("is-locked");
    requestAnimationFrame(function () { detailEl.classList.add("is-open"); });
    detailEl.querySelector(".sheet").focus({ preventScroll: true });
    track("detail_open", { no: keyOf(p), space: p.space, source: opts.source || "hash" });
    return true;
  }

  function hideDetail() {
    if (openNo == null) return;
    openNo = null;
    openedByPush = false;
    detailEl.classList.remove("is-open");
    detailEl.hidden = true;
    detailBody.innerHTML = "";
    detailFoot.innerHTML = "";
    document.documentElement.classList.remove("is-locked");
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }

  // 닫기 버튼·바깥 탭·Esc
  function closeDetail() {
    if (openNo == null) return;
    if (openedByPush) {
      history.back();          // hashchange에서 hideDetail
    } else {
      try { history.replaceState(null, "", urlWithHash(null)); } catch (e) {}
      hideDetail();
    }
  }

  detailClose.addEventListener("click", closeDetail);
  detailEl.addEventListener("click", function (e) {
    if (e.target === detailEl || e.target.hasAttribute("data-close")) { closeDetail(); return; }
    var rel = e.target.closest("a.related-item");
    if (rel) {
      e.preventDefault();
      var from = attrKey(rel, "data-from"), to = attrKey(rel, "data-to");
      track("related_click", { from: from, to: to });
      // 시트는 열린 채로 내용만 바꿔요. 주소는 #to로 바꾸고(쌓지 않음), 닫으면 처음처럼 돌아가요
      openDetail(to, { source: "related", replace: true });
      return;
    }
    var a = e.target.closest("a.buy-btn, a.alt-link");
    if (a) trackBuy(a);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && openNo != null) closeDetail();
    // 시트 안에서만 Tab이 돌게
    if (e.key === "Tab" && openNo != null) {
      var f = detailEl.querySelectorAll('button, a[href], [tabindex]:not([tabindex="-1"])');
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  // 뒤로가기·앞으로가기·주소창 #N
  window.addEventListener("hashchange", function () {
    var no = parseKey(location.hash);
    if (no == null) { hideDetail(); return; }
    if (no === openNo) return;
    var wasPush = openedByPush;
    if (openDetail(no, { source: "hash" })) openedByPush = wasPush;
  });

  // ---------- search ----------
  // 이 숫자로 시작하는 더 긴 번호가 없으면 바로 열어도 돼요(9편까지면 한 자리로 바로)
  function isUnambiguous(digits) {
    return !products.filter(isNumbered).some(function (p) { var s = String(p.no); return s.length > digits.length && s.indexOf(digits) === 0; });
  }

  function searchOpen(no) {
    clearTimeout(searchTimer);
    clearTimeout(trackTimer);
    var found = !!findByNo(no);
    var p = findByNo(no);
    track("search", { no: no, found: found, space: p ? p.space : "" });
    if (found) {
      input.blur();
      if (openNo !== no) openDetail(no, { source: "search", push: openNo == null, replace: openNo != null });
    } else {
      notFound(no);
    }
  }

  function onSearchInput() {
    var digits = input.value.replace(/\D/g, "");
    if (digits !== input.value) input.value = digits;
    clearBtn.hidden = !digits;
    clearTimeout(searchTimer);
    clearTimeout(trackTimer);
    msgEl.textContent = "";
    if (!digits) return;
    var no = parseInt(digits, 10);
    // 타이핑 도중(1 → 12) 엉뚱한 편이 열리지 않게, 애매하면 입력이 멈춘 뒤에 열어요
    searchTimer = setTimeout(function () { searchOpen(no); }, isUnambiguous(digits) ? 250 : 900);
  }

  input.addEventListener("input", onSearchInput);
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var no = parseNo(input.value);
    if (no != null) searchOpen(no);
  });
  clearBtn.addEventListener("click", function () {
    input.value = "";
    onSearchInput();
    input.focus();
    markTile(-1);
  });

  // 구매 클릭: 그리드(source=grid)와 상세(source=detail), 대표(variant=main)와 다른 선택지(alt-N)를 나눠 기록. 이동은 링크 기본 동작(새 탭)
  function trackBuy(a) {
    var p = findByKey(attrKey(a));
    if (p) track("buy_click", { no: keyOf(p), space: p.space, source: a.getAttribute("data-source"), variant: a.getAttribute("data-variant") || "main", type: p.type, channel: p.channel });
  }

  listEl.addEventListener("click", function (e) {
    var buy = e.target.closest("a.buy-btn");
    if (buy) { trackBuy(buy); return; }
    var link = e.target.closest("a.tile-link");
    if (!link) return;
    e.preventDefault();
    openDetail(attrKey(link), { source: "tile", push: true });
  });

  // ---------- boot ----------
  function initialNo() {
    var q = new URLSearchParams(location.search).get("no");
    return parseNo(q) != null ? parseNo(q) : parseKey(location.hash);
  }

  fetch(cfg.dataUrl || "data/products.json", { cache: "no-cache" })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (data) {
      // products.json: { sections: [...], products: [...] }. 예전 배열 형식도 읽어요
      var list = Array.isArray(data) ? data : (data.products || []);
      sections = (Array.isArray(data) ? [] : (data.sections || [])).slice()
        .sort(function (a, b) { return (a.order || 99) - (b.order || 99); });
      // 릴스는 번호 큰 순, 번호 없는 카드뉴스는 뒤로
      products = list.slice().sort(function (a, b) {
        return (isNumbered(b) ? 1 : 0) - (isNumbered(a) ? 1 : 0) || (b.no || 0) - (a.no || 0);
      });
      renderList();
      var no = initialNo();
      if (no != null) {
        if (typeof no === "number") { input.value = String(no); clearBtn.hidden = false; }
        // ?no=3 도 #3 으로 바꿔 상세를 열어요
        // 뒤로가기로 시트가 닫히게: 기본 주소를 먼저 두고 그 위에 #N을 쌓아요
        if (findByKey(no)) {
          try { history.replaceState(null, "", urlWithHash(null)); } catch (e) {}
          openDetail(no, { source: "deeplink", push: true });
        } else {
          notFound(no);
        }
      }
    })
    .catch(function () {
      listEl.innerHTML = '<p class="empty">목록을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.</p>';
    });
})();
