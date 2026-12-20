// Tiny dependency-free ZIP reader: finds the chat .txt inside a WhatsApp export zip
// and inflates it with the browser's native DecompressionStream. Never touches media files.

const EOCD = 0x06054b50, CEN = 0x02014b50, LOC = 0x04034b50;

export function isZip(buf) {
  const b = new Uint8Array(buf, 0, Math.min(4, buf.byteLength));
  return b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04;
}

function listEntries(buf) {
  const dv = new DataView(buf);
  let eocd = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) {
    if (dv.getUint32(i, true) === EOCD) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('This zip looks damaged. Try exporting the chat again.');
  const count = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  const dec = new TextDecoder();
  const entries = [];
  for (let n = 0; n < count; n++) {
    if (dv.getUint32(p, true) !== CEN) break;
    const flags = dv.getUint16(p + 8, true);
    const method = dv.getUint16(p + 10, true);
    const compSize = dv.getUint32(p + 20, true);
    const size = dv.getUint32(p + 24, true);
    const nameLen = dv.getUint16(p + 28, true);
    const extraLen = dv.getUint16(p + 30, true);
    const commentLen = dv.getUint16(p + 32, true);
    const local = dv.getUint32(p + 42, true);
    const name = dec.decode(new Uint8Array(buf, p + 46, nameLen));
    entries.push({ name, method, compSize, size, local, encrypted: !!(flags & 1) });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

async function inflateRaw(bytes) {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('Your browser can’t open zip files. Unzip it first and upload the .txt inside.');
  }
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** Returns { text, entryName } for the chat transcript inside a WhatsApp export zip. */
export async function extractChatText(buf) {
  const entries = listEntries(buf).filter((e) => /\.txt$/i.test(e.name) && !e.name.startsWith('__MACOSX'));
  if (!entries.length) throw new Error('No chat .txt found inside this zip.');
  const score = (e) => (/(^|\/)_chat\.txt$/i.test(e.name) ? 3 : /whatsapp/i.test(e.name) ? 2 : 0) + e.size / 1e12;
  const entry = entries.sort((a, b) => score(b) - score(a))[0];
  if (entry.encrypted) throw new Error('This zip is password protected.');
  const dv = new DataView(buf);
  if (dv.getUint32(entry.local, true) !== LOC) throw new Error('This zip looks damaged. Try exporting again.');
  const start = entry.local + 30 + dv.getUint16(entry.local + 26, true) + dv.getUint16(entry.local + 28, true);
  const raw = new Uint8Array(buf, start, entry.compSize);
  let bytes;
  if (entry.method === 0) bytes = raw;
  else if (entry.method === 8) bytes = await inflateRaw(raw);
  else throw new Error('Unsupported zip compression.');
  return { text: new TextDecoder('utf-8').decode(bytes), entryName: entry.name.split('/').pop() };
}
