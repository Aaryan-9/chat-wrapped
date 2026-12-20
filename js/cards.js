// Share-card renderer. Every card is drawn on a 1080x1920 canvas (Instagram/WhatsApp story size),
// so what people see in the story viewer is pixel-identical to what they share.

import { fmtDuration } from './stats.js';

export const W = 1080;
export const H = 1920;
export const SITE = 'chatwrapped.pages.dev';
const PX = 88;
const CW = W - PX * 2;

const EMOJI_FONTS = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji"';
const FAM = {
  d: `"Bricolage Grotesque", ${EMOJI_FONTS}, system-ui, sans-serif`,
  s: `"Instrument Serif", ${EMOJI_FONTS}, Georgia, serif`,
  m: `"DM Mono", ${EMOJI_FONTS}, ui-monospace, monospace`,
  e: `${EMOJI_FONTS}, sans-serif`,
};

export const C = {
  ink: '#0E0E10', cream: '#F5EFE4', lime: '#D7FF3F', pink: '#FF4F9A', cobalt: '#3340FF', orange: '#FF6B2C',
  violet: '#7B5CFF', mint: '#3DFFB4', sky: '#8FD3FF', yellow: '#FFD23F', deep: '#0C0B12', plum: '#16101F', forest: '#0F2A22',
};

const THEMES = {
  cover: { bg: C.deep, ink: C.cream, accent: C.lime, blobs: [[120, 260, 760, C.violet, 0.85], [1020, 980, 700, C.pink, 0.7], [180, 1820, 760, C.orange, 0.55]] },
  messages: { bg: C.lime, ink: C.ink, accent: C.pink, blobs: [[980, 180, 620, '#B6F000', 0.9], [60, 1700, 760, '#F4FFB8', 0.9]] },
  people: { bg: C.cobalt, ink: C.cream, accent: C.lime, blobs: [[1000, 260, 700, '#6A74FF', 0.8], [80, 1700, 800, '#1C22B8', 0.9]] },
  rhythm: { bg: C.plum, ink: C.cream, accent: C.pink, blobs: [[900, 300, 700, '#5B2A86', 0.8], [150, 1500, 700, '#7A1E50', 0.6]] },
  day: { bg: C.cream, ink: C.ink, accent: C.orange, blobs: [[1000, 220, 620, '#FFD6BD', 0.9], [80, 1760, 700, '#FFEAA0', 0.8]] },
  emoji: { bg: C.pink, ink: C.ink, accent: C.yellow, blobs: [[120, 200, 700, '#FF8CC0', 0.9], [1000, 1700, 760, '#FF2A78', 0.8]] },
  words: { bg: C.forest, ink: '#EAFBEF', accent: C.mint, blobs: [[1000, 240, 640, '#1D5A46', 0.9], [60, 1700, 700, '#0B4A3A', 0.8]] },
  summary: { bg: C.deep, ink: C.cream, accent: C.lime, blobs: [[1060, 120, 620, C.violet, 0.65], [0, 1900, 700, C.cobalt, 0.55]] },
};
const AWARD_THEMES = [
  { bg: C.orange, ink: C.ink, accent: C.cream, ring: C.ink, blobs: [[100, 200, 700, '#FF9A5C', 0.9], [1000, 1750, 700, '#FF4E1A', 0.8]] },
  { bg: C.violet, ink: C.cream, accent: C.lime, ring: C.cream, blobs: [[980, 260, 700, '#A08BFF', 0.8], [80, 1720, 700, '#5232E0', 0.9]] },
  { bg: C.yellow, ink: C.ink, accent: C.pink, ring: C.ink, blobs: [[1000, 200, 640, '#FFE680', 0.9], [100, 1760, 700, '#FFB800', 0.8]] },
  { bg: C.sky, ink: C.ink, accent: C.cobalt, ring: C.ink, blobs: [[100, 260, 700, '#C2E8FF', 0.9], [1000, 1700, 700, '#5BB6FF', 0.8]] },
  { bg: C.deep, ink: C.cream, accent: C.lime, ring: C.lime, blobs: [[1000, 300, 700, '#2A5B00', 0.7], [60, 1700, 700, '#3B1C6E', 0.7]] },
  { bg: C.mint, ink: C.ink, accent: C.violet, ring: C.ink, blobs: [[100, 220, 700, '#A6FFDD', 0.9], [1000, 1760, 700, '#00D98B', 0.7]] },
];
const AVATAR_COLORS = [C.lime, C.pink, C.sky, C.orange, C.mint, C.yellow, C.violet];

// ---------- primitives ----------

const NUM = new Intl.NumberFormat('en-US');
const fmt = (n) => NUM.format(Math.round(n));
const compact = (n) => (n < 10000 ? fmt(n) : new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(n));
const pad2 = (n) => String(n).padStart(2, '0');
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const hourLabel = (h) => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;

function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

function setFont(ctx, { size = 40, fam = 'd', weight, italic = false, spacing = 0 }) {
  const w = weight ?? (fam === 'd' ? 800 : fam === 'm' ? 500 : 400);
  ctx.font = `${italic ? 'italic ' : ''}${w} ${size}px ${FAM[fam]}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`;
}

function measure(ctx, str, o) { setFont(ctx, o); return ctx.measureText(str).width; }

function text(ctx, str, x, y, o = {}) {
  setFont(ctx, o);
  ctx.fillStyle = o.color || '#000';
  ctx.textAlign = o.align || 'left';
  ctx.textBaseline = o.base || 'alphabetic';
  ctx.globalAlpha = o.alpha ?? 1;
  ctx.fillText(str, x, y);
  ctx.globalAlpha = 1;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
}

