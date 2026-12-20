// Off-main-thread processing: unzip -> parse -> stats. Nothing leaves the device.
import { isZip, extractChatText } from './zip.js';
import { parseChat, chatNameFromFilename } from './parser.js';
import { computeStats, wrappedYear } from './stats.js';
import { generateDemoChat } from './demo.js';

export async function processInput(msg) {
  let text, filename = msg.filename || '';
  if (msg.type === 'demo') {
    const year = wrappedYear();
    const d = generateDemoChat(year, new Date());
    text = d.text; filename = d.filename;
  } else if (isZip(msg.buf)) {
    const out = await extractChatText(msg.buf);
    text = out.text;
    if (!chatNameFromFilename(filename)) filename = out.entryName;
  } else {
    text = new TextDecoder('utf-8').decode(msg.buf);
  }
  const parsed = parseChat(text);
  if (parsed.messages.length < 10) {
    throw new Error('That doesn’t look like a WhatsApp chat export. Export it from WhatsApp (“Without media”) and upload the .zip or .txt.');
  }
  const stats = computeStats(parsed.messages, { name: chatNameFromFilename(filename) });
  if (!stats) throw new Error('No messages found in this chat.');
  // Drop heavy per-person arrays before posting back.
  for (const p of stats.people) { delete p.replies; delete p.emojis; }
  return stats;
}

if (typeof self !== 'undefined' && typeof window === 'undefined') {
  self.onmessage = async (e) => {
    try {
      const stats = await processInput(e.data);
      self.postMessage({ ok: true, stats });
    } catch (err) {
      self.postMessage({ ok: false, error: err.message || String(err) });
    }
  };
}
