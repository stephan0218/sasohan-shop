(function () {
  "use strict";

  var cfg = window.SASOHAN_CONFIG || {};
  var SPACE_ORDER = ["주방", "욕실", "현관", "옷장", "거실", "다용도실", "침실", "베란다", "창문"];
  var ALL = "전체";

  // 공간 영문 라벨 (작은 대문자 라벨용)
  var SPACE_EN = {
    "전체": "ALL", "주방": "KITCHEN", "욕실": "BATHROOM", "현관": "ENTRANCE", "옷장": "CLOSET",
    "거실": "LIVING", "다용도실": "UTILITY", "침실": "BEDROOM", "베란다": "BALCONY", "창문": "WINDOW"
  };
  function spaceEn(space) { return SPACE_EN[space] || String(space || "").toUpperCase(); }
  function pad2(n) { return n < 10 ? "0" + n : String(n); }

  var listEl = document.getElementById("list");
  var chipsEl = document.getElementById("chips");
  var form = document.getElementById("search");
  var input = document.getElementById("search-input");
  var clearBtn = document.getElementById("search-clear");
  var msgEl = document.getElementById("search-msg");
  var detailEl = document.getElementById("detail");
  var detailBody = document.getElementById("detail-body");
  var detailClose = document.getElementById("detail-close");
  var detailFoot = document.getElementById("detail-foot");

  var products = [];
  var currentSpace = ALL;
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
  function findByNo(no) {
    for (var i = 0; i < products.length; i++) if (products[i].no === no) return products[i];
    return null;
  }
  function parseNo(v) {
    var m = String(v || "").match(/\d+/);
    return m ? parseInt(m[0], 10) : null;
  }

  // ---------- render ----------
  function hasPrice(p) { return typeof p.price === "number" && p.price > 0; }
  function tipsList(p) {
    if (Array.isArray(p.tip)) return p.tip.filter(Boolean);
    return p.tip ? [p.tip] : [];
  }

  function mediaHtml(p, cls) {
    // 썸네일이 9:16·3:4라 목록 4:5에서 잘려요. 흰 원형 링(문제 부위)이 보이게 위쪽 35% 기준으로 맞춰요
    var focus = p.focus || "50% 35%";
    return (
      '<div class="' + cls + (p.image ? " has-image" : " is-empty") + '">' +
        '<div class="placeholder" aria-hidden="true">' +
          '<span class="placeholder-mark">SASOHAN</span>' +
          '<span class="placeholder-no">NO. ' + pad2(p.no) + "</span>" +
        "</div>" +
        (p.image
          ? '<img src="' + esc(p.image) + '" alt="' + esc(p.title) + '" loading="lazy" decoding="async" style="object-position:' + esc(focus) + '" onerror="this.parentNode.classList.remove(\'has-image\');this.parentNode.classList.add(\'is-empty\');this.remove()">'
          : "") +
      "</div>"
    );
  }

  // NO. 07 · 주방 (· 카드뉴스)
  function labelText(p) {
    return "NO. " + pad2(p.no) + " · " + p.space + (p.format === "cardnews" ? " · 카드뉴스" : "");
  }

  // 구매 알약 버튼: 그리드·상세 공통. 링크가 없으면 비활성 "준비 중"
  function buyHtml(p, source) {
    return hasLink(p)
      ? '<a class="buy-btn" href="' + esc(p.link) + '" target="_blank" rel="sponsored nofollow noopener" data-no="' + p.no + '" data-source="' + source + '" aria-label="' + esc(p.title) + " " + ctaLabel(p) + " (" + sourceNote(p) + ', 새 탭)">' + ctaLabel(p) + "</a>"
      : '<span class="buy-btn" aria-disabled="true">' + ctaLabel(p) + "</span>";
  }

  // 목록 타일: 이미지 → 라벨 → 제목 → 한 줄 설명 → 가격 → [구매하기] [자세히 보기 ›] → 출처
  function tileHtml(p) {
    return (
      '<article class="tile" id="no-' + p.no + '" data-no="' + p.no + '">' +
        '<a class="tile-link tile-image" href="#' + p.no + '" data-no="' + p.no + '" tabindex="-1" aria-hidden="true">' +
          mediaHtml(p, "tile-media") +
        "</a>" +
        '<p class="tile-label">' + esc(labelText(p)) + "</p>" +
        '<h2 class="tile-title">' + esc(p.title) + "</h2>" +
        '<p class="tile-desc">' + esc(p.problem) + "</p>" +
        '<p class="tile-price">' + (hasPrice(p) ? won(p.price) : "&nbsp;") + "</p>" +
        '<div class="tile-actions">' +
          buyHtml(p, "grid") +
          '<a class="tile-link more-link" href="#' + p.no + '" data-no="' + p.no + '">자세히 보기<span aria-hidden="true">&nbsp;›</span></a>' +
        "</div>" +
        (hasLink(p) ? '<p class="source-note">' + sourceNote(p) + "</p>" : '<p class="source-note">&nbsp;</p>') +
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
      "</div>"
    );
  }
  // 다른 선택지: 상세에만 작은 글자 링크로. 그리드 구매하기는 대표 링크만
  function altHtml(p) {
    var alts = (p.alternatives || []).filter(function (a) { return a && /^https?:\/\//.test(a.link || ""); });
    if (!alts.length) return "";
    return '<ul class="alt-list">' + alts.map(function (a, i) {
      return '<li><a class="alt-link" href="' + esc(a.link) + '" target="_blank" rel="sponsored nofollow noopener" data-no="' + p.no + '" data-source="detail" data-variant="alt-' + (i + 1) + '">' +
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
        (hasPrice(p) ? '<p class="price">' + won(p.price) + "</p>" : "") +
        (hasLink(p) ? '<p class="source-note">' + sourceNote(p) + "</p>" : "") +
      "</div>" +
      buyHtml(p, "detail")
    );
  }

  function renderList() {
    var shown = products.filter(function (p) { return currentSpace === ALL || p.space === currentSpace; });
    listEl.innerHTML = shown.length
      ? shown.map(tileHtml).join("")
      : '<p class="empty">이 공간의 해결템은 아직 준비 중이에요.</p>';
    if (openNo != null) markTile(openNo);
  }

  function renderChips() {
    var counts = {};
    products.forEach(function (p) { counts[p.space] = (counts[p.space] || 0) + 1; });
    var spaces = Object.keys(counts).sort(function (a, b) {
      var ia = SPACE_ORDER.indexOf(a), ib = SPACE_ORDER.indexOf(b);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b, "ko");
    });
    var items = [[ALL, products.length]].concat(spaces.map(function (s) { return [s, counts[s]]; }));
    chipsEl.innerHTML = items.map(function (it) {
      return '<button type="button" class="chip" data-space="' + esc(it[0]) + '" aria-pressed="' + (it[0] === currentSpace) + '">' +
        esc(it[0]) + '<span class="count">' + it[1] + "</span></button>";
    }).join("");
  }

  function setSpace(space) {
    currentSpace = space;
    chipsEl.querySelectorAll(".chip").forEach(function (c) {
      c.setAttribute("aria-pressed", String(c.getAttribute("data-space") === space));
    });
    renderList();
  }

  // ---------- detail sheet ----------
  function urlWithHash(no) {
    var search = location.search.replace(/([?&])no=\d+&?/, "$1").replace(/[?&]$/, "");
    return location.pathname + search + (no != null ? "#" + no : "");
  }

  function markTile(no) {
    listEl.querySelectorAll(".tile.is-target").forEach(function (t) { t.classList.remove("is-target"); });
    var tile = document.getElementById("no-" + no);
    if (tile) tile.classList.add("is-target");
    return tile;
  }

  function notFound(no) {
    var max = products.length ? products[0].no : 0;
    msgEl.textContent = no + "번은 아직 없어요. 1~" + max + "번까지 있어요.";
  }

  // opts.source: tile | search | deeplink | hash, opts.push: history에 #N 쌓기
  function openDetail(no, opts) {
    opts = opts || {};
    var p = findByNo(no);
    if (!p) { notFound(no); return false; }
    msgEl.textContent = "";
    if (currentSpace !== ALL && p.space !== currentSpace) setSpace(ALL);
    var tile = markTile(no);
    if (tile) tile.scrollIntoView({ block: "center" });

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
    track("detail_open", { no: p.no, space: p.space, source: opts.source || "hash" });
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
    var no = parseNo(location.hash);
    if (no == null) { hideDetail(); return; }
    if (no === openNo) return;
    var wasPush = openedByPush;
    if (openDetail(no, { source: "hash" })) openedByPush = wasPush;
  });

  // ---------- search ----------
  // 이 숫자로 시작하는 더 긴 번호가 없으면 바로 열어도 돼요(9편까지면 한 자리로 바로)
  function isUnambiguous(digits) {
    return !products.some(function (p) { var s = String(p.no); return s.length > digits.length && s.indexOf(digits) === 0; });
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

  chipsEl.addEventListener("click", function (e) {
    var chip = e.target.closest(".chip");
    if (!chip) return;
    var space = chip.getAttribute("data-space");
    if (space === currentSpace) return;
    setSpace(space);
    track("filter", { space: space });
  });

  // 구매 클릭: 그리드(source=grid)와 상세(source=detail), 대표(variant=main)와 다른 선택지(alt-N)를 나눠 기록. 이동은 링크 기본 동작(새 탭)
  function trackBuy(a) {
    var p = findByNo(parseInt(a.getAttribute("data-no"), 10));
    if (p) track("buy_click", { no: p.no, space: p.space, source: a.getAttribute("data-source"), variant: a.getAttribute("data-variant") || "main", type: p.type, channel: p.channel });
  }

  listEl.addEventListener("click", function (e) {
    var buy = e.target.closest("a.buy-btn");
    if (buy) { trackBuy(buy); return; }
    var link = e.target.closest("a.tile-link");
    if (!link) return;
    e.preventDefault();
    openDetail(parseInt(link.getAttribute("data-no"), 10), { source: "tile", push: true });
  });

  // ---------- boot ----------
  function initialNo() {
    var q = new URLSearchParams(location.search).get("no");
    return parseNo(q) != null ? parseNo(q) : parseNo(location.hash);
  }

  fetch(cfg.dataUrl || "data/products.json", { cache: "no-cache" })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (data) {
      products = data.slice().sort(function (a, b) { return b.no - a.no; });
      renderChips();
      renderList();
      var no = initialNo();
      if (no != null) {
        input.value = String(no);
        clearBtn.hidden = false;
        // ?no=3 도 #3 으로 바꿔 상세를 열어요
        // 뒤로가기로 시트가 닫히게: 기본 주소를 먼저 두고 그 위에 #N을 쌓아요
        if (findByNo(no)) {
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
