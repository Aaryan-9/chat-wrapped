import { parseChat, chatNameFromFilename } from '../js/parser.js';
import { computeStats } from '../js/stats.js';
import { generateDemoChat } from '../js/demo.js';
import assert from 'node:assert/strict';

let failures = 0;
function t(name, fn) {
  try { fn(); console.log('  ok   ' + name); }
  catch (e) { failures++; console.log('  FAIL ' + name + '\n       ' + e.message); }
}

const NNBSP = ' ', LRM = '‎';

t('android 12h dd/mm/yy with narrow nbsp', () => {
  const { messages, order } = parseChat(
    `31/12/26, 10:45${NNBSP}pm - Rahul: bro where r u\n` +
    `31/12/26, 10:46${NNBSP}pm - Priya: coming\nsecond line\n` +
    `13/01/26, 9:05${NNBSP}am - Rahul added Priya\n` +
    `13/01/26, 9:06${NNBSP}am - Rahul: <Media omitted>`);
  assert.equal(order, 'DMY');
  assert.equal(messages.length, 3);
  const p = messages.find((m) => m.author === 'Priya');
  assert.equal(p.text, 'coming\nsecond line');
  assert.equal(new Date(p.ts).getHours(), 22);
  assert.equal(messages.find((m) => m.type === 'media').author, 'Rahul');
});

t('ios bracket format with seconds + LRM system lines', () => {
  const { messages, systemCount } = parseChat(
    `[31/12/26, 10:45:12 PM] Goa Gang: ${LRM}Messages and calls are end-to-end encrypted.\n` +
    `[31/12/26, 10:45:13 PM] Rahul Sharma: hey\n` +
    `${LRM}[31/12/26, 10:46:00 PM] Priya: ${LRM}image omitted\n` +
    `[01/01/27, 12:00:01 AM] Priya: happy new year!! 🎉\n` +
    `[01/01/27, 12:01:01 AM] Goa Gang: ${LRM}Rahul Sharma added Dev`);
  assert.equal(messages.length, 3);
  assert.equal(systemCount, 2);
  assert.equal(messages[1].type, 'media');
  assert.equal(new Date(messages[2].ts).getHours(), 0);
  assert.equal(new Date(messages[2].ts).getFullYear(), 2027);
});

t('real iOS shape: CRLF, NNBSP, LRM media + group-name system lines', () => {
  const N = '\u202f';
  const { messages, systemCount } = parseChat(
    `[09/08/26, 12:18:18${N}PM] Squad: ${LRM}Messages and calls are end-to-end encrypted.\r\n` +
    `[09/08/26, 12:18:19${N}PM] Squad: ${LRM}Kiran created this group.\r\n` +
    `[09/08/26, 12:18:20${N}PM] Squad: ${LRM}Kiran changed the group name to “x: y”\r\n` +
    `${LRM}[24/10/26, 7:49:06${N}PM] Kiran: ${LRM}sticker omitted\r\n` +
    `[24/10/26, 7:49:08${N}PM] Ishaan College CSE: hello\r\nsecond line\r\n` +
    `[24/10/26, 7:50:00${N}PM] Vikram: ${LRM}Missed video call, ${LRM}${LRM}2 min\r\n`);
  assert.equal(systemCount, 4);
  assert.deepEqual(messages.map((m) => m.author), ['Kiran', 'Ishaan College CSE']);
  assert.equal(messages[0].type, 'media');
  assert.equal(messages[1].text, 'hello\nsecond line');
  assert.equal(new Date(messages[1].ts).getSeconds(), 8);
});

t('US m/d/yy format detected', () => {
  const { order, messages } = parseChat(
    `12/31/26, 10:45 PM - A: x\n12/31/26, 10:46 PM - B: y\n1/2/27, 9:00 AM - A: z`);
  assert.equal(order, 'MDY');
  assert.equal(new Date(messages[0].ts).getDate(), 31);
});

t('24h dotted german-style format', () => {
  const { messages } = parseChat(`31.12.26, 22:45 - Anna: hallo\n31.12.26, 23:59 - Ben: prost`);
  assert.equal(messages.length, 2);
  assert.equal(new Date(messages[1].ts).getMinutes(), 59);
});

t('deleted + edited markers', () => {
  const { messages } = parseChat(
    `01/02/26, 10:00 - A: This message was deleted\n01/02/26, 10:01 - B: hello <This message was edited>`);
  assert.equal(messages[0].type, 'deleted');
  assert.equal(messages[1].text, 'hello');
  assert.equal(messages[1].edited, true);
});

t('names with colons in text, system with colon', () => {
  const { messages } = parseChat(
    `01/02/26, 10:00 - Rahul changed the subject from "a" to "b: c"\n01/02/26, 10:01 - Sam Lefty: time: 5pm`);
  assert.equal(messages.length, 1);
  assert.equal(messages[0].author, 'Sam Lefty');
  assert.equal(messages[0].text, 'time: 5pm');
});

t('chat name from filename', () => {
  assert.equal(chatNameFromFilename('WhatsApp Chat with Goa Gang.txt'), 'Goa Gang');
  assert.equal(chatNameFromFilename('WhatsApp Chat - Goa Gang.zip'), 'Goa Gang');
  assert.equal(chatNameFromFilename('_chat.txt'), '');
  assert.equal(chatNameFromFilename('WhatsApp Chat - Vikram, Kiran, Ishaan, Meera.zip'), 'Vikram, Kiran, Ishaan & Meera');
});

console.log('\nDemo chat:');
const t0 = Date.now();
const demo = generateDemoChat(2026, new Date(2026, 11, 20));
const parsed = parseChat(demo.text);
const s = computeStats(parsed.messages, { year: 2026, name: chatNameFromFilename(demo.filename) });
console.log(`  parsed ${parsed.messages.length} msgs (${parsed.systemCount} system) + stats in ${Date.now() - t0}ms`);
console.log('  name', s.name, '| total', s.total, '| words', s.totalWords, '| media', s.totalMedia, '| deleted', s.totalDeleted);
console.log('  people', s.people.map((p) => `${p.short}:${p.count}`).join(', '));
console.log('  peak hour', s.peakHour, '| weekday', s.peakWeekday, '| busiest', s.busiestDay, '| streak', s.streak.len, '| afterMidnight', s.afterMidnight.toFixed(3));
console.log('  emojis', s.topEmojis.slice(0, 6).map((e) => `${e.e}${e.n}`).join(' '));
console.log('  words', s.topWords.slice(0, 8).map((w) => `${w.w}:${w.n}`).join(' '));
for (const a of s.awards) console.log(`  ${a.emoji} ${a.title} -> ${a.winner} (${a.value}) ru=${a.runnerUp?.name}:${a.runnerUp?.value}`);
console.log(failures ? `\n${failures} FAILED` : '\nall passed');
process.exit(failures ? 1 : 0);
