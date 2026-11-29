# My Birthday Video

Turn photos into a birthday video in the browser. Live at https://mybirthdayvideo.com

- Style: **Confetti Pop** (bright, bouncy, animated age counter)
- Formats: 9:16 vertical, 1:1 square, 16:9 landscape
- Everything runs client-side. Photos never leave the device.
- Free plan adds a small watermark badge to every video.
- Donate button links to a Stripe Payment Link (customer chooses amount, suggested A$5).

## Run locally

    python3 -m http.server 8080

Then open http://localhost:8080 for the homepage and http://localhost:8080/make/ for the app (ES modules need a server; opening the file directly won't work).

## Settings

Edit `js/config.js`:

- `donateUrl`: paste your Stripe Payment Link to show the donate button
- `watermark`: `true` on the free plan

## Layout

- `index.html`: marketing homepage; `css/tokens.css`, `css/site.css`: design system (see `DESIGN.md`, live at `/design/`)
- `make/index.html`, `css/style.css`: the app
- `js/render.js`: Confetti Pop animation (one function of time, shared by preview and export)
- `js/audio.js`: synthesised "Happy Birthday" music, or the user's own track
- `js/export.js`: records canvas + audio to MP4 (WebM fallback)
- `js/app.js`: UI

## Roadmap

1. Paid tier via Stripe Checkout and a Cloudflare Worker: watermark removal
2. Claude captions, script and photo ordering (key kept in the Worker)
3. Voice recording, then AI narration
4. Guest photo upload links
