import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition, openBrowser } from "@remotion/renderer";
const frames = process.argv.slice(2).map(Number);
const serveUrl = await bundle({ entryPoint: "src/index.ts" });
const browser = await openBrowser("chrome", { browserExecutable: "/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell" });
const composition = await selectComposition({ serveUrl, id: process.env.COMP || "AnarStory", puppeteerInstance: browser });
for (const f of frames) {
  await renderStill({ serveUrl, composition, frame: f, output: `out/st/f${f}.jpg`, imageFormat: "jpeg", jpegQuality: 70, scale: 0.5, puppeteerInstance: browser });
  console.log("ok", f);
}
await browser.close({ silent: true });
