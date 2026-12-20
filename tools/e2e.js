// End-to-end check with real Chrome: landing render, upload flow, story navigation, card export.
// Usage: node tools/e2e.js <outDir> [chatExport.zip|.txt]
import puppeteer, { KnownDevices } from 'puppeteer-core';
import { writeFileSync, mkdirSync } from 'node:fs';

const [outDir, chatFile] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const URL = process.env.BASE || 'http://localhost:5173/';
const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--no-sandbox'],
});
const errors = [];
import { readFileSync } from 'node:fs';
const CSP = process.env.CSP ? /Content-Security-Policy: (.+)/.exec(readFileSync('_headers', 'utf8'))[1] : null;
async function withCsp(page) {
  if (!CSP) return;
  await page.setRequestInterception(true);
  page.on('request', async (req) => {
    if (req.resourceType() !== 'document') return req.continue();
    const r = await fetch(req.url());
    req.respond({ status: r.status, headers: { 'content-type': 'text/html', 'content-security-policy': CSP }, body: await r.text() });
  });
}
const watch = (page, tag) => {
  page.on('console', (m) => { if (['error', 'warn'].includes(m.type())) errors.push(`[${tag}] ${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`[${tag}] pageerror: ${e.message}`));
};

// Desktop landing
const page = await browser.newPage();
watch(page, 'desktop');
await withCsp(page);
await page.setViewport({ width: 1440, height: 900 });
await page.goto(URL, { waitUntil: 'networkidle0' });
const t0 = Date.now();
await page.waitForSelector('.hc2 canvas', { timeout: 20000 });
console.log('hero rendered in', Date.now() - t0, 'ms');
await new Promise((r) => setTimeout(r, 500));
await page.screenshot({ path: `${outDir}/landing.png` });
await page.screenshot({ path: `${outDir}/landing-full.png`, fullPage: true });

// Mobile landing
const m = await browser.newPage();
watch(m, 'mobile');
await withCsp(m);
if (process.env.DEVICE === 'iphone') await m.emulate(KnownDevices['iPhone 15 Pro']);
else await m.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await m.goto(URL, { waitUntil: 'networkidle0' });
await m.waitForSelector('.hc2 canvas', { timeout: 20000 });
await new Promise((r) => setTimeout(r, 400));
const overflow = await m.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
console.log('mobile horizontal overflow px:', overflow);
console.log('how-to tab shown:', await m.evaluate(() => document.querySelector('.tabs [aria-selected=true]').dataset.tab));
await m.screenshot({ path: `${outDir}/mobile.png`, fullPage: true });

// Upload flow on mobile
if (chatFile) {
  const input = await m.$('#file');
  const t1 = Date.now();
  await input.uploadFile(chatFile);
  await m.waitForSelector('#loading:not([hidden])', { timeout: 5000 });
  await new Promise((r) => setTimeout(r, 700));
  await m.screenshot({ path: `${outDir}/loading.png` });
  await m.waitForSelector('#story:not([hidden])', { timeout: 30000 });
  console.log('upload -> story in', Date.now() - t1, 'ms');
  await new Promise((r) => setTimeout(r, 600));
  await m.screenshot({ path: `${outDir}/story-0.png` });
  const n = await m.evaluate(() => document.querySelectorAll('#bars span').length);
  console.log('cards:', n);
  for (let i = 0; i < n; i++) {
    const data = await m.evaluate(() => document.querySelector('#slot canvas').toDataURL('image/png'));
    writeFileSync(`${outDir}/card-${String(i + 1).padStart(2, '0')}.png`, Buffer.from(data.split(',')[1], 'base64'));
    if (i === 3) await m.screenshot({ path: `${outDir}/story-mid.png` });
    if (i < n - 1) { await m.tap('#nextTap'); await new Promise((r) => setTimeout(r, 250)); }
  }
  await new Promise((r) => setTimeout(r, 500));
  await m.screenshot({ path: `${outDir}/story-last.png` });
  console.log('save-all visible:', await m.evaluate(() => !document.getElementById('allBtn').hidden));
  // back button closes
  await m.goBack();
  await new Promise((r) => setTimeout(r, 300));
  console.log('closed on back:', await m.evaluate(() => document.getElementById('story').hidden));
}

console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no console errors');
await browser.close();
