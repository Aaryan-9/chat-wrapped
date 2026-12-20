// Dev helper: node tools/analyze.js <export.zip|.txt>  -> prints stats summary (no message contents)
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { isZip, extractChatText } from '../js/zip.js';
import { parseChat, chatNameFromFilename } from '../js/parser.js';
import { computeStats } from '../js/stats.js';
const file = process.argv[2];
const b = readFileSync(file);
const buf = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
let text = isZip(buf) ? (await extractChatText(buf)).text : new TextDecoder().decode(buf);
const lines = text.split('\n');
console.log('lines', lines.length, '| first header shape:', lines.slice(0, 3).map((l) => l.slice(0, 24).replace(/[A-Za-z]/g, 'x')).join(' || '));
const p = parseChat(text);
console.log('order', p.order, '| msgs', p.messages.length, '| system', p.systemCount);
const years = {}; for (const m of p.messages) { const y = new Date(m.ts).getFullYear(); years[y] = (years[y] || 0) + 1; }
console.log('by year', years);
const s = computeStats(p.messages, { name: chatNameFromFilename(basename(file)) });
console.log('name', s.name, '| label', s.yearLabel, '| total', s.total, '| people', s.people.length, '| media', s.totalMedia, '| deleted', s.totalDeleted);
console.log('top people', s.people.slice(0, 8).map((x) => `${x.short}:${x.count}`).join(', '));
console.log('peak', s.peakHour, 'busiest', s.busiestDay, 'streak', s.streak.len, 'emojis', s.topEmojis.slice(0, 5).map((e) => e.e + e.n).join(' '));
console.log('words', s.topWords.slice(0, 10).map((w) => w.w + ':' + w.n).join(' '));
for (const a of s.awards) console.log(' ', a.emoji, a.title, '->', a.winner, a.value);
