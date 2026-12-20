# Chat Wrapped 💬

**Your WhatsApp group chat, wrapped.** Who carried the chat? Who's the night owl, the ghost, the comedian?
Upload a WhatsApp export and get 14 story cards (1080×1920), ready to post.

**→ [chatwrapped.pages.dev](https://chatwrapped.pages.dev)**

![Chat Wrapped cards](docs/preview.jpg)

## Private by design

- The chat is parsed **inside your browser** (a Web Worker). There is no backend, so nothing is uploaded.
- A strict [Content-Security-Policy](_headers) means the page *can't* send data anywhere.
- Load the page, switch on airplane mode, then upload. It still works.
- No accounts, no cookies, no AI APIs. It's also free to host.

## What's inside

Totals, a leaderboard, peak hours, the busiest day with a year heatmap, longest streak, top emojis, word of the
year, a summary "receipt", and 6 awards picked from 18: Main Character, Night Owl, Ghost, Comedian, Conversation
Killer, Talk of the Town, Sailor Mouth (swears are counted and masked), Fastest Thumbs, Double Texter, Meme Dealer,
Evidence Destroyer, Dry Texter, Spark, Softie, and more. Awards are spread around so everyone gets roasted.

It handles both **Android and iPhone** exports (`.zip` or `.txt`), 12h and 24h clocks, DD/MM vs MM/DD
auto-detection, multi-line messages, and media, deleted and system lines. It's Hinglish-aware too.

## Run locally

```bash
npm run dev     # http://localhost:5173  (add ?demo to jump into the demo story)
npm test        # parser + stats tests, Node 18+
```

`tools/preview.html` renders every card from the demo chat. The browser tests and image tools in `tools/`
need `cd tools && npm i` once (puppeteer-core, uses your installed Chrome):

```bash
node tools/e2e.js .e2e path/to/export.zip   # full upload flow on mobile, dumps every card
CSP=1 DEVICE=iphone node tools/e2e.js ...   # with the production CSP, emulating an iPhone
node tools/analyze.js path/to/export.zip    # stats summary in the terminal (never prints messages)
node tools/export-demo.js out/              # demo cards as PNGs
```

## Deploy (Cloudflare Pages, free)

Connect the repo in Cloudflare → Workers & Pages → Create → Pages → Connect to Git:

| Setting | Value |
|---|---|
| Build command | `npm run build` |
| Output directory | `dist` |
| Environment variable | `SITE` = your final domain (e.g. `chatwrapped.pages.dev`) |

`SITE` is printed on every card, in the share text and in the link-preview tags. The build rewrites all of them.
For page-view analytics, turn on **Web Analytics** for the Pages project. It's cookieless, and the CSP already
allows it. Or deploy from the CLI: `SITE=... npm run build && npx wrangler pages deploy dist`.

## How it works

| File | What |
|---|---|
| `js/zip.js` | ~70-line zip reader. Pulls the chat `.txt` out with native `DecompressionStream`; media is never read |
| `js/parser.js` | WhatsApp export parser (Android + iOS) |
| `js/stats.js` | Stats, streaks, emojis, words, award rules |
| `js/cards.js` | Canvas renderer: what you see is exactly what gets shared |
| `js/worker.js` | unzip → parse → stats, off the main thread |
| `js/app.js` | Landing, loading, story player, Web Share API with download fallback |
| `js/demo.js` | Seeded fictional "Goa Trip Gang" chat for the demo |

Not affiliated with WhatsApp or Meta. MIT licensed.
