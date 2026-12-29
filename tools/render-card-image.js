// 產生「存圖片」按鈕下載的名片圖 public/assets/irait-card.jpg
// 改過 config.js、card.css 或 index.html 後要重跑：node tools/render-card-image.js（需要 playwright）
const { chromium } = require("playwright");
const http = require("http"), fs = require("fs"), path = require("path");
const root = path.join(__dirname, "../public");
const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".webp": "image/webp", ".png": "image/png" };

(async () => {
  const server = http.createServer((req, res) => {
    const file = path.join(root, req.url === "/" ? "index.html" : req.url.split("?")[0]);
    if (!file.startsWith(root) || !fs.existsSync(file)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream" });
    fs.createReadStream(file).pipe(res);
  }).listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 700 }, deviceScaleFactor: 3 });
  await page.goto(`http://127.0.0.1:${server.address().port}/`, { waitUntil: "networkidle" });
  // 圖片不能點，所以拿掉按鈕、說明和連結樣式
  await page.addStyleTag({ content: ".cta,.save-row,.back,.notice{display:none!important}.tags li.link a{color:var(--ivory);border:0}.contacts{margin-top:36px}" });
  await page.evaluate(async () => {
    document.querySelectorAll(".tags a").forEach((a) => { a.textContent = a.textContent.replace(/\s*›\s*$/, ""); });
    await document.fonts.ready;
  });
  const height = await page.evaluate(() => Math.ceil(document.querySelector(".card").getBoundingClientRect().bottom) + 32);
  await page.setViewportSize({ width: 390, height });
  await page.screenshot({ path: path.join(root, "assets/irait-card.jpg"), type: "jpeg", quality: 88 });
  await browser.close();
  server.close();
})();
