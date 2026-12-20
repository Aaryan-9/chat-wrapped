// WhatsApp chat export parser.
// Handles Android ("31/12/26, 10:45 pm - Name: msg") and iOS ("[31/12/26, 10:45:12 PM] Name: msg")
// exports, 12h/24h clocks, DMY / MDY / YMD dates, multi-line messages, media, deleted & system lines.

const LRM = '‎';
const INVISIBLE = /[‎‏‪-‮⁦-⁩﻿]/g;
const ODD_SPACES = /[    ]/g;

const HEADER =
  /^‎?(\[)?(\d{1,4})[\/.\-](\d{1,2})[\/.\-](\d{1,4}),?\s+(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?(?:\s*([ap])\.?\s?m\.?)?(\])?\s*([-–~])?\s*(.*)$/i;

const MEDIA_RE = [
  /^<media omitted>$/i,
  /^(image|video|audio|sticker|gif|document|contact card|photo|voice message|video note) omitted$/i,
  /^<attached: .+>$/i,
  /\(file attached\)$/i,
  /^null$/i, // view-once media on Android
];
const DELETED_RE = [
  /^this message was deleted\.?$/i,
  /^you deleted this message\.?$/i,
  /^message deleted$/i,
  /^this message was deleted by admin/i,
];
const EDITED_RE = /\s*<this message was edited>\s*$/i;

const SYSTEM_HINTS = [
  'end-to-end encrypted', ' created group', ' added ', ' removed ', ' left', ' joined using',
  'changed the subject', 'changed this group', 'changed the group', "changed the group's",
  'changed their phone number', 'security code', 'is now an admin', 'no longer an admin',
  'pinned a message', 'turned on disappearing', 'turned off disappearing', 'missed voice call',
  'missed video call', 'disappearing messages', 'you were added', 'started a call',
  'created this group', 'changed the group name', 'changed the group description', 'changed the group photo',
  'deleted the group photo', 'changed this group\'s icon', 'pinned a message', 'unpinned a message',
  'voice call', 'video call', 'joined from the community', 'requested to join', 'reset this group',
];

// Stricter list for the "author" slot, so real names like "Sam Lefty" are never dropped.
const SYSTEM_AUTHOR_HINTS = [
  'changed the subject', 'changed this group', 'changed the group', ' created group',
  'security code', 'changed their phone number', 'end-to-end', 'changed the settings',
];

function looksSystem(text) {
  const t = text.toLowerCase();
  return SYSTEM_HINTS.some((h) => t.includes(h));
}

function looksSystemAuthor(author) {
  const t = author.toLowerCase();
  return SYSTEM_AUTHOR_HINTS.some((h) => t.includes(h));
}

/** First pass: split the raw text into header-delimited records. */
function tokenize(raw) {
  const lines = raw.replace(/\r\n?/g, '\n').split('\n');
  const records = [];
  let cur = null;
  for (const original of lines) {
    const line = original.replace(ODD_SPACES, ' ');
    const m = HEADER.exec(line);
    const valid = m && ((m[1] && m[9]) || m[10]);
    if (valid) {
      cur = {
        a: m[2], b: m[3], c: m[4],
        h: +m[5], min: +m[6], s: m[7] ? +m[7] : 0,
        ampm: m[8] ? m[8].toLowerCase() : null,
        body: m[11],
      };
      records.push(cur);
    } else if (cur) {
      cur.body += '\n' + line;
    }
  }
  return records;
}

/** Decide whether dates are DMY, MDY or YMD. */
function detectDateOrder(records) {
  let dmyVotes = 0, mdyVotes = 0;
  for (const r of records) {
    if (r.a.length === 4) return 'YMD';
    const a = +r.a, b = +r.b;
    if (a > 12 && b <= 12) dmyVotes++;
    else if (b > 12 && a <= 12) mdyVotes++;
  }
  if (dmyVotes || mdyVotes) return dmyVotes >= mdyVotes ? 'DMY' : 'MDY';
  // Ambiguous (all days <= 12): pick the order that keeps timestamps most monotonic.
  const violations = (order) => {
    let v = 0, prev = -Infinity;
    for (const r of records) {
      const t = toTime(r, order);
      if (t < prev) v++;
      prev = t;
    }
    return v;
  };
  return violations('MDY') < violations('DMY') ? 'MDY' : 'DMY';
}

function toTime(r, order) {
  let d, mo, y;
  if (order === 'YMD') { y = +r.a; mo = +r.b; d = +r.c; }
  else if (order === 'MDY') { mo = +r.a; d = +r.b; y = +r.c; }
  else { d = +r.a; mo = +r.b; y = +r.c; }
  if (y < 100) y += 2000;
  let h = r.h;
  if (r.ampm === 'p' && h < 12) h += 12;
  if (r.ampm === 'a' && h === 12) h = 0;
  return new Date(y, mo - 1, d, h, r.min, r.s).getTime();
}

function classify(text) {
  if (MEDIA_RE.some((re) => re.test(text))) return 'media';
  if (DELETED_RE.some((re) => re.test(text))) return 'deleted';
  return 'text';
}

/**
 * Parse a WhatsApp export.
 * @returns {{messages: Array<{ts:number, author:string, text:string, type:'text'|'media'|'deleted', edited:boolean}>, order:string, systemCount:number}}
 */
export function parseChat(raw) {
  const records = tokenize(raw);
  if (!records.length) return { messages: [], order: null, systemCount: 0 };
  const order = detectDateOrder(records);
  const messages = [];
  let systemCount = 0;

  for (const r of records) {
    const ts = toTime(r, order);
    if (Number.isNaN(ts)) continue;
    const body = r.body;
    const sep = body.indexOf(': ');
    if (sep <= 0) { systemCount++; continue; }
    const author = body.slice(0, sep).replace(INVISIBLE, '').trim();
    let rawText = body.slice(sep + 2);
    // iOS marks system/media payloads with a leading LRM.
    const lrm = rawText.startsWith(LRM);
    let text = rawText.replace(INVISIBLE, '').trim();
    const edited = EDITED_RE.test(text);
    if (edited) text = text.replace(EDITED_RE, '').trim();
    const type = classify(text);
    if (
      !author || author.length > 60 || looksSystemAuthor(author) ||
      (type === 'text' && lrm && looksSystem(text))
    ) {
      systemCount++;
      continue;
    }
    messages.push({ ts, author, text, type, edited });
  }
  messages.sort((x, y) => x.ts - y.ts);
  return { messages, order, systemCount };
}

/** "WhatsApp Chat with Goa Gang.txt" / "WhatsApp Chat - Goa Gang.zip" -> "Goa Gang" */
export function chatNameFromFilename(filename = '') {
  const base = filename.replace(/\.(txt|zip)$/i, '').replace(/\s*\(\d+\)$/, '');
  const m = /whatsapp chat (?:with|-|–|mit|con|avec|com)\s*(.+)$/i.exec(base);
  // Unnamed groups are exported as "A, B, C, D" -> "A, B, C & D"
  if (m) return m[1].trim().replace(/, ([^,]+)$/, ' & $1');
  if (/^_?chat$/i.test(base) || !base) return '';
  return base.trim();
}
