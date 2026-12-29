// 名片網站入口：舊網址 card.irait.win 一律 301 轉到 maxie.irait.win（保留路徑與參數，
// 已印出的 QR／NFC 例如 /?download=1 仍可直接存聯絡人）；其他網址照常提供 public/ 內的檔案
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.hostname === "card.irait.win") {
      url.hostname = "maxie.irait.win";
      return Response.redirect(url.toString(), 301);
    }
    return env.ASSETS.fetch(request);
  },
};
