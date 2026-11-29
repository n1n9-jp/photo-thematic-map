/**
 * SNS のリンクのプレビュー画像（OGP、1200×630）を作る。
 * dist/ を配信し、本編の場面6（新宿中央公園の山）を本文カードなどの UI を隠して撮り、題名を重ねて public/og.png に書き出す。
 * 使い方: npm run build の後に `node scripts/og/make-og.mjs`
 */
/* global window, document, console, process, setTimeout */
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const PORT = Number(process.env.OG_PORT ?? 4191);
const SCENE = 5; // 場面6（0 始まり）
const OUT = 'public/og.png';

const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' });
try {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH ?? '/opt/pw-browsers/chromium',
    args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  for (let i = 0; i < 40; i++) {
    try {
      await page.goto(`http://localhost:${PORT}/`);
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  await page.waitForFunction(() => window.__APP_READY__ === true, undefined, { timeout: 600_000 });
  await page.evaluate((i) => {
    const api = window.__MAIN__;
    window.scrollTo({ top: api.scrollYFor(i, (api.holds()[i] ?? 0.4) * 0.5), behavior: 'instant' });
  }, SCENE);
  await page.waitForFunction((i) => window.__MAIN__.getState().stage === i, SCENE, { timeout: 300_000 });
  await page.waitForFunction(() => window.__MAIN__.isSettled(), undefined, { timeout: 1_800_000, polling: 500 });
  // 描画のキャンバスと地名だけを残し、題名の札を重ねる。
  await page.evaluate(() => {
    const keep = (el) => el.tagName === 'CANVAS' || el.querySelector('canvas') || el.classList.contains('pl-root') || el.querySelector('.pl-label');
    for (const el of document.body.children) if (!keep(el)) el.style.visibility = 'hidden';
    const card = document.createElement('div');
    card.style.cssText =
      'position:fixed;left:56px;bottom:56px;z-index:99999;padding:36px 44px 38px;border-radius:8px;' +
      'background:rgba(251,250,248,.96);box-shadow:0 1px 2px rgba(23,25,28,.08),0 12px 32px rgba(23,25,28,.16);' +
      "font-family:var(--ptm-font-sans);color:#17191c;max-width:560px";
    card.innerHTML =
      '<div style="width:40px;height:4px;background:#b8321f;margin-bottom:22px"></div>' +
      '<div style="font-size:60px;font-weight:700;line-height:1.2;letter-spacing:.02em">東京の放置自転車</div>' +
      '<div style="font-size:24px;line-height:1.6;margin-top:16px;color:#43474d">統計の実数ぶんの自転車を、<br>東京の街に実物大で置く。</div>';
    document.body.appendChild(card);
  });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: OUT });
  await browser.close();
  console.log(`${OUT} を書き出しました。`);
} finally {
  server.kill();
}
