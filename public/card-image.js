/**
 * 「存圖片」按鈕的名片圖：在訪客的瀏覽器裡，依照名片頁當下的內容即時畫出來。
 * 直接讀取頁面上的文字、顏色和位置，所以改 config.js、card.css 或 index.html 都不用另外更新圖片。
 * 背景漸層無法從頁面讀取：改 card.css 的手機版 body::before 時，paintBackground 要一起改。
 */
window.renderCardImage = function () {
  "use strict";
  var WIDTH = 390, SCALE = 3;

  function loadImage(src) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error("image")); };
      img.src = src;
    });
  }

  // 用固定寬度的隱藏副本排版並記下每個字的位置；同一個工作內加入又移除，畫面不會閃
  function measure() {
    var box = document.createElement("div");
    box.className = "card-shot";
    box.setAttribute("aria-hidden", "true");
    box.appendChild(document.querySelector(".card").cloneNode(true));
    document.body.appendChild(box);
    var origin = box.getBoundingClientRect();
    var out = { height: Math.ceil(origin.height), texts: [], lines: [], svgs: [] };

    function opacityOf(el) {
      var o = 1;
      for (; el && el !== box; el = el.parentElement) o *= parseFloat(getComputedStyle(el).opacity);
      return o;
    }
    box.querySelectorAll("*").forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height || el.closest("svg") !== null && el.tagName.toLowerCase() !== "svg") return;
      var x = r.left - origin.left, y = r.top - origin.top, cs = getComputedStyle(el);
      if (el.tagName.toLowerCase() === "svg") {
        var svg = el.cloneNode(true);
        svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
        svg.setAttribute("width", r.width * SCALE);
        svg.setAttribute("height", r.height * SCALE);
        out.svgs.push({ xml: new XMLSerializer().serializeToString(svg), x: x, y: y, w: r.width, h: r.height });
        return;
      }
      var top = parseFloat(cs.borderTopWidth), bottom = parseFloat(cs.borderBottomWidth);
      if (top) out.lines.push({ x: x, y: y, w: r.width, h: top, color: cs.borderTopColor });
      if (bottom) out.lines.push({ x: x, y: y + r.height - bottom, w: r.width, h: bottom, color: cs.borderBottomColor });
    });

    var walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT), node, range = document.createRange();
    while ((node = walker.nextNode())) {
      if (!node.data.trim() || !node.parentElement.getClientRects().length) continue;
      var s = getComputedStyle(node.parentElement);
      var style = {
        font: s.fontWeight + " " + s.fontSize + " " + s.fontFamily,
        color: s.color,
        alpha: opacityOf(node.parentElement),
      };
      var i = 0;
      for (var ch of node.data) {
        range.setStart(node, i);
        range.setEnd(node, (i += ch.length));
        var c = range.getBoundingClientRect();
        if (ch.trim() && c.width) out.texts.push({ ch: ch, x: c.left - origin.left, y: c.top - origin.top, h: c.height, style: style });
      }
    }
    box.remove();
    return out;
  }

  function paintBackground(ctx, hero, h) {
    ctx.fillStyle = "#192737";
    ctx.fillRect(0, 0, WIDTH, h);
    var ih = h * 0.84, iw = ih * hero.naturalWidth / hero.naturalHeight;
    if (iw < WIDTH) { iw = WIDTH; ih = iw * hero.naturalHeight / hero.naturalWidth; }
    ctx.drawImage(hero, (WIDTH - iw) * 0.66, h - ih, iw, ih);
    [
      [[0.16, 1], [0.34, 0]],
      [[0, 0.45], [0.45, 0.6], [1, 0.8]],
    ].forEach(function (stops) {
      var g = ctx.createLinearGradient(0, 0, 0, h);
      stops.forEach(function (s) { g.addColorStop(s[0], "rgba(25, 39, 55, " + s[1] + ")"); });
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, WIDTH, h);
    });
  }

  return Promise.all([loadImage("assets/hero.webp"), document.fonts ? document.fonts.ready : null]).then(function (ready) {
    var m = measure();
    return Promise.all(m.svgs.map(function (s) {
      return loadImage("data:image/svg+xml;charset=utf-8," + encodeURIComponent(s.xml));
    })).then(function (logos) {
      var canvas = document.createElement("canvas");
      canvas.width = WIDTH * SCALE;
      canvas.height = m.height * SCALE;
      var ctx = canvas.getContext("2d");
      ctx.scale(SCALE, SCALE);
      paintBackground(ctx, ready[0], m.height);
      logos.forEach(function (img, i) { var s = m.svgs[i]; ctx.drawImage(img, s.x, s.y, s.w, s.h); });
      m.lines.forEach(function (l) { ctx.fillStyle = l.color; ctx.fillRect(l.x, l.y, l.w, l.h); });
      m.texts.forEach(function (t) {
        ctx.font = t.style.font;
        ctx.fillStyle = t.style.color;
        ctx.globalAlpha = t.style.alpha;
        var f = ctx.measureText(t.ch);
        var asc = f.fontBoundingBoxAscent, desc = f.fontBoundingBoxDescent;
        ctx.fillText(t.ch, t.x, t.y + (t.h - asc - desc) / 2 + asc);
      });
      return new Promise(function (resolve, reject) {
        canvas.toBlob(function (b) { b ? resolve(b) : reject(new Error("toBlob")); }, "image/jpeg", 0.9);
      });
    });
  });
};
