import { buildCards, renderCard, loadFonts, canvasToBlob, SITE } from './cards.js';

const $ = (id) => document.getElementById(id);
const DUR = 7000;
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const fmt = (n) => new Intl.NumberFormat('en-US').format(n);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pad2 = (n) => String(n).padStart(2, '0');

// ---------- processing (Web Worker, with main-thread fallback) ----------

let worker = null;
let workerBroken = false;

async function processOnMain(msg) {
  const m = await import('./worker.js');
  return m.processInput(msg);
}

function process(msg) {
  if (workerBroken || typeof Worker === 'undefined') return processOnMain(msg);
  return new Promise((resolve, reject) => {
    try {
      worker ??= new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
    } catch {
      workerBroken = true;
      return processOnMain(msg).then(resolve, reject);
    }
    worker.onmessage = (e) => (e.data.ok ? resolve(e.data.stats) : reject(new Error(e.data.error)));
    worker.onerror = (e) => {
      e.preventDefault?.();
      worker?.terminate();
      worker = null;
      workerBroken = true;
      processOnMain(msg).then(resolve, reject);
    };
    worker.postMessage(msg);
  });
}

let demoPromise = null;
const demoStats = () => (demoPromise ??= process({ type: 'demo' }));

// ---------- landing ----------

function showError(msg) {
  const el = $('error');
  el.textContent = msg;
  el.hidden = false;
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => { t.hidden = true; }, 2600);
}

async function handleFile(file) {
  if (!file) return;
  if (file.size > 300 * 1024 * 1024) {
    showError('That file is huge. Export the chat “Without media” and try again.');
    return;
  }
  const buf = await file.arrayBuffer();
  run(() => process({ type: 'file', buf, filename: file.name }));
}

const QUIPS = [
  'Counting every single “bhai”…', 'Finding out who never sleeps…', 'Locating the ghost…',
  'Judging your emoji choices…', 'Measuring who carried the chat…', 'Timing everyone’s replies…',
  'Reading the 3 AM messages (sorry)…', 'Picking the award winners…', 'Wrapping it up…',
];

async function run(job) {
  $('error').hidden = true;
  const loading = $('loading');
  const quip = $('loadQuip');
  $('loadCount').textContent = 'Reading your chat…';
  loading.hidden = false;
  let qi = 0;
  quip.textContent = QUIPS[0];
  const qt = setInterval(() => {
    qi = (qi + 1) % QUIPS.length;
    quip.textContent = QUIPS[qi];
    quip.classList.remove('swap'); void quip.offsetWidth; quip.classList.add('swap');
  }, 1150);
  const t0 = performance.now();
  try {
    const [stats] = await Promise.all([job(), loadFonts()]);
    $('loadCount').textContent = `${fmt(stats.total)} messages found`;
    await sleep(Math.max(900, 2600 - (performance.now() - t0)));
    openStory(stats);
  } catch (e) {
    console.error(e);
    showError(e.message || 'Something went wrong reading that file.');
  } finally {
    clearInterval(qt);
    loading.hidden = true;
  }
}

$('file').addEventListener('change', (e) => {
  handleFile(e.target.files[0]);
  e.target.value = '';
});
$('demoBtn').addEventListener('click', () => run(demoStats));

// Drag & drop anywhere (desktop)
let dragDepth = 0;
window.addEventListener('dragenter', (e) => {
  if (![...(e.dataTransfer?.types || [])].includes('Files')) return;
  e.preventDefault();
  dragDepth++;
  $('dropOverlay').hidden = false;
});
window.addEventListener('dragleave', () => { if (--dragDepth <= 0) { dragDepth = 0; $('dropOverlay').hidden = true; } });
window.addEventListener('dragover', (e) => e.preventDefault());
window.addEventListener('drop', (e) => {
  e.preventDefault();
  dragDepth = 0;
  $('dropOverlay').hidden = true;
  handleFile(e.dataTransfer?.files?.[0]);
});

// How-to tabs
function selectTab(name) {
  document.querySelectorAll('.tabs button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === name)));
  document.querySelectorAll('.steps').forEach((p) => { p.hidden = p.dataset.panel !== name; });
}
document.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => selectTab(b.dataset.tab)));
if (IOS) selectTab('ios');

// Hero: real cards rendered from the demo chat
async function paintHero() {
  try {
    const [s] = await Promise.all([demoStats(), loadFonts()]);
    const cards = buildCards(s);
    const pickIdx = (id) => Math.max(0, cards.findIndex((c) => c.id.startsWith(id)));
    const slots = [['.hc1', pickIdx('award-night') || pickIdx('award')], ['.hc2', 0], ['.hc3', cards.length - 1]];
    for (const [sel, i] of slots) {
      const c = renderCard(cards[i], s, i, cards.length);
      document.querySelector(sel).replaceChildren(c);
      await sleep(16);
    }
  } catch (e) {
    console.warn('hero render failed', e);
  }
}
(window.requestIdleCallback || ((f) => setTimeout(f, 200)))(paintHero);

// ---------- story player ----------

let S = null, cards = [], canvases = [], blobs = [], idx = 0;
let timer = 0, startedAt = 0, remaining = DUR, paused = false, downAt = 0;
const story = $('story'), slot = $('slot'), bars = $('bars');

