// Turns parsed messages into Wrapped stats + awards. Pure functions, runs in browser and Node.

const DAY = 86400000;
const MIN = 60000;
const HOUR = 3600000;

const STOP = new Set(`
a an the and or but if so of to in on at by for with from up down out over under about into than then
is am are was were be been being do does did done have has had having will would can could should shall may might must
i me my mine we us our ours you your yours he him his she her hers it its they them their theirs this that these those
what which who whom whose when where why how all any both each few more most other some such no nor not only own same
too very just also now here there again once ever even still yet get got go going gone come came let lets make made
yes yeah yea yep ok okay okk ohk hmm hmmm umm uh oh ohh ah im ive id ill dont didnt doesnt isnt wasnt cant wont its thats
there's what's it's i'm don't didn't can't won't that's you're i've i'll i'd he's she's we're they're isn't wasn't aren't
like one two really know think want need see say said tell told way well back good time day today tomorrow yesterday
hai hain ha haan han hn ka ke ki ko se me mein main mai mujhe mere mera meri hum humne tum tu tune aap ap ye yeh wo woh vo
kya kyu kyun kyon nahi nhi nai na bhi toh tha thi the ho hu hoon hua hui raha rahi rahe kar karo kr kro kiya kuch koi
aur ab jo par pe bas abhi sab ek hi ja jaa de do le lo gaya gayi gya gyi wala wali wale kaise kaisa kab kaha kahan tera teri
tere apna apni uska uski unka unki iska iski isko usko hoga hogi hoti hota thik theek acha achha accha bol bolo bola
ne liye lie kal aaj jab tab fir phir sirf bohot bahut bht kafi rha rhe rhi rahe rhai krna karna krne karne krke karke
kiya kiye diya diye dena dene liya lena hona hone hoke jana jaana jane gye gaye aaya aya ayega aayega aaja aao chal chalo
pta pata mai mei usne maine tune apne isme usme wahi yahi kuchh koyi kon kaun kese kaisi kitna kitne iss uss yar
bhai's ki's dekh dekho bata batao bolo tho
omitted media deleted message edited null https http www com attached image video sticker audio document
`.trim().split(/\s+/));

const LAUGH_RE = /(?:(?:^|[^\p{L}])(?:a?ha){2,}h?(?![\p{L}])|(?:^|[^\p{L}])(?:he){2,}(?![\p{L}])|(?:^|[^\p{L}])lo+l+(?![\p{L}])|lmf?a+o+|rofl|\u{1F602}|\u{1F923}|\u{1F480}|\u{1F62D}|\u{1F606})/iu;
const LAUGH_STRIP_RE = /(?:a?ha){2,}h?|(?:he){2,}|lo+l+|lmf?a+o+|rofl|\p{Extended_Pictographic}|[\s\p{P}]/giu;

const DRY = new Set(['ok', 'okay', 'okk', 'okkk', 'ohk', 'ohkk', 'k', 'kk', 'hmm', 'hm', 'hmmm', 'hmmmm', 'haan', 'han',
  'ya', 'yaa', 'yeah', 'yep', 'yes', 'no', 'nope', 'nah', 'achha', 'accha', 'acha', 'acchha', 'thik', 'theek', 'thk', 'fine',
  'cool', 'nice', 'oh', 'ohh', 'sure', 'hn', 'ji', 'done', '\u{1F44D}', 'right', 'same', 'lol']);

const HEARTS = new Set(['❤', '\u{1F495}', '\u{1F496}', '\u{1F497}', '\u{1F493}', '\u{1F49E}', '\u{1F498}', '\u{1F49D}',
  '\u{1FA77}', '\u{1F9E1}', '\u{1F49B}', '\u{1F49A}', '\u{1F499}', '\u{1F49C}', '\u{1F90D}', '\u{1F5A4}', '\u{1F90E}',
  '\u{1F60D}', '\u{1F970}', '\u{1F618}', '\u{1F979}', '\u{1FAF6}', '♥', '\u{1F48C}']);

