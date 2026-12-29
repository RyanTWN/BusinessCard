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
    var out = { height: Math.ceil(origin.height), texts: [], fills: [], lines: [], svgs: [] };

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
      if (!/^(transparent|rgba\(.*, 0\))$/.test(cs.backgroundColor)) {
        out.fills.push({ x: x, y: y, w: r.width, h: r.height, r: parseFloat(cs.borderTopLeftRadius) || 0, color: cs.backgroundColor });
      }
      var top = parseFloat(cs.borderTopWidth), bottom = parseFloat(cs.borderBottomWidth);
      if (top) out.lines.push({ x: x, y: y, w: r.width, h: top, color: cs.borderTopColor });
      if (bottom) out.lines.push({ x: x, y: y + r.height - bottom, w: r.width, h: bottom, color: cs.borderBottomColor });
    });

    var walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT), node, range = document.createRange();
    var nodes = [];
    while ((node = walker.nextNode())) {
      if (node.data.trim() && node.parentElement.getClientRects().length) nodes.push(node);
    }
    nodes.forEach(function (node) {
      var s = getComputedStyle(node.parentElement);
      var style = {
        font: s.fontWeight + " " + s.fontSize + " " + s.fontFamily,
        color: s.color,
        alpha: opacityOf(node.parentElement),
        tabular: /tabular-nums/.test(s.fontVariantNumeric),
        spacing: parseFloat(s.letterSpacing) || 0,
        shadow: /^(rgba?\([^)]*\)) (\S+)px (\S+)px (\S+)px$/.exec(s.textShadow),
      };
      // 用零寬探針量基線：中英文字體的上下緣不同，不能靠字框推算
      var probe = document.createElement("span");
      probe.style.cssText = "display:inline-block;width:0;height:0";
      node.parentNode.insertBefore(probe, node);
      var baseline = probe.getBoundingClientRect().bottom - origin.top, lineTop = null;
      var i = 0;
      for (var ch of node.data) {
        range.setStart(node, i);
        range.setEnd(node, (i += ch.length));
        var c = range.getBoundingClientRect();
        if (!ch.trim() || !c.width) continue;
        if (lineTop === null) lineTop = c.top;
        else if (c.top - lineTop > c.height * 0.6) { baseline += c.top - lineTop; lineTop = c.top; }
        out.texts.push({ ch: ch, x: c.left - origin.left, y: baseline, w: c.width, style: style });
      }
    });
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

  // 呼叫前先等 window.cardFontsReady()（fonts.js），字體才不會退回系統預設
  return loadImage("assets/hero.webp").then(function (hero) {
    var m = measure();
    return Promise.all(m.svgs.map(function (s) {
      return loadImage("data:image/svg+xml;charset=utf-8," + encodeURIComponent(s.xml));
    })).then(function (logos) {
      var canvas = document.createElement("canvas");
      canvas.width = WIDTH * SCALE;
      canvas.height = m.height * SCALE;
      var ctx = canvas.getContext("2d");
      ctx.scale(SCALE, SCALE);
      paintBackground(ctx, hero, m.height);
      logos.forEach(function (img, i) { var s = m.svgs[i]; ctx.drawImage(img, s.x, s.y, s.w, s.h); });
      m.fills.forEach(function (f) {
        ctx.fillStyle = f.color;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(f.x, f.y, f.w, f.h, f.r); else ctx.rect(f.x, f.y, f.w, f.h);
        ctx.fill();
      });
      m.lines.forEach(function (l) { ctx.fillStyle = l.color; ctx.fillRect(l.x, l.y, l.w, l.h); });
      // 先畫全部陰影、再畫全部文字，後一個字的陰影才不會蓋到前一個字
      [true, false].forEach(function (shadowPass) {
        m.texts.forEach(function (t) {
          var s = t.style, x = t.x;
          if (shadowPass && !s.shadow) return;
          ctx.font = s.font;
          ctx.fillStyle = s.color;
          ctx.globalAlpha = s.alpha;
          ctx.shadowColor = shadowPass ? s.shadow[1] : "transparent";
          if (shadowPass) {
            ctx.shadowOffsetX = s.shadow[2] * SCALE; // 陰影不受 ctx.scale 影響
            ctx.shadowOffsetY = s.shadow[3] * SCALE;
            ctx.shadowBlur = s.shadow[4] * SCALE;
          }
          // Canvas 不支援 tabular-nums：把數字放在等寬格的中央
          if (s.tabular && /\d/.test(t.ch)) x += Math.max(0, (t.w - s.spacing - ctx.measureText(t.ch).width) / 2);
          ctx.fillText(t.ch, x, t.y);
        });
      });
      return new Promise(function (resolve, reject) {
        canvas.toBlob(function (b) { b ? resolve(b) : reject(new Error("toBlob")); }, "image/jpeg", 0.9);
      });
    });
  });
};
