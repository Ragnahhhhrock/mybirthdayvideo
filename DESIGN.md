# Confetti Pop design system

Bright, bouncy, a little loud. Flat colour, thick ink outlines, hard offset shadows, like stickers on a party banner.

Live reference: `/design/`. Tokens: `css/tokens.css` (single source of truth). Components: `css/site.css`.

## Colour
| Token | Value | Use |
| --- | --- | --- |
| `--yellow` | #FFE14D | Header, screens, highlights |
| `--pink` | #FF3D8B | Big display text and fills only, never small text |
| `--pink-ink` | #C8115F | Primary buttons and anything with white text (5.7:1) |
| `--blue` | #2546F0 | Selected state, links, focus ring |
| `--ink` | #1A1036 | All text, borders and shadows |
| `--cream` | #FFF8E1 | Page background |
| `--white` | #FFFFFF | Cards, inputs |
| `--mint` `--orange` | #27D3A2 `#FF8A1F` | Confetti accents, decoration only |
| `--ink-soft` | #4A3F6B | Hints, footers |
| `--danger` | #8A1030 | Warnings |

## Type
Fredoka (700/600) for headings and big moments, Inter (400/600) for reading text. Scale: display clamp(36,6.4vw,72), h1 clamp(30,5vw,52), h2 clamp(26,3.6vw,40), h3 22, lead 19, body 16, small 14, hint 13.

## Shape
- Spacing: 4px base (4, 8, 12, 16, 20, 24, 32, 48, 64, 96).
- Radius: 10, 14, 18 (cards), 28, pill (buttons, chips).
- Border: always 3px ink on sticker-like things. Shadows 3 / 5 / 8px, no blur.
- Tap targets: 44px minimum.
- Motion: springy bounce, disabled under `prefers-reduced-motion`.

## Rules
1. White text only on Pink Ink, Blue or Ink.
2. One primary button per view.
3. Keep the ink outline on cards, buttons, pills and phone mocks.
4. Voice: friendly and plain. Only promise what exists; paid features are labelled "coming soon".

## Site map and metadata
- `/` marketing homepage (`index.html`)
- `/make/` the video maker app
- `/design/` this system as a page (noindex)
- `assets/og-image.png` 1200x630 Open Graph, `assets/twitter-card.png` 1200x600 (`summary_large_image`)
- `favicon.svg`, `assets/icon-192.png`, `icon-512.png`, `apple-touch-icon.png`, `site.webmanifest`, `robots.txt`, `sitemap.xml`
