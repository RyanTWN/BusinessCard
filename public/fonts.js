/**
 * 載入名片字體：英文與數字用 Plus Jakarta Sans，中文用 Noto Sans TC（400／500／700）；
 * 姓名的中文用 Zen Old Mincho 粗體。
 * 依頁面上實際的文字向 Google Fonts 要精簡字型，改 config.js 的內容後會自動帶入新的字。
 * window.cardFontsReady()：字體真的下載並解析完才回傳 true；逾時或失敗回傳 false。
 */
(function () {
  "use strict";
  var FAMILIES = { "Plus Jakarta Sans": [400, 500, 700], "Noto Sans TC": [400, 500, 700], "Zen Old Mincho": [700] };
  var TIMEOUT = 8000;
  var chars = "", sheet = null;

  function load() {
    chars = Array.from(new Set(document.body.innerText + document.querySelector(".card").textContent))
      .filter(function (c) { return c.trim(); }).sort().join("");
    sheet = new Promise(function (resolve, reject) {
      var link = document.createElement("link");
      link.rel = "stylesheet";
      link.crossOrigin = "anonymous";
      link.href = "https://fonts.googleapis.com/css2?" + Object.keys(FAMILIES).map(function (f) {
        return "family=" + f.replace(/ /g, "+") + ":wght@" + FAMILIES[f].join(";");
      }).join("&") + "&display=swap&text=" + encodeURIComponent(chars);
      link.onload = resolve;
      link.onerror = function () { link.remove(); sheet = null; reject(new Error("fonts css")); };
      document.head.appendChild(link);
    });
    sheet.catch(function () {});
    return sheet;
  }

  window.cardFontsReady = function () {
    if (!document.fonts) return Promise.resolve(false);
    var ready = (sheet || load()).then(function () {
      var jobs = [];
      Object.keys(FAMILIES).forEach(function (f) {
        FAMILIES[f].forEach(function (w) { jobs.push(document.fonts.load(w + ' 16px "' + f + '"', chars)); });
      });
      return Promise.all(jobs);
    }).then(function (faces) {
      return document.fonts.ready.then(function () {
        // 樣式表若沒有對應字體，load() 會回傳空陣列而不是錯誤，所以要逐一確認
        return faces.every(function (f) { return f.length > 0; });
      });
    }).catch(function () { return false; });
    var timeout = new Promise(function (resolve) { setTimeout(function () { resolve(false); }, TIMEOUT); });
    return Promise.race([ready, timeout]);
  };
  window.loadCardFonts = load;
})();
