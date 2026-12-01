# Global Gun Music (GGM) — Session Memory Summary

## Overview
- **Project:** Global Gun Music (`GGM`) — free, ad-free, multi-theme ambient web radio (`E:\global_gang`).
- **Stack:** Vanilla HTML, CSS, and ES-module JavaScript (zero frameworks, zero build step) + PWA.
- **Run locally:** `python -m http.server 8080` or `npx serve .` (HTTP origin required for ES modules, Service Worker, and YouTube embeds).

## Key Files
- [index.html](file:///E:/global_gang/index.html) — Semantic layout, SEO/OG/Twitter meta, `WebSite` + `FAQPage` JSON-LD, Vibe Picker, Support modal, Live Chat drawer, PWA install banner.
- [css/base.css](file:///E:/global_gang/css/base.css) & [css/themes.css](file:///E:/global_gang/css/themes.css) — Mobile-first styles, CSS custom properties per `[data-theme]`, ambient animations (`transform`/`opacity`, paused when tab hidden and under `prefers-reduced-motion`).
- [js/themes.js](file:///E:/global_gang/js/themes.js) — Centralized `UI_STRINGS`, `THEMES` registry, on-demand Google Font loading, dynamic YouTube playlist links.
- [js/player.js](file:///E:/global_gang/js/player.js) — YouTube IFrame API radio player, crossfade theme switching, Media Session API, expandable playlist with oEmbed titles, auto-centering active track, Shuffle, single-song Loop lock, and view-count-ranked "I'm Feeling Lucky".
- [js/chat.js](file:///E:/global_gang/js/chat.js) — Per-theme Live Chat rooms behind `DemoChatAdapter` (`localStorage`), profanity filter, 3s rate limit, 200-char limit.
- [js/app.js](file:///E:/global_gang/js/app.js) — Theme orchestration (`#theme=...` hash + `localStorage`), Vibe Picker, rotating quotes, Web Audio rain layer, modals, PWA registration (`updateViaCache: 'none'`).
- [sw.js](file:///E:/global_gang/sw.js) & [manifest.json](file:///E:/global_gang/manifest.json) — Service worker (`ggm-radio-v12`, network-first for HTML/CSS/JS/JSON, `?v=12` cache busting).

## Themes & Playlists
| Theme ID | Name | Playlist ID | Status |
| :--- | :--- | :--- | :--- |
| `disco` (default) | Disco | `PLDEoYTx7cT4dC7dkTTYi1exK5iYVtBw0B` | Active |
| `nightingale` | Nightingale Night | `PL1y8hJl4KWcQwFEaBFTgxwhNQwE5SinuO` | Active (with Rain) |
| `lofi` | Lo-fi Chill | `PL0htMPdbfII_oBrA3YPAa2Pm2CJhNv-pY` | Active (with Rain) |
| `synthwave` | Synthwave | `PLACEHOLDER_SYNTHWAVE_PLAYLIST_ID` | Disabled ("Coming soon") |
| `jazz` | Jazz Lounge | `PLACEHOLDER_JAZZ_PLAYLIST_ID` | Disabled ("Coming soon") |

## Player Behavior Decisions
- **Shuffle ON:** `Next` and `Prev` jump randomly across the active playlist (`playRandomFromPlaylist`).
- **Loop ON (`ggm_player_repeat_one`, defaults Off):** Disables `Next`/`Prev` and locks onto the currently playing `video_id` (`enforceSingleSongLoop` + 250ms `syncProgress`) until Loop is turned off.
- **I'm Feeling Lucky:** Fetches `viewCount` via `returnyoutubedislikeapi.com/votes` (cached in `ggm_track_views_v1`) and steps through #1, #2, #3... most viewed tracks in the playlist.
- **Playlist Drawer:** Hydrates song titles/artists via `youtube.com/oembed`, centers the active song vertically inside `#playlist-tracks`, and provides an **Open on YouTube** button.

## Remaining Placeholders to Replace
- `synthwave` and `jazz` YouTube playlist IDs in [js/themes.js](file:///E:/global_gang/js/themes.js).
- `[YOUR EMAIL]` and `yourdomain.com` in [index.html](file:///E:/global_gang/index.html), [robots.txt](file:///E:/global_gang/robots.txt), and [sitemap.xml](file:///E:/global_gang/sitemap.xml).
- Placeholder images in `img/` (`logo-placeholder.svg`, `upi-qr.png`, `og-cover.jpg`, `icon-192.png`, `icon-512.png`, `hero-*.svg`).
- Footer social links and Support modal donation URLs in [index.html](file:///E:/global_gang/index.html).