/** Display text: tight tracking scaled with size. */
const tight = (size, k = 0.035) => -Math.round(size * k);

function fit(ctx, str, maxW, o) {
  let size = o.size;
  const min = o.min ?? 24;
  while (size > min && measure(ctx, str, { ...o, size, spacing: o.tight ? tight(size) : o.spacing ?? 0 }) > maxW) size -= 2;
  return size;
}

function truncate(ctx, str, maxW, o) {
  if (measure(ctx, str, o) <= maxW) return str;
  const g = Array.from(str);
  while (g.length > 1 && measure(ctx, g.join('') + '…', o) > maxW) g.pop();
  return g.join('').trimEnd() + '…';
}

function wrap(ctx, str, maxW, o) {
  const words = str.split(/\s+/);
  const lines = [];
  let line = '';
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (measure(ctx, t, o) <= maxW || !line) line = t;
    else { lines.push(line); line = w; }
  }
  if (line) lines.push(line);
  return lines;
}

/** Find the biggest size where text fits in maxLines lines. */
function fitWrap(ctx, str, maxW, maxLines, o) {
  for (let size = o.size; size >= (o.min ?? 40); size -= 4) {
    const oo = { ...o, size, spacing: o.tight ? tight(size) : 0 };
    const lines = wrap(ctx, str, maxW, oo);
    if (lines.length <= maxLines && lines.every((l) => measure(ctx, l, oo) <= maxW)) return { size, lines, o: oo };
  }
  const size = o.min ?? 40;
  const oo = { ...o, size, spacing: o.tight ? tight(size) : 0 };
  const all = wrap(ctx, str, maxW, oo);
  const lines = all.slice(0, maxLines);
  if (all.length > maxLines) {
    // Dropped words: force a visible ellipsis on the last kept line.
    const last = lines[lines.length - 1].replace(/[\s,&]+$/, '');
    lines[lines.length - 1] = truncate(ctx, last + '\u2026', maxW, oo);
  }
  return { size, lines: lines.map((l) => truncate(ctx, l, maxW, oo)), o: oo };
}

function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) { ctx.roundRect(x, y, w, h, r); return; }
  r = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

let NOISE = null;
function noise() {
  if (NOISE) return NOISE;
  const c = document.createElement('canvas');
  c.width = c.height = 220;
  const x = c.getContext('2d');
  const img = x.createImageData(220, 220);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = rnd() < 0.5 ? 0 : 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = rnd() * 26;
  }
  x.putImageData(img, 0, 0);
  NOISE = c;
  return c;
}