const EMOJI_RE = /\p{Extended_Pictographic}/u;
const BOTS = /^(meta ai|whatsapp|chatgpt)$/i;

// Swears are counted (for the Sailor Mouth award) and masked on cards: "b**".
const SWEARS = new Set(`bc mc bkl mkc bsdk bsdke bhosdike bhosdi bhosdk bhosda chutiya chutiye chutiyo chutiyap chut
lode lavde lawde lawda lavda lund lauda laude lodu madarchod madarchood behenchod bhenchod bhanchod gandu gaand gaandu
randi randwa harami haramkhor kamina kamine kamini tatti jhant jhaat chodu chod fuck fucking fucked fucker motherfucker
shit bullshit bitch bitches bastard asshole dick dickhead wtf stfu bloody`.split(/\s+/));
export const maskWord = (w) => (SWEARS.has(w) ? w[0] + '*'.repeat(Math.max(2, w.length - 1)) : w);
const SEGMENTER = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;

function graphemes(text) {
  if (SEGMENTER) return Array.from(SEGMENTER.segment(text), (s) => s.segment);
  return Array.from(text);
}

function emojiKey(g) {
  return g.replace(/[️\u{1F3FB}-\u{1F3FF}]/gu, '');
}

export function emojiDisplay(key) {
  const cps = Array.from(key);
  if (cps.length === 1 && cps[0].codePointAt(0) < 0x1f000) return key + '️';
  return key;
}

const pad = (n) => String(n).padStart(2, '0');
export const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dayNum = (d) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY);

export function wrappedYear(now = new Date()) {
  // In January people still want last year's Wrapped.
  return now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
}

export function shortNames(names) {
  const firsts = {};
  for (const n of names) {
    const f = n.split(/\s+/)[0];
    firsts[f] = (firsts[f] || 0) + 1;
  }
  const out = {};
  for (const n of names) {
    const parts = n.split(/\s+/);
    let s;
    if (/^[+\d~]/.test(n)) s = n; // phone numbers
    else if (firsts[parts[0]] > 1 && parts[1]) s = `${parts[0]} ${parts[1][0]}.`;
    else s = parts[0];
    out[n] = s.length > 18 ? s.slice(0, 17) + '…' : s;
  }
  return out;
}