function canvasFor(i) {
  return (canvases[i] ??= renderCard(cards[i], S, i, cards.length));
}
function blobFor(i) {
  return (blobs[i] ??= canvasToBlob(canvasFor(i)));
}
function fileName(i) {
  const slug = (S.name || 'chat').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 40) || 'chat';
  return `chat-wrapped-${slug}-${pad2(i + 1)}-${cards[i].id}.png`;
}

function sizeTop() {
  story.style.setProperty('--cw', `${slot.getBoundingClientRect().width}px`);
}

function openStory(stats) {
  S = stats;
  cards = buildCards(stats);
  canvases = new Array(cards.length);
  blobs = new Array(cards.length);
  bars.replaceChildren(...cards.map(() => {
    const s = document.createElement('span');
    s.append(document.createElement('i'));
    return s;
  }));
  story.hidden = false;
  document.body.style.overflow = 'hidden';
  history.pushState({ story: true }, '');
  go(0, 1);
  requestAnimationFrame(sizeTop);
}

function closeStory(fromPop = false) {
  clearTimeout(timer);
  story.hidden = true;
  document.body.style.overflow = '';
  if (!fromPop && history.state?.story) history.back();
}

function schedule() {
  clearTimeout(timer);
  paused = false;
  story.classList.remove('paused');
  if (REDUCED || idx >= cards.length - 1) return;
  remaining = DUR;
  startedAt = performance.now();
  timer = setTimeout(() => go(idx + 1, 1), DUR);
}
function pause() {
  if (paused) return;
  paused = true;
  story.classList.add('paused');
  clearTimeout(timer);
  remaining -= performance.now() - startedAt;
}
function resume() {
  if (!paused) return;
  paused = false;
  story.classList.remove('paused');
  if (REDUCED || idx >= cards.length - 1) return;
  startedAt = performance.now();
  timer = setTimeout(() => go(idx + 1, 1), Math.max(300, remaining));
}

function go(i, dir) {
  if (i < 0 || i >= cards.length) { schedule(); return; }
  idx = i;
  const c = canvasFor(i);
  slot.replaceChildren(c);
  slot.classList.remove('enter', 'enter-back');
  void slot.offsetWidth;
  slot.classList.add(dir >= 0 ? 'enter' : 'enter-back');
  story.style.background = cards[i].theme.bg;
  story.style.setProperty('--glow', cards[i].theme.blobs?.[0]?.[3] || 'transparent');
  [...bars.children].forEach((b, j) => {
    b.className = j < i ? 'done' : j === i ? 'active' : '';
    if (j === i) {
      const fresh = document.createElement('i');
      b.replaceChildren(fresh);
      b.style.setProperty('--dur', `${DUR}ms`);
      if (i === cards.length - 1) b.className = 'done';
    }
  });
  $('allBtn').hidden = i !== cards.length - 1;
  schedule();
  blobFor(i);
  // Warm up the next card so taps feel instant.
  const warm = () => { if (i + 1 < cards.length) canvasFor(i + 1); };
  (window.requestIdleCallback || ((f) => setTimeout(f, 60)))(warm);
}

const stage = $('stage');
stage.addEventListener('pointerdown', () => { downAt = performance.now(); pause(); });
stage.addEventListener('pointercancel', resume);
stage.addEventListener('contextmenu', (e) => e.preventDefault());
function tapNav(dir) {
  const held = performance.now() - downAt;
  if (downAt && held > 280) { downAt = 0; resume(); return; }
  downAt = 0;
  if (dir > 0 && idx === cards.length - 1) { resume(); return; }
  go(idx + dir, dir);
}
$('nextTap').addEventListener('click', () => tapNav(1));
$('prevTap').addEventListener('click', () => tapNav(-1));
$('closeBtn').addEventListener('click', () => closeStory());
window.addEventListener('popstate', () => { if (!story.hidden) closeStory(true); });
window.addEventListener('resize', () => { if (!story.hidden) sizeTop(); });
document.addEventListener('visibilitychange', () => { if (story.hidden) return; document.hidden ? pause() : resume(); });
document.addEventListener('keydown', (e) => {
  if (story.hidden) return;
  if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); go(idx + 1, 1); }
  else if (e.key === 'ArrowLeft') go(idx - 1, -1);
  else if (e.key === 'Escape') closeStory();
});

// ---------- share / save ----------

function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

async function shareOrSave(indices, { withText }) {
  pause();
  const list = await Promise.all(indices.map(blobFor));
  const files = list.map((b, k) => new File([b], fileName(indices[k]), { type: 'image/png' }));
  const data = { files };
  if (withText) data.text = `Our ${S.yearLabel} group chat, wrapped 💬 Get yours → https://${SITE}`;
  const canShareFiles = navigator.canShare?.(data);
  if (canShareFiles && (withText || IOS)) {
    try {
      await navigator.share(data);
      return;
    } catch (e) {
      if (e.name === 'AbortError') return;
      // fall through to download
    }
  }
  for (const [k, b] of list.entries()) {
    download(b, files[k].name);
    if (list.length > 1) await sleep(350);
  }
  toast(list.length > 1 ? `Saved ${list.length} cards` : 'Card saved');
}

$('shareBtn').addEventListener('click', () => shareOrSave([idx], { withText: true }));
$('saveBtn').addEventListener('click', () => shareOrSave([idx], { withText: false }));
$('allBtn').addEventListener('click', () => shareOrSave(cards.map((_, i) => i), { withText: false }));

// Dev hook: ?demo opens the demo story immediately.
if (new URLSearchParams(location.search).has('demo')) run(demoStats);
