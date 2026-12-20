// Renders every demo-chat card (fictional data) to PNGs: node tools/export-demo.js <outDir>
import puppeteer from 'puppeteer-core';
import { mkdirSync, writeFileSync } from 'node:fs';
const out = process.argv[2] || '.demo-cards';
mkdirSync(out, { recursive: true });
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const p = await b.newPage();
await p.goto('http://localhost:5173/tools/preview.html', { waitUntil: 'networkidle0' });
await p.waitForFunction(() => document.title.startsWith('done'));
const ids = (await p.title()).split(' ')[2].split(',');
const urls = await p.evaluate(() => [...document.querySelectorAll('canvas')].map((c) => c.toDataURL('image/png')));
urls.forEach((u, i) => writeFileSync(`${out}/${String(i + 1).padStart(2, '0')}-${ids[i]}.png`, Buffer.from(u.split(',')[1], 'base64')));
await b.close();
console.log(`wrote ${urls.length} cards to ${out}`);
