# Global Gun Music (GGM) — Free Ambient Web Radio

A vanilla HTML/CSS/JS, zero-build-step ambient web radio built around switchable **themes ("vibes")**. Visitors press play to stream a nonstop shuffled YouTube playlist while the entire visual world, typography, ambient effects, rotating quotes, and live chat room transform with the theme they select. **Disco** is enabled as the default theme.

---

## Project Structure

```text
.
├── index.html          # Semantic HTML, SEO/OG/Twitter meta, JSON-LD, theme picker, modals, chat
├── css/
│   ├── base.css        # Core layout, radio console, modals, chat drawer, picker, reduced-motion
│   └── themes.css      # CSS custom properties & ambient effects per [data-theme]
├── js/
│   ├── app.js          # Theme orchestration, picker, quotes, rain Web Audio, modals, PWA
│   ├── themes.js       # UI_STRINGS (i18n-ready) + THEMES config registry & font loader
│   ├── player.js       # YouTube IFrame API player, crossfade retuning, Media Session, error skip
│   └── chat.js         # Per-theme Live Chat UI & DemoChatAdapter (swappable backend interface)
├── img/
│   ├── hero-disco.svg        # Disco dancefloor placeholder
│   ├── hero-nightingale.svg  # Nightingale Night artwork placeholder
│   ├── hero-lofi.svg         # Lo-fi night window placeholder
│   ├── hero-synthwave.svg    # Synthwave horizon grid placeholder
│   ├── hero-jazz.svg         # Jazz Lounge placeholder
│   ├── logo-placeholder.svg  # GGM logo placeholder
│   ├── upi-qr.png            # Payment QR placeholder
│   ├── og-cover.jpg          # Open Graph / Twitter share card placeholder (1200×630)
│   ├── icon-192.png          # PWA icon placeholder (192×192)
│   └── icon-512.png          # PWA icon placeholder (512×512)
├── manifest.json       # PWA manifest ("Global Gun Music", short_name "GGM")
├── sw.js               # App-shell offline cache service worker
├── robots.txt          # Search engine crawl rules
├── sitemap.xml         # XML sitemap
└── README.md
```

---

## Run Locally

Because ES modules and Service Workers require HTTP(S), run a local static server from the project root:

### Node (`serve`)
```bash
npx serve .
```

### Python 3
```bash
python -m http.server 8080
```
Open `http://localhost:8080` (or the URL printed in your terminal).

---

## Managing Themes, Playlists, Quotes & Branding

### 1. Replacing Placeholder YouTube Playlist IDs
Open `js/themes.js` and find each theme inside `THEMES`:
- `disco` uses `PLDEoYTx7cT4dC7dkTTYi1exK5iYVtBw0B`, `nightingale` uses `PL1y8hJl4KWcQwFEaBFTgxwhNQwE5SinuO`, and `lofi` uses `PL0htMPdbfII_oBrA3YPAa2Pm2CJhNv-pY`.
- `synthwave` and `jazz` currently have `PLACEHOLDER_*_PLAYLIST_ID` values.
- Any theme whose `youtubePlaylistId` starts with `PLACEHOLDER_` automatically shows **Coming soon** in the Vibe Picker and cannot be selected until you replace it with a real YouTube Playlist ID (the string after `list=` in a YouTube playlist URL).

### 2. Adding or Editing a Theme
Adding a new vibe takes **one object + one CSS block**:
1. **In `js/themes.js`:** Add a new key inside `THEMES` with `id`, `name`, `emoji`, `tagline`, `cssClass`, `youtubePlaylistId`, `ambientEffect`, `supportsRain`, `themeColor`, `accentColors`, `fontPairing`, `heroArtwork`, `nowPlayingHint`, `quotes[]`, and `seededChat[]`.
2. **In `css/themes.css`:** Add a `[data-theme="yourid"] { ... }` block defining `--bg-deep`, `--bg-surface`, `--bg-card`, `--bg-card-elevated`, `--accent-primary`, `--accent-secondary`, `--accent-tertiary`, `--text-primary`, `--text-muted`, `--text-on-accent`, `--border-accent`, `--border-subtle`, `--glow-primary`, `--font-display`, and `--font-body`.
3. *(Optional)* If the theme has a custom ambient layer, add an `<div class="ambient-layer ambient-yourid">` inside `.ambient-stage` in `index.html` and style `[data-theme="yourid"] .ambient-yourid { opacity: 1; }`.

### 3. Editing Quotes & UI Strings
- **Quotes:** Edit the `quotes` array inside any theme in `js/themes.js`.
- **UI Text / Future i18n:** All interface strings live in `UI_STRINGS` at the top of `js/themes.js`.
- **Branding / Domain / Email:** Replace `[YOUR EMAIL]` and `yourdomain.com` across `index.html`, `robots.txt`, and `sitemap.xml`.

---

## Plugging In a Real Chat Backend

`js/chat.js` isolates storage/transport behind `createChatAdapter()`. Right now `DemoChatAdapter` stores per-theme rooms in `localStorage`.

To connect **Firebase** or **WebSockets**, create a class implementing two methods:

```js
class RealtimeChatAdapter {
  /**
   * Subscribe to messages for `roomId` (e.g. 'disco', 'lofi') and call
   * `onUpdate(messages)` whenever the list updates.
   * Each message object: { id, author, text, time }
   */
  joinRoom(roomId, seededMessages, onUpdate) {
    // Unsubscribe from any previous room listener here.
    // Then connect your WebSocket channel or Firestore query for `roomId`.
  }

  async sendMessage(roomId, { author, text }) {
    // Push { author, text } to your WebSocket server or Firebase room collection.
    // Note: mirror profanity filtering, 200-char limits, and 3s rate-limiting server-side.
  }
}
```

Then return `new RealtimeChatAdapter()` inside `createChatAdapter()` in `js/chat.js` and update `UI_STRINGS.chat.demoModeLabel` if desired.

---

## Deploying

This is a 100% static site with no build step:

- **Netlify:** Drag and drop the folder onto [app.netlify.com/drop](https://app.netlify.com/drop) or run `npx netlify-cli deploy --prod --dir=.`
- **Vercel:** Run `npx vercel --prod` (no build command, output directory `.`).
- **Cloudflare Pages:** Connect your repo (or upload directly) with **Build command** blank and **Build output directory** `/`.

---

## Placeholders to Replace Before Launch

- [ ] YouTube playlist IDs for `synthwave` and `jazz` in `js/themes.js`
- [ ] `[YOUR EMAIL]` in `index.html`
- [ ] `yourdomain.com` in `index.html` (canonical, Open Graph, JSON-LD), `robots.txt`, and `sitemap.xml`
- [ ] Placeholder images in `img/`: `logo-placeholder.svg`, `upi-qr.png`, `og-cover.jpg` (1200×630), `icon-192.png`, `icon-512.png`, and any custom hero artwork (`hero-*.svg`)
- [ ] Footer social links (`#instagram-placeholder`, `#community-placeholder`) in `index.html`
- [ ] Support modal donation links (`#buymeacoffee-placeholder`, `#kofi-placeholder`, `#paypal-placeholder`) in `index.html`
- [ ] Optional privacy-friendly analytics snippet (commented out in `index.html` `<head>`)