function median(arr) {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function fmtDuration(ms) {
  const s = ms / 1000;
  if (s < 60) return `${Math.max(1, Math.round(s))}s`;
  const m = s / 60;
  if (m < 60) return `${Math.round(m)} min`;
  const h = m / 60;
  if (h < 24) return `${h < 10 ? h.toFixed(1).replace(/\.0$/, '') : Math.round(h)} hr`;
  return `${Math.round(h / 24)} days`;
}

const pct = (x) => {
  const v = x * 100;
  return v >= 10 || v === 0 ? Math.round(v) : Math.round(v * 10) / 10;
};

function newPerson(name) {
  return {
    name, count: 0, texts: 0, words: 0, media: 0, deleted: 0, edited: 0, night: 0, early: 0, questions: 0,
    laughsSent: 0, laughsReceived: 0, mentions: 0, swears: 0, starts: 0, kills: 0, replies: [], bursts: 0, dry: 0, hearts: 0,
    emojis: new Map(),
  };
}

/**
 * @param {Array} allMessages parsed messages (sorted)
 * @param {{name?:string, year?:number}} opts
 */
export function computeStats(allMessages, opts = {}) {
  const year = opts.year ?? wrappedYear();
  allMessages = allMessages.filter((m) => !BOTS.test(m.author));
  let msgs = allMessages.filter((m) => new Date(m.ts).getFullYear() === year);
  let allTime = false;
  if (msgs.length < 30) { msgs = allMessages; allTime = true; }
  if (!msgs.length) return null;

  const firstTs = msgs[0].ts, lastTs = msgs[msgs.length - 1].ts;
  const y0 = new Date(firstTs).getFullYear(), y1 = new Date(lastTs).getFullYear();
  const yearLabel = allTime ? (y0 === y1 ? String(y0) : `${y0}–${String(y1).slice(-2)}`) : String(year);

  const people = new Map();
  const P = (n) => { let p = people.get(n); if (!p) { p = newPerson(n); people.set(n, p); } return p; };

  const byHour = new Array(24).fill(0);
  const byWeekday = new Array(7).fill(0); // 0 = Monday
  const byMonth = new Array(12).fill(0);
  const days = new Map();
  const emojis = new Map();
  const emojiPeople = new Map(); // emoji -> Map(person -> n)
  const words = new Map();
  let totalWords = 0, totalMedia = 0, totalDeleted = 0, laughs = 0, totalEmojis = 0;

  // Participant names: kept out of the word cloud, counted as mentions instead.
  const nameTokens = new Set();
  const firstTok = new Map(); // first-name token -> author (null if ambiguous)
  for (const a of new Set(msgs.map((m) => m.author))) {
    const toks = a.toLowerCase().match(/[\p{L}]+/gu) || [];
    toks.forEach((t) => nameTokens.add(t));
    const f = toks[0];
    if (f && f.length >= 3) firstTok.set(f, firstTok.has(f) ? null : a);
  }

  let burstAuthor = null, burstLen = 0, burstPrevTs = 0;
  let lastJoke = -1;
  const credited = new Set();

  for (let i = 0; i < msgs.length; i++) {
    const m = msgs[i];
    const p = P(m.author);
    const d = new Date(m.ts);
    const h = d.getHours();
    p.count++;
    byHour[h]++;
    byWeekday[(d.getDay() + 6) % 7]++;
    byMonth[d.getMonth()]++;
    const dk = dayKey(d);
    days.set(dk, (days.get(dk) || 0) + 1);
    if (h < 5) p.night++;
    else if (h < 9) p.early++;
    if (m.edited) p.edited++;

    const prev = i > 0 ? msgs[i - 1] : null;
    const next = i < msgs.length - 1 ? msgs[i + 1] : null;
    const gapBefore = prev ? m.ts - prev.ts : Infinity;
    const gapAfter = next ? next.ts - m.ts : Infinity;

    // Replies
    if (prev && prev.author !== m.author && gapBefore < 12 * HOUR) p.replies.push(Math.min(gapBefore, HOUR));
    // Spark: revives a dead chat and someone answers within 30 min
    if (gapBefore >= 4 * HOUR && next && next.author !== m.author && gapAfter <= 30 * MIN) p.starts++;
    // Killer: daytime message followed by 3h+ of silence
    if (next && gapAfter >= 3 * HOUR && h >= 9 && h <= 20) p.kills++;
    // Bursts: 4+ in a row, each within 3 min
    if (m.author === burstAuthor && m.ts - burstPrevTs <= 3 * MIN) {
      burstLen++;
      if (burstLen === 4) p.bursts++;
    } else { burstAuthor = m.author; burstLen = 1; }
    burstPrevTs = m.ts;

    if (m.type === 'media') { p.media++; totalMedia++; continue; }
    if (m.type === 'deleted') { p.deleted++; totalDeleted++; continue; }

    const text = m.text;
    p.texts++;
    const toks = text.split(/\s+/).filter(Boolean);
    p.words += toks.length;
    totalWords += toks.length;
    if (text.includes('?')) p.questions++;

    const norm = text.toLowerCase().replace(/[.!,~\s]+$/g, '').trim();
    if (DRY.has(norm) || /^h+m+$/.test(norm) || /^o?k+$/.test(norm)) p.dry++;

    // Laughs & comedian credit
    const isLaugh = LAUGH_RE.test(text);
    if (isLaugh) {
      p.laughsSent++;
      laughs++;
      if (lastJoke >= 0) {
        const j = msgs[lastJoke];
        const key = lastJoke + '|' + m.author;
        if (j.author !== m.author && m.ts - j.ts <= 10 * MIN && !credited.has(key)) {
          credited.add(key);
          P(j.author).laughsReceived++;
        }
      }
    }
    const laughOnly = isLaugh && text.replace(LAUGH_STRIP_RE, '').length === 0;
    if (!laughOnly) lastJoke = i;

    // Emojis
    for (const g of graphemes(text)) {
      if (!EMOJI_RE.test(g)) continue;
      const k = emojiKey(g);
      if (!k) continue;
      emojis.set(k, (emojis.get(k) || 0) + 1);
      p.emojis.set(k, (p.emojis.get(k) || 0) + 1);
      let ep = emojiPeople.get(k);
      if (!ep) { ep = new Map(); emojiPeople.set(k, ep); }
      ep.set(m.author, (ep.get(m.author) || 0) + 1);
      if (HEARTS.has(k)) p.hearts++;
      totalEmojis++;
    }

    // Words
    if (!/^https?:\/\//i.test(text)) {
      const ws = text.toLowerCase().replace(/https?:\/\/\S+/g, ' ').match(/[\p{L}\p{M}]+(?:'[\p{L}]+)?/gu) || [];
      for (const w of ws) {
        if (nameTokens.has(w)) {
          const who = firstTok.get(w);
          if (who && who !== m.author) P(who).mentions++;
          continue;
        }
        if (SWEARS.has(w)) { p.swears++; continue; }
        if (w.length < 3 || STOP.has(w) || /^(?:a?ha){2,}h?$|^(?:he){2,}$|^lo+l+$|^h+m+$/.test(w)) continue;
        words.set(w, (words.get(w) || 0) + 1);
      }
    }
  }

  const total = msgs.length;
  const names = [...people.keys()];
  const short = shortNames(names);
  const list = [...people.values()].sort((a, b) => b.count - a.count);
  for (const p of list) {
    p.short = short[p.name];
    p.share = p.count / total;
    // Capped mean: robust to sleep gaps and works with minute-resolution (Android) timestamps.
    p.avgReply = p.replies.length >= 8 ? p.replies.reduce((a, b) => a + b, 0) / p.replies.length : null;
    p.avgWords = p.texts ? p.words / p.texts : 0;
    p.topEmoji = [...p.emojis.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  }

  // Days, streaks, silence
  const sortedDays = [...days.keys()].sort();
  let bestStreak = { len: 0 }, run = 0, runStart = null, prevNum = null;
  for (const k of sortedDays) {
    const [yy, mm, dd] = k.split('-').map(Number);
    const n = dayNum(new Date(yy, mm - 1, dd));
    if (prevNum !== null && n === prevNum + 1) run++;
    else { run = 1; runStart = k; }
    if (run > bestStreak.len) bestStreak = { len: run, start: runStart, end: k };
    prevNum = n;
  }
  let silence = { ms: 0 };
  for (let i = 1; i < msgs.length; i++) {
    const g = msgs[i].ts - msgs[i - 1].ts;
    if (g > silence.ms) silence = { ms: g, from: msgs[i - 1].ts, to: msgs[i].ts };
  }
  let busiest = { key: null, count: 0 };
  for (const [k, n] of days) if (n > busiest.count) busiest = { key: k, count: n };

  // Count from Jan 1 only if the chat already existed then; new groups count from their first message.
  const spanStart = allTime || allMessages[0].ts >= new Date(year, 0, 1).getTime() ? new Date(firstTs) : new Date(year, 0, 1);
  const spanDays = Math.max(1, Math.min(allTime ? Infinity : 366, dayNum(new Date(lastTs)) - dayNum(spanStart) + 1));

  const topEmojis = [...emojis.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10)
    .map(([e, n]) => {
      const who = [...(emojiPeople.get(e)?.entries() || [])].sort((a, b) => b[1] - a[1])[0];
      return { e: emojiDisplay(e), n, top: who ? { name: short[who[0]], n: who[1] } : null };
    });
  const topWords = [...words.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([w, n]) => ({ w: maskWord(w), n }));

  const stats = {
    name: opts.name || '',
    year, yearLabel, allTime,
    total, totalWords, totalMedia, totalDeleted, laughs, totalEmojis,
    people: list,
    isGroup: list.length >= 3,
    spanDays, activeDays: days.size, perDay: total / spanDays,
    typingHours: totalWords / 38 / 60,
    byHour, byWeekday, byMonth, days,
    peakHour: byHour.indexOf(Math.max(...byHour)),
    peakWeekday: byWeekday.indexOf(Math.max(...byWeekday)),
    peakMonth: byMonth.indexOf(Math.max(...byMonth)),
    afterMidnight: byHour.slice(0, 5).reduce((a, b) => a + b, 0) / total,
    busiestDay: busiest,
    streak: bestStreak,
    silence,
    firstTs, lastTs,
    topEmojis, topWords,
  };
  if (!stats.name) {
    stats.name = list.length === 2 ? `${list[0].short} & ${list[1].short}` : list.length === 1 ? list[0].short : 'The Group Chat';
  }
  stats.awards = pickAwards(stats);
  return stats;
}

const fmt = (n) => Math.round(n).toLocaleString('en-US');

function rank(people, value, { min = 0, eligible = () => true, asc = false } = {}) {
  const r = people
    .filter(eligible)
    .map((p) => ({ p, v: value(p) }))
    .filter((x) => x.v !== null && Number.isFinite(x.v) && x.v > min - 1e-12 && (asc || x.v > 0));
  r.sort((a, b) => (asc ? a.v - b.v : b.v - a.v));
  return r;
}

function pickAwards(s) {
  const people = s.people;
  if (!people.length) return [];
  const total = s.total;
  const minMsgs = Math.max(15, Math.min(150, total * 0.02));
  const active = (p) => p.count >= minMsgs;
  const textsOK = (p) => p.texts >= Math.max(12, minMsgs * 0.8);
  const defs = [];
  // For ratio-ranked awards: the winner also needs a decent raw count (>= 25% of the best raw count).
  const solid = (field, floor = 3) => {
    const best = Math.max(...people.map((p) => p[field]));
    return (p) => active(p) && p[field] >= Math.max(floor, best * 0.25);
  };

  const add = (id, emoji, title, ranked, val, caption, extra = {}) => {
    if (!ranked.length) return;
    if (extra.minValue !== undefined && ranked[0].v < extra.minValue) return;
    let ru = ranked[1];
    // Ratio-ranked awards display raw counts; never show a runner-up with a bigger number than the winner.
    if (ru && extra.shown && extra.shown(ru) > extra.shown(ranked[0])) ru = null;
    defs.push({
      id, emoji, title, winner: ranked[0].p.short, winnerFull: ranked[0].p.name,
      value: val(ranked[0]), caption,
      runnerUp: ru ? { name: ru.p.short, value: val(ru) } : null,
    });
  };

  if (people.length >= 2) {
    add('main', '\u{1F451}', 'The Main Character', rank(people, (p) => p.share),
      (x) => `${pct(x.v)}%`, 'of every message in this chat came from them');
  }
  add('night', '\u{1F989}', 'The Night Owl', rank(people, (p) => p.night / p.count, { eligible: active }),
    (x) => `${pct(x.v)}%`, 'of their texts were sent between midnight and 5 AM', { minValue: 0.03 });
  add('fast', '⚡', 'The Fastest Thumbs', rank(people, (p) => p.avgReply, { eligible: active, asc: true }),
    (x) => fmtDuration(x.v), 'average reply time. Phone permanently in hand.');
  add('comedian', '\u{1F602}', 'The Comedian', rank(people, (p) => p.laughsReceived / p.count, { eligible: solid('laughsReceived') }),
    (x) => fmt(x.p.laughsReceived), 'times someone burst out laughing right after they texted', { shown: (x) => x.p.laughsReceived });
  if (s.isGroup) {
    add('famous', '\u{1F5E3}\uFE0F', 'The Talk of the Town', rank(people, (p) => p.mentions, { min: 10 }),
      (x) => fmt(x.v), 'times the group said their name. Everyone\u2019s favourite topic.');
  }
  add('sailor', '\u{1F92C}', 'The Sailor Mouth', rank(people, (p) => p.swears / p.count, { eligible: solid('swears', 15) }),
    (x) => fmt(x.p.swears), 'swear words this year. Mummy would be so proud.', { shown: (x) => x.p.swears });
  add('killer', '\u{1F52A}', 'The Conversation Killer', rank(people, (p) => p.kills / p.count, { eligible: solid('kills') }),
    (x) => fmt(x.p.kills), 'times their message was followed by 3+ hours of silence', { shown: (x) => x.p.kills });
  if (s.isGroup) {
    add('ghost', '\u{1F47B}', 'The Ghost', rank(people, (p) => p.count, { asc: true }),
      (x) => fmt(x.v), 'messages all year. We know you’re reading.');
  }
  add('spark', '✨', 'The Spark', rank(people, (p) => p.starts / p.count, { eligible: solid('starts', 4) }),
    (x) => fmt(x.p.starts), 'times they brought a dead chat back to life', { shown: (x) => x.p.starts });
  add('double', '\u{1F4E2}', 'The Double Texter', rank(people, (p) => p.bursts / p.count, { eligible: solid('bursts') }),
    (x) => fmt(x.p.bursts), 'times they sent 4+ texts in a row before anyone replied', { shown: (x) => x.p.bursts });
  add('essay', '\u{1F4DC}', 'The Essay Writer', rank(people, (p) => p.avgWords, { eligible: textsOK }),
    (x) => `${x.v.toFixed(1)}`, 'words per message on average. Paragraphs, every time.', { minValue: 5 });
  add('dry', '\u{1F335}', 'The Dry Texter', rank(people, (p) => p.dry / p.texts, { eligible: textsOK }),
    (x) => `${pct(x.v)}%`, 'of their texts were just “ok”, “hmm” or “k”', { minValue: 0.06 });
  add('media', '\u{1F4F8}', 'The Meme Dealer', rank(people, (p) => p.media / p.count, { eligible: solid('media', 8) }),
    (x) => fmt(x.p.media), 'photos, videos & stickers dropped into the chat', { shown: (x) => x.p.media });
  add('deleter', '\u{1F575}️', 'The Evidence Destroyer', rank(people, (p) => p.deleted, { min: 3 }),
    (x) => fmt(x.v), 'messages deleted. What were you hiding?');
  add('softie', '\u{1F979}', 'The Softie', rank(people, (p) => p.hearts / p.count, { eligible: solid('hearts', 8) }),
    (x) => fmt(x.p.hearts), 'hearts & heart-eyes sent. Pure wholesome energy.', { shown: (x) => x.p.hearts });
  add('curious', '❓', 'The Interrogator', rank(people, (p) => p.questions / p.texts, { eligible: textsOK }),
    (x) => `${pct(x.v)}%`, 'of their messages were questions. So many questions.', { minValue: 0.12 });
  add('early', '\u{1F305}', 'The Early Bird', rank(people, (p) => p.early / p.count, { eligible: active }),
    (x) => `${pct(x.v)}%`, 'of their texts went out between 5 and 9 AM', { minValue: 0.06 });
  add('laughtrack', '\u{1F923}', 'The Laugh Track', rank(people, (p) => p.laughsSent / p.texts, { eligible: textsOK }),
    (x) => `${pct(x.v)}%`, 'of their messages were laughs. Best audience ever.', { minValue: 0.12 });
  add('slow', '\u{1F422}', 'The Slowpoke', rank(people, (p) => p.avgReply, { eligible: active }),
    (x) => fmtDuration(x.v), 'average reply time. Worth the wait? Debatable.', { minValue: 10 * MIN });

  // Spread awards around: first one each, then two each, then anything. Keep priority order.
  const MAX = 6;
  const picked = new Set(), count = {};
  for (const cap of [1, 2, Infinity]) {
    for (const d of defs) {
      if (picked.size >= MAX) break;
      if (picked.has(d) || (count[d.winnerFull] || 0) >= cap) continue;
      if (d.id === 'slow' && [...picked].some((a) => a.id === 'fast' && a.winnerFull === d.winnerFull)) continue;
      picked.add(d);
      if (d.id !== 'main') count[d.winnerFull] = (count[d.winnerFull] || 0) + 1;
    }
  }
  return defs.filter((d) => picked.has(d));
}