function background(ctx, th) {
  ctx.fillStyle = th.bg;
  ctx.fillRect(0, 0, W, H);
  for (const [x, y, r, col, a] of th.blobs || []) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, hexA(col, a));
    g.addColorStop(0.55, hexA(col, a * 0.45));
    g.addColorStop(1, hexA(col, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
}

function grain(ctx) {
  ctx.save();
  ctx.fillStyle = ctx.createPattern(noise(), 'repeat');
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

function logo(ctx, x, y, color) {
  // Little chat bubble mark with a spark
  ctx.save();
  ctx.fillStyle = color;
  rrect(ctx, x, y - 19, 46, 36, 12);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + 8, y + 12); ctx.lineTo(x + 2, y + 27); ctx.lineTo(x + 22, y + 15); ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function header(ctx, th, right) {
  const y = 176;
  logo(ctx, PX, y, th.ink);
  text(ctx, 'CHAT WRAPPED', PX + 64, y, { fam: 'm', size: 27, color: th.ink, base: 'middle', spacing: 4 });
  text(ctx, right, W - PX, y, { fam: 'm', size: 27, color: th.ink, base: 'middle', align: 'right', spacing: 4, alpha: 0.7 });
}

function footer(ctx, th, s) {
  const y = 1760;
  ctx.fillStyle = hexA(th.ink === C.ink ? C.ink : '#FFFFFF', th.ink === C.ink ? 0.22 : 0.2);
  ctx.fillRect(PX, y - 44, CW, 2);
  const right = SITE;
  const rw = measure(ctx, right, { fam: 'm', size: 24, spacing: 2 });
  const left = truncate(ctx, s.name.toUpperCase(), CW - rw - 60, { fam: 'm', size: 24, spacing: 2 });
  text(ctx, left, PX, y, { fam: 'm', size: 24, color: th.ink, base: 'middle', spacing: 2, alpha: 0.75 });
  text(ctx, right, W - PX, y, { fam: 'm', size: 24, color: th.ink, base: 'middle', align: 'right', spacing: 2, alpha: 0.75 });
}

function pill(ctx, label, x, y, th, { filled = false, align = 'left', color } = {}) {
  const o = { fam: 'm', size: 26, spacing: 3 };
  const w = measure(ctx, label, o) + 52;
  const h = 58;
  const x0 = align === 'center' ? x - w / 2 : x;
  rrect(ctx, x0, y - h / 2, w, h, h / 2);
  if (filled) { ctx.fillStyle = color || th.ink; ctx.fill(); }
  else { ctx.lineWidth = 2.5; ctx.strokeStyle = color || th.ink; ctx.stroke(); }
  text(ctx, label, x0 + w / 2, y + 1, { ...o, color: filled ? th.bg : color || th.ink, align: 'center', base: 'middle' });
  return w;
}

function emoji(ctx, e, x, y, size) {
  ctx.font = `${size}px ${FAM.e}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#000';
  // Emoji glyphs sit a little high in most fonts; nudge down.
  ctx.fillText(e, x, y + size * 0.06);
}

function bubble(ctx, x, y, w, h, fill, rot, tailLeft = true) {
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate((rot * Math.PI) / 180);
  ctx.translate(-w / 2, -h / 2);
  ctx.fillStyle = fill;
  rrect(ctx, 0, 0, w, h, h / 2.2);
  ctx.fill();
  ctx.beginPath();
  if (tailLeft) { ctx.moveTo(26, h - 22); ctx.lineTo(4, h + 22); ctx.lineTo(70, h - 6); }
  else { ctx.moveTo(w - 26, h - 22); ctx.lineTo(w - 4, h + 22); ctx.lineTo(w - 70, h - 6); }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function starburst(ctx, cx, cy, R, r, points, fill, rot = 0) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const rad = i % 2 ? r : R;
    const a = (i * Math.PI) / points;
    ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
}

function circleText(ctx, str, cx, cy, r, o, start = -Math.PI / 2) {
  setFont(ctx, o);
  ctx.fillStyle = o.color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const unit = ctx.measureText(str).width;
  const reps = Math.max(1, Math.floor((2 * Math.PI * r) / unit));
  const full = str.repeat(reps);
  // Stretch spacing so the phrase closes the ring perfectly.
  const chars = Array.from(full);
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const totalW = widths.reduce((a, b) => a + b, 0);
  const extra = (2 * Math.PI * r - totalW) / chars.length;
  let a = start;
  ctx.save();
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  for (let i = 0; i < chars.length; i++) {
    const step = (widths[i] + extra) / r;
    a += step / 2;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillText(chars[i], 0, 0);
    ctx.restore();
    a += step / 2;
  }
  ctx.restore();
}

function initial(name) {
  if (/^[+\d~]/.test(name)) return '#';
  const g = Array.from(name.replace(/^[^\p{L}\p{N}\p{Extended_Pictographic}]+/u, ''))[0] || '?';
  return g.toUpperCase();
}

function avatars(ctx, people, cx, y, r, ring) {
  const show = people.slice(0, people.length > 7 ? 6 : 7);
  const extra = people.length - show.length;
  const n = show.length + (extra > 0 ? 1 : 0);
  const step = r * 1.55;
  let x = cx - ((n - 1) * step) / 2;
  const drawOne = (fill, label, isText) => {
    ctx.beginPath(); ctx.arc(x, y, r + 6, 0, Math.PI * 2); ctx.fillStyle = ring; ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill();
    text(ctx, label, x, y + 3, { size: isText ? r * 0.62 : r * 0.95, weight: 800, color: C.ink, align: 'center', base: 'middle', fam: isText ? 'm' : 'd' });
    x += step;
  };
  show.forEach((p, i) => drawOne(AVATAR_COLORS[i % AVATAR_COLORS.length], initial(p.short), false));
  if (extra > 0) drawOne(C.cream, `+${extra}`, true);
}

function rule(ctx, y, th, a = 0.25) {
  ctx.fillStyle = hexA(th.ink, a);
  ctx.fillRect(PX, y, CW, 2);
}

const parseDay = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };

// ---------- cards ----------

function cardCover(ctx, s, th) {
  // Both come from the chat itself; fallbacks only for chats with no usable words/emojis.
  const top = s.topEmojis[0]?.e || '\u{1F602}';
  const word = s.topWords.find((w) => !w.w.includes('*'))?.w || 'bro';
  const bubbleText = word.length <= 5 ? `${word} ${word}??` : `${word}??`;
  // Floating chat bubbles
  bubble(ctx, PX, 330, 430, 120, hexA(C.cream, 0.95), -5, true);
  text(ctx, truncate(ctx, bubbleText, 360, { size: 50, weight: 700 }), PX + 44, 330 + 78, { size: 50, weight: 700, color: C.ink });
  bubble(ctx, 600, 470, 360, 120, C.lime, 6, false);
  emoji(ctx, `${top}${top}${top}`, 600 + 180, 470 + 62, 66);
  bubble(ctx, 210, 625, 300, 92, hexA('#FFFFFF', 0.16), 3, true);
  text(ctx, 'typing…', 210 + 150, 625 + 58, { fam: 's', italic: true, size: 50, color: C.cream, align: 'center' });

  // Laid out bottom-up so any name length stays clear of the avatars.
  const wrappedY = 1365;
  text(ctx, 'wrapped.', PX, wrappedY, { fam: 's', italic: true, size: 230, color: th.accent, spacing: -6 });
  const t = fitWrap(ctx, s.name, CW, 2, { size: 180, min: 88, tight: true });
  const lh = t.size * 0.94;
  let y = wrappedY - 200 - (t.lines.length - 1) * lh;
  text(ctx, `YOUR ${s.yearLabel}`, PX, y - t.size * 0.78 - 36, { fam: 'm', size: 30, color: th.accent, spacing: 6 });
  for (const l of t.lines) { text(ctx, l, PX - 6, y, { ...t.o, color: th.ink }); y += lh; }

  avatars(ctx, s.people, W / 2, 1520, 54, th.bg);
  const sub = `${s.people.length} ${s.people.length === 1 ? 'person' : 'people'}  ·  ${fmt(s.total)} messages`;
  text(ctx, sub, W / 2, 1636, { fam: 'm', size: 30, color: th.ink, align: 'center', spacing: 2, alpha: 0.85 });
}

function cardMessages(ctx, s, th) {
  pill(ctx, 'THE DAMAGE', PX, 300, th);
  text(ctx, s.people.length === 2 ? 'The two of you sent' : 'Together, you sent', PX, 470, { fam: 's', italic: true, size: 96, color: th.ink });
  const num = fmt(s.total);
  const size = fit(ctx, num, CW + 20, { size: 330, min: 150, tight: true });
  text(ctx, num, PX - 10, 470 + size * 0.86, { size, color: th.ink, spacing: tight(size, 0.05) });
  const y0 = 470 + size * 0.86 + 110;
  text(ctx, 'messages.', PX, y0, { size: 92, color: th.ink, spacing: tight(92) });

  const rows = [
    ['PER DAY, ON AVERAGE', fmt(s.perDay)],
    ['WORDS TYPED', fmt(s.totalWords)],
    ['HOURS SPENT TYPING', `≈ ${fmt(Math.max(1, s.typingHours))}`],
  ];
  let y = y0 + 90;
  for (const [label, val] of rows) {
    rule(ctx, y, th, 0.3);
    text(ctx, label, PX, y + 62, { fam: 'm', size: 26, color: th.ink, spacing: 3, alpha: 0.7 });
    text(ctx, val, W - PX, y + 112, { size: 96, color: th.ink, align: 'right', spacing: tight(96) });
    y += 160;
  }
  const novels = s.totalWords / 90000;
  const line = novels >= 1.5 ? `That's ${Math.floor(novels)} full-length novels of pure nonsense.`
    : novels >= 0.8 ? "That's an entire novel of pure nonsense."
    : `That's ${fmt(Math.max(1, s.totalWords / 275))} pages of pure nonsense.`;
  const lines = wrap(ctx, line, CW, { fam: 's', italic: true, size: 54 });
  lines.slice(0, 2).forEach((l, i) => text(ctx, l, PX, y + 70 + i * 60, { fam: 's', italic: true, size: 54, color: th.ink }));
}

function cardPeople(ctx, s, th) {
  pill(ctx, 'WHO TALKED THE MOST', PX, 300, th);
  const top = s.people[0];
  const h1 = fitWrap(ctx, `${top.short} carried`, CW, 1, { size: 128, min: 70, tight: true });
  text(ctx, h1.lines[0], PX - 4, 480, { ...h1.o, color: th.ink });
  text(ctx, 'this chat.', PX, 600, { fam: 's', italic: true, size: 128, color: th.accent });

  const list = s.people.slice(0, 6);
  const rowH = list.length <= 3 ? 220 : list.length <= 5 ? 170 : 150;
  const max = list[0].count;
  let y = 740;
  list.forEach((p, i) => {
    const first = i === 0;
    text(ctx, pad2(i + 1), PX, y + 44, { fam: 'm', size: 30, color: th.ink, alpha: 0.6 });
    const nameO = { size: 60, weight: 700, spacing: tight(60, 0.02) };
    const right = `${fmt(p.count)} · ${Math.round(p.share * 100)}%`;
    const rw = measure(ctx, right, { fam: 'm', size: 28 });
    text(ctx, truncate(ctx, p.short, CW - 90 - rw - 30, nameO), PX + 86, y + 48, { ...nameO, color: th.ink });
    text(ctx, right, W - PX, y + 44, { fam: 'm', size: 28, color: th.ink, align: 'right', alpha: 0.85 });
    const bx = PX + 86, bw = CW - 86, by = y + 76;
    rrect(ctx, bx, by, bw, 24, 12); ctx.fillStyle = hexA(th.ink, 0.14); ctx.fill();
    rrect(ctx, bx, by, Math.max(24, (bw * p.count) / max), 24, 12); ctx.fillStyle = first ? th.accent : hexA(th.ink, 0.75); ctx.fill();
    y += rowH;
  });
  if (s.people.length > 6) {
    const rest = s.people.slice(6);
    const n = rest.reduce((a, p) => a + p.count, 0);
    text(ctx, `+ ${rest.length} more · ${fmt(n)} messages between them`, PX + 86, y + 30, { fam: 'm', size: 26, color: th.ink, alpha: 0.6 });
  }
}

function cardRhythm(ctx, s, th) {
  pill(ctx, 'PEAK HOURS', PX, 300, th);
  text(ctx, 'This chat comes alive at', PX, 470, { fam: 's', italic: true, size: 84, color: th.ink });
  const label = hourLabel(s.peakHour);
  text(ctx, label, PX - 8, 740, { size: 290, color: th.accent, spacing: tight(290, 0.05) });

  // 24h bar chart
  const base = 1150, maxH = 320, gap = 9;
  const bw = (CW - gap * 23) / 24;
  const max = Math.max(...s.byHour);
  s.byHour.forEach((v, h) => {
    const bh = Math.max(10, (v / max) * maxH);
    const x = PX + h * (bw + gap);
    rrect(ctx, x, base - bh, bw, bh, [bw / 2, bw / 2, 4, 4]);
    ctx.fillStyle = h === s.peakHour ? th.accent : hexA(th.ink, h < 5 ? 0.5 : 0.28);
    ctx.fill();
  });
  [[0, '12AM'], [6, '6AM'], [12, '12PM'], [18, '6PM']].forEach(([h, l]) => {
    text(ctx, l, PX + h * (bw + gap), base + 50, { fam: 'm', size: 24, color: th.ink, alpha: 0.6 });
  });
  text(ctx, '11PM', W - PX, base + 50, { fam: 'm', size: 24, color: th.ink, alpha: 0.6, align: 'right' });

  // Weekday dots
  const wy = 1360;
  text(ctx, 'BY DAY OF THE WEEK', PX, wy - 60, { fam: 'm', size: 24, color: th.ink, spacing: 3, alpha: 0.6 });
  const wmax = Math.max(...s.byWeekday);
  const colW = CW / 7;
  'MTWTFSS'.split('').forEach((d, i) => {
    const cx = PX + colW * i + colW / 2;
    const r = 16 + 44 * Math.sqrt(s.byWeekday[i] / wmax);
    ctx.beginPath(); ctx.arc(cx, wy + 40, r, 0, Math.PI * 2);
    ctx.fillStyle = i === s.peakWeekday ? th.accent : hexA(th.ink, 0.22);
    ctx.fill();
    text(ctx, d, cx, wy + 140, { fam: 'm', size: 26, color: th.ink, align: 'center', alpha: i === s.peakWeekday ? 1 : 0.6 });
  });

  const am = s.afterMidnight * 100;
  const line = am >= 2
    ? `${am >= 10 ? Math.round(am) : am.toFixed(1)}% of messages were sent after midnight. Sleep is optional.`
    : `${WEEKDAYS[s.peakWeekday]}s hit different. And you all actually sleep.`;
  wrap(ctx, line, CW, { fam: 's', italic: true, size: 50 }).slice(0, 2)
    .forEach((l, i, arr) => text(ctx, l, PX, 1662 - (arr.length - 1 - i) * 56, { fam: 's', italic: true, size: 50, color: th.ink }));
}

function cardDay(ctx, s, th) {
  pill(ctx, 'THE DAY IT ALL WENT DOWN', PX, 300, th);
  const d = parseDay(s.busiestDay.key);
  const dd = String(d.getDate());
  text(ctx, dd, PX - 14, 720, { size: 380, color: th.ink, spacing: tight(380, 0.06) });
  const dw = measure(ctx, dd, { size: 380, spacing: tight(380, 0.06) });
  const rx = PX + dw + 24;
  const mSize = fit(ctx, MONTHS[d.getMonth()], W - PX - rx, { fam: 's', italic: true, size: 120, min: 60 });
  text(ctx, MONTHS[d.getMonth()], rx, 590, { fam: 's', italic: true, size: mSize, color: th.accent });
  text(ctx, `${WEEKDAYS[(d.getDay() + 6) % 7].toUpperCase()} · ${d.getFullYear()}`, rx + 4, 668, { fam: 'm', size: 28, color: th.ink, spacing: 3, alpha: 0.7 });

  const ratio = s.busiestDay.count / s.perDay;
  const cnt = fmt(s.busiestDay.count);
  const o = { size: 64, weight: 800, spacing: tight(64) };
  text(ctx, cnt, PX, 840, { ...o, color: th.accent });
  text(ctx, ' messages in one day.', PX + measure(ctx, cnt, o), 840, { ...o, color: th.ink });
  text(ctx, ratio >= 1.5 ? `${ratio >= 10 ? Math.round(ratio) : ratio.toFixed(1)}× a normal day. What happened?!` : 'Some days just hit different.',
    PX, 912, { fam: 's', italic: true, size: 50, color: th.ink, alpha: 0.8 });

  // Year heatmap: 12 rows (months) x 31 columns (days)
  const gy = 1060, lx = PX + 60, cell = 21, gap = 5.1;
  text(ctx, 'YOUR YEAR, DAY BY DAY', PX, gy - 34, { fam: 'm', size: 24, color: th.ink, spacing: 3, alpha: 0.6 });
  const endD = new Date(s.lastTs);
  const startMonth = s.allTime ? new Date(endD.getFullYear(), endD.getMonth() - 11, 1) : new Date(s.year, 0, 1);
  const counts = [...s.days.values()].sort((a, b) => a - b);
  const q = (p) => counts[Math.floor(p * (counts.length - 1))] || 1;
  const q1 = q(0.25), q2 = q(0.5), q3 = q(0.8);
  for (let mi = 0; mi < 12; mi++) {
    const md = new Date(startMonth.getFullYear(), startMonth.getMonth() + mi, 1);
    const y = gy + mi * (cell + gap);
    text(ctx, MONTHS[md.getMonth()][0], PX + 8, y + cell / 2 + 1, { fam: 'm', size: 22, color: th.ink, base: 'middle', alpha: 0.6 });
    const dim = new Date(md.getFullYear(), md.getMonth() + 1, 0).getDate();
    for (let di = 0; di < dim; di++) {
      const k = `${md.getFullYear()}-${pad2(md.getMonth() + 1)}-${pad2(di + 1)}`;
      const v = s.days.get(k) || 0;
      const x = lx + di * (cell + gap);
      rrect(ctx, x, y, cell, cell, 6);
      ctx.fillStyle = v === 0 ? hexA(th.ink, 0.08) : v <= q1 ? hexA(th.accent, 0.3) : v <= q2 ? hexA(th.accent, 0.55) : v <= q3 ? hexA(th.accent, 0.8) : th.accent;
      ctx.fill();
      if (k === s.busiestDay.key) { ctx.lineWidth = 4; ctx.strokeStyle = th.ink; rrect(ctx, x - 4, y - 4, cell + 8, cell + 8, 9); ctx.stroke(); }
    }
  }

  const sy = 1480;
  rule(ctx, sy, th, 0.25);
  const half = CW / 2;
  text(ctx, 'LONGEST STREAK', PX, sy + 60, { fam: 'm', size: 24, color: th.ink, spacing: 3, alpha: 0.65 });
  text(ctx, `${s.streak.len}`, PX, sy + 180, { size: 120, color: th.ink, spacing: tight(120) });
  text(ctx, s.streak.len === 1 ? 'day' : 'days', PX + measure(ctx, `${s.streak.len}`, { size: 120, spacing: tight(120) }) + 14, sy + 180, { fam: 's', italic: true, size: 64, color: th.ink });
  if (s.activeDays >= s.spanDays) {
    // Perfect year: no silent day at all.
    text(ctx, 'SILENT DAYS', PX + half, sy + 60, { fam: 'm', size: 24, color: th.ink, spacing: 3, alpha: 0.65 });
    text(ctx, '0', PX + half, sy + 180, { size: 120, color: th.accent, spacing: tight(120) });
    text(ctx, 'not one.', PX + half + measure(ctx, '0', { size: 120 }) + 18, sy + 180, { fam: 's', italic: true, size: 64, color: th.ink });
  } else {
    text(ctx, 'DAYS WITH TEXTS', PX + half, sy + 60, { fam: 'm', size: 24, color: th.ink, spacing: 3, alpha: 0.65 });
    text(ctx, `${s.activeDays}`, PX + half, sy + 180, { size: 120, color: th.ink, spacing: tight(120) });
    text(ctx, `/ ${s.spanDays}`, PX + half + measure(ctx, `${s.activeDays}`, { size: 120, spacing: tight(120) }) + 14, sy + 180, { fam: 's', italic: true, size: 64, color: th.ink });
  }
}

function cardEmoji(ctx, s, th) {
  pill(ctx, 'YOUR LANGUAGE WAS', PX, 300, th);
  const [top, ...rest] = s.topEmojis;
  starburst(ctx, W / 2, 700, 330, 270, 18, th.accent, 0.1);
  ctx.beginPath(); ctx.arc(W / 2, 700, 250, 0, Math.PI * 2); ctx.lineWidth = 3; ctx.strokeStyle = hexA(C.ink, 0.9); ctx.setLineDash([2, 14]); ctx.lineCap = 'round'; ctx.stroke(); ctx.setLineDash([]);
  emoji(ctx, top.e, W / 2, 700, 330);

  const n = `×${fmt(top.n)}`;
  text(ctx, n, W / 2, 1180, { size: 150, color: th.ink, align: 'center', spacing: tight(150) });
  if (top.top && s.people.length > 1) {
    text(ctx, `mostly thanks to ${top.top.name} (${fmt(top.top.n)})`, W / 2, 1262, { fam: 's', italic: true, size: 54, color: th.ink, align: 'center' });
  }
  const tiles = rest.slice(0, 4);
  const tg = 22, tw = (CW - tg * 3) / 4, ty = 1350, thh = 250;
  tiles.forEach((t, i) => {
    const x = PX + i * (tw + tg);
    rrect(ctx, x, ty, tw, thh, 40); ctx.fillStyle = C.ink; ctx.fill();
    text(ctx, `#${i + 2}`, x + 28, ty + 50, { fam: 'm', size: 24, color: C.cream, alpha: 0.55 });
    emoji(ctx, t.e, x + tw / 2, ty + 128, 100);
    text(ctx, fmt(t.n), x + tw / 2, ty + 218, { fam: 'm', size: 28, color: C.cream, align: 'center' });
  });
  text(ctx, `${fmt(s.totalEmojis)} EMOJIS SENT IN TOTAL`, W / 2, 1670, { fam: 'm', size: 26, color: th.ink, align: 'center', spacing: 3, alpha: 0.8 });
}

function cardWords(ctx, s, th) {
  pill(ctx, 'SAID IT A LOT', PX, 300, th);
  text(ctx, 'Word of the year:', PX, 470, { fam: 's', italic: true, size: 92, color: th.ink });
  const [top, ...rest] = s.topWords;
  const q = { fam: 's', italic: true, size: 300 };
  const qw = measure(ctx, '“', q);
  const size = fit(ctx, top.w, CW - qw * 2, { size: 290, min: 110, tight: true });
  const wy = 470 + 90 + size * 0.8;
  text(ctx, '“', PX - 10, wy + 20, { ...q, color: th.accent });
  text(ctx, top.w, PX + qw - 6, wy, { size, color: th.ink, spacing: tight(size, 0.04) });
  const ew = measure(ctx, top.w, { size, spacing: tight(size, 0.04) });
  text(ctx, '”', PX + qw + ew, wy + 20, { ...q, color: th.accent });
  text(ctx, `SAID ${fmt(top.n)} TIMES`, PX, wy + 90, { fam: 'm', size: 30, color: th.accent, spacing: 4 });

  // Pill cloud
  let x = PX, y = wy + 190;
  const ph = 104, pg = 22;
  for (const [i, w] of rest.slice(0, 9).entries()) {
    const wo = { size: 50, weight: 700, spacing: -1 };
    const co = { fam: 'm', size: 26 };
    const pw = measure(ctx, w.w, wo) + measure(ctx, fmt(w.n), co) + 92;
    if (x + pw > W - PX) { x = PX; y += ph + pg; }
    if (y > 1500) break;
    const filled = i < 2;
    rrect(ctx, x, y, pw, ph, ph / 2);
    if (filled) { ctx.fillStyle = th.accent; ctx.fill(); }
    else { ctx.lineWidth = 2.5; ctx.strokeStyle = hexA(th.ink, 0.45); ctx.stroke(); }
    text(ctx, w.w, x + 36, y + ph / 2 + 2, { ...wo, color: filled ? C.ink : th.ink, base: 'middle' });
    text(ctx, fmt(w.n), x + pw - 34, y + ph / 2 + 2, { ...co, color: filled ? C.ink : th.ink, base: 'middle', align: 'right', alpha: 0.6 });
    x += pw + pg;
  }
  const every = (s.spanDays * 86400000) / top.n;
  const line = `“${top.w}” was said once every ${fmtDuration(every)}.`;
  wrap(ctx, line, CW, { fam: 's', italic: true, size: 52 }).slice(0, 2)
    .forEach((l, i, arr) => text(ctx, l, PX, 1650 - (arr.length - 1 - i) * 58, { fam: 's', italic: true, size: 52, color: th.ink }));
}

function cardAward(ctx, s, th, a) {
  const cx = W / 2, cy = 640;
  // Medal: ring text + disc + emoji
  ctx.beginPath(); ctx.arc(cx, cy, 300, 0, Math.PI * 2); ctx.lineWidth = 3; ctx.strokeStyle = hexA(th.ring, 0.35); ctx.stroke();
  circleText(ctx, `${a.title.toUpperCase()} ✦ `, cx, cy, 262, { fam: 'm', size: 34, weight: 500, color: th.ring });
  ctx.beginPath(); ctx.arc(cx, cy, 214, 0, Math.PI * 2); ctx.fillStyle = th.ring; ctx.fill();
  emoji(ctx, a.emoji, cx, cy, 230);

  const intro = `AND ${a.title.toUpperCase()} GOES TO`;
  const io = { fam: 'm', size: 30, spacing: 4 };
  const iSize = fit(ctx, intro, CW, { ...io, min: 20 });
  text(ctx, intro, cx, 1040, { ...io, size: iSize, color: th.ink, align: 'center', alpha: 0.75 });
  const n = fitWrap(ctx, a.winner, CW, 1, { size: 220, min: 90, tight: true });
  text(ctx, n.lines[0], cx, 1060 + n.size * 0.82, { ...n.o, color: th.ink, align: 'center' });

  const by = 1330;
  rrect(ctx, PX, by, CW, 300, 44); ctx.fillStyle = hexA(th.ink === C.ink ? C.ink : '#FFFFFF', th.ink === C.ink ? 0.09 : 0.1); ctx.fill();
  const vs = fit(ctx, a.value, 330, { size: 150, min: 80, tight: true });
  text(ctx, a.value, PX + 48, by + 150 + vs * 0.36, { size: vs, color: th.ink, spacing: tight(vs) });
  const vw = measure(ctx, a.value, { size: vs, spacing: tight(vs) });
  const capX = PX + 48 + vw + 36;
  const capW = W - PX - 44 - capX;
  let co = { fam: 's', italic: true, size: 46 };
  let lines = wrap(ctx, a.caption, capW, co);
  if (lines.length > 4) { co = { ...co, size: 38 }; lines = wrap(ctx, a.caption, capW, co); }
  const lh = co.size * 1.08;
  const ly0 = by + 150 - ((lines.length - 1) * lh) / 2 + co.size * 0.3;
  lines.slice(0, 5).forEach((l, i) => text(ctx, l, capX, ly0 + i * lh, { ...co, color: th.ink }));

  if (a.runnerUp) {
    text(ctx, `RUNNER-UP: ${a.runnerUp.name.toUpperCase()} · ${a.runnerUp.value}`, cx, 1688, { fam: 'm', size: 26, color: th.ink, align: 'center', spacing: 3, alpha: 0.7 });
  }
}

function tile(ctx, x, y, w, h, fill) {
  rrect(ctx, x, y, w, h, 40);
  ctx.fillStyle = fill;
  ctx.fill();
}

function cardSummary(ctx, s, th) {
  text(ctx, `${s.yearLabel} · THE FULL RECEIPT`, PX, 292, { fam: 'm', size: 28, color: th.accent, spacing: 4 });
  const t = fitWrap(ctx, s.name, CW, 1, { size: 130, min: 48, tight: true });
  text(ctx, t.lines[0], PX - 4, 300 + t.size * 0.95, { ...t.o, color: th.ink });
  text(ctx, `${s.people.length} people. ${compact(s.total)} messages. Zero chill.`, PX, 300 + t.size * 0.95 + 74,
    { fam: 's', italic: true, size: 50, color: th.ink, alpha: 0.85 });

  const g = 22;
  let y = 560;
  // Row 1: main character + top emoji
  const top = s.people[0];
  const w1 = 560, w2 = CW - w1 - g, h1 = 320;
  tile(ctx, PX, y, w1, h1, C.lime);
  text(ctx, s.people.length > 1 ? 'MAIN CHARACTER' : 'TEXTED THE MOST', PX + 40, y + 64, { fam: 'm', size: 24, color: C.ink, spacing: 3 });
  const ns = fit(ctx, top.short, w1 - 80, { size: 120, min: 56, tight: true });
  text(ctx, truncate(ctx, top.short, w1 - 80, { size: ns, spacing: tight(ns) }), PX + 36, y + 120 + ns * 0.75, { size: ns, color: C.ink, spacing: tight(ns) });
  text(ctx, `${fmt(top.count)} MSGS · ${Math.round(top.share * 100)}%`, PX + 40, y + h1 - 44, { fam: 'm', size: 26, color: C.ink, spacing: 2 });
  tile(ctx, PX + w1 + g, y, w2, h1, C.pink);
  text(ctx, 'TOP EMOJI', PX + w1 + g + 36, y + 64, { fam: 'm', size: 24, color: C.ink, spacing: 3 });
  if (s.topEmojis[0]) {
    emoji(ctx, s.topEmojis[0].e, PX + w1 + g + w2 / 2, y + 168, 130);
    text(ctx, `×${compact(s.topEmojis[0].n)}`, PX + w1 + g + w2 / 2, y + h1 - 40, { fam: 'm', size: 30, color: C.ink, align: 'center' });
  }
  y += h1 + g;

  // Row 2: three stats
  const w3 = (CW - g * 2) / 3, h2 = 230;
  const stats3 = [
    [C.cobalt, C.cream, 'MESSAGES', compact(s.total)],
    [C.cream, C.ink, 'PEAK HOUR', hourLabel(s.peakHour)],
    [C.violet, C.cream, 'BEST STREAK', `${s.streak.len}d`],
  ];
  stats3.forEach(([bg, ink, label, val], i) => {
    const x = PX + i * (w3 + g);
    tile(ctx, x, y, w3, h2, bg);
    text(ctx, label, x + 32, y + 58, { fam: 'm', size: 22, color: ink, spacing: 3, alpha: 0.85 });
    const vs = fit(ctx, val, w3 - 60, { size: 92, min: 48, tight: true });
    text(ctx, val, x + 28, y + h2 - 44, { size: vs, color: ink, spacing: tight(vs) });
  });
  y += h2 + g;

  // Row 3: awards
  const h3 = 1704 - y;
  tile(ctx, PX, y, CW, h3, C.cream);
  text(ctx, 'THE AWARDS', PX + 40, y + 66, { fam: 'm', size: 24, color: C.ink, spacing: 3 });
  const word = s.topWords[0];
  if (word) {
    const wl = `WORD OF THE YEAR: “${word.w.toUpperCase()}”`;
    text(ctx, truncate(ctx, wl, CW - 360, { fam: 'm', size: 22, spacing: 2 }), W - PX - 40, y + 66, { fam: 'm', size: 22, color: C.ink, spacing: 2, align: 'right', alpha: 0.6 });
  }
  const awards = s.awards.slice(0, 6);
  const rh = Math.min(92, (h3 - 110) / Math.max(1, awards.length));
  let ay = y + 110;
  awards.forEach((a, i) => {
    if (i) { ctx.fillStyle = hexA(C.ink, 0.12); ctx.fillRect(PX + 40, ay, CW - 80, 2); }
    emoji(ctx, a.emoji, PX + 76, ay + rh / 2, 50);
    const titleO = { size: 40, weight: 600, spacing: -1 };
    const nameO = { size: 42, weight: 800, spacing: -1 };
    const name = truncate(ctx, a.winner, 300, nameO);
    const nw = measure(ctx, name, nameO);
    text(ctx, truncate(ctx, a.title.replace(/^The /, ''), CW - 220 - nw, titleO), PX + 130, ay + rh / 2 + 2, { ...titleO, color: C.ink, base: 'middle' });
    text(ctx, name, W - PX - 40, ay + rh / 2 + 2, { ...nameO, color: C.ink, base: 'middle', align: 'right' });
    ay += rh;
  });
}

// ---------- public API ----------

/** Card specs for a stats object, in story order. */
export function buildCards(s) {
  const cards = [];
  cards.push({ id: 'cover', theme: THEMES.cover, draw: cardCover });
  cards.push({ id: 'messages', theme: THEMES.messages, draw: cardMessages });
  if (s.people.length >= 2) cards.push({ id: 'people', theme: THEMES.people, draw: cardPeople });
  cards.push({ id: 'rhythm', theme: THEMES.rhythm, draw: cardRhythm });
  if (s.busiestDay.key) cards.push({ id: 'day', theme: THEMES.day, draw: cardDay });
  if (s.topEmojis.length >= 5) cards.push({ id: 'emoji', theme: THEMES.emoji, draw: cardEmoji });
  if (s.topWords.length >= 4) cards.push({ id: 'words', theme: THEMES.words, draw: cardWords });
  s.awards.forEach((a, i) => {
    cards.push({
      id: 'award-' + a.id, award: a, awardIndex: i, theme: AWARD_THEMES[i % AWARD_THEMES.length],
      draw: (ctx, st, th) => cardAward(ctx, st, th, a),
    });
  });
  cards.push({ id: 'summary', theme: THEMES.summary, draw: cardSummary });
  return cards;
}

export function renderCard(card, s, index, total, canvas = document.createElement('canvas')) {
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const th = card.theme;
  ctx.save();
  background(ctx, th);
  const right = card.award ? `AWARD ${pad2(card.awardIndex + 1)}/${pad2(s.awards.length)}` : `${pad2(index + 1)}/${pad2(total)}`;
  header(ctx, th, right);
  card.draw(ctx, s, th);
  footer(ctx, th, s);
  grain(ctx);
  ctx.restore();
  return canvas;
}

export async function loadFonts() {
  if (!document.fonts) return;
  await Promise.all([
    document.fonts.load('800 100px "Bricolage Grotesque"'),
    document.fonts.load('600 100px "Bricolage Grotesque"'),
    document.fonts.load('italic 400 100px "Instrument Serif"'),
    document.fonts.load('500 30px "DM Mono"'),
  ]).catch(() => {});
}

export function canvasToBlob(canvas, type = 'image/png', q) {
  return new Promise((res) => canvas.toBlob(res, type, q));
}
