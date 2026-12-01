/**
 * Global Gun Music (GGM) — Theme Registry & Centralized UI Strings (i18n-ready)
 *
 * HOW TO ADD A NEW THEME:
 * 1. Add a new key in `THEMES` below with the required properties.
 * 2. Add a matching `[data-theme="yourid"]` block in `css/themes.css`.
 * 3. Add a placeholder or custom artwork file in `img/` (or reuse an existing one).
 */

export const DEFAULT_THEME_ID = 'disco';

/**
 * Centralized English UI strings object for future i18n support.
 */
export const UI_STRINGS = {
  brandName: 'Global Gun Music',
  brandShort: 'GGM',
  listeningNowSuffix: 'listening now',
  changeVibeBtn: 'Change vibe',
  supportBtn: 'Support us',
  skipToContent: 'Skip to content',

  player: {
    tapToTuneIn: 'Tap to tune in',
    readyTitle: 'GGM Deck Ready',
    readySubtitle: 'Press play to spin the playlist',
    tuningIn: 'Tuning in...',
    retuning: 'Retuning...',
    onAir: 'On Air',
    paused: 'Paused',
    skippingToast: 'Track unavailable — skipping to next groove...',
    playlistUnavailable: 'Playlist unavailable right now',
    credits: 'Credits: YouTube',
    play: 'Play',
    pause: 'Pause',
    prev: 'Prev',
    next: 'Next',
    rainToggle: 'Rain',
    playlistOpen: 'Playlist',
    playlistClose: 'Hide Playlist',
    loopOn: 'Loop song: On (Next/Prev disabled)',
    loopOff: 'Loop song: Off',
    shuffleOn: 'Shuffle: On',
    shuffleOff: 'Shuffle: Off',
    luckyCheckingViews: '🎲 Checking YouTube views...',
    luckyMostViewedToast: '🎲 #{rank} most viewed ({views} views)',
    luckyToast: '🎲 Feeling lucky! Jumping to track #{num}',
    playlistEmptyHint: 'Press "Tap to tune in" to load the live track queue.'
  },

  picker: {
    title: 'Pick Your Vibe',
    comingSoon: 'Coming soon',
    activeBadge: 'Active',
    comingSoonHint: 'Playlist coming soon — add YouTube ID in js/themes.js'
  },

  chat: {
    titlePrefix: 'Live Chat',
    demoModeLabel: 'Demo mode (local room)',
    liveModeLabel: 'Live community room',
    nameLabel: "What's your name?",
    namePlaceholder: 'e.g. GrooveFan_84',
    joinBtn: 'Join',
    inputPlaceholder: 'Say hi to the room...',
    sendBtn: 'Send',
    rateLimitMsg: 'Easy there! Wait {sec}s before sending another message.',
    maxCharMsg: 'Keep messages under {max} characters.',
    hint: '1 msg / 3s • Per-vibe room'
  },

  supportModal: {
    heading: 'No ads, just music. Help us keep GGM alive.',
    body: 'Global Gun Music runs 24/7 with zero ads and zero trackers. Your support helps pay for hosting, domain fees, and keeping every vibe online.',
    qrNote: 'Scan with any UPI / payment app (placeholder QR)',
    dismiss: 'Maybe later'
  },

  installBanner: {
    title: 'Install GGM',
    subtitle: 'Listen anytime from your home screen',
    installBtn: 'Install'
  }
};

export const THEMES = {
  disco: {
    id: 'disco',
    name: 'Disco',
    emoji: '🪩',
    tagline: 'Where every night is a dance floor',
    cssClass: 'theme-disco',
    // Real YouTube Playlist ID provided by user:
    youtubePlaylistId: 'PLDEoYTx7cT4dC7dkTTYi1exK5iYVtBw0B',
    startIndex: 0,
    ambientEffect: 'disco',
    supportsRain: false,
    themeColor: '#0b051d',
    accentColors: ['#ff2e93', '#ffd166', '#00e5ff'],
    fontPairing: {
      display: "'Monoton', Impact, sans-serif",
      body: "'Poppins', system-ui, sans-serif",
      googleFontUrl:
        'https://fonts.googleapis.com/css2?family=Monoton&display=swap'
    },
    heroArtwork: {
      src: 'img/hero-disco.svg',
      alt: '70s and 80s retro disco dance floor with mirror ball and neon spotlights'
    },
    nowPlayingHint: '70s/80s mirror-ball grooves & dancefloor anthems',
    quotes: [
      "Stayin' alive, one groove at a time.",
      'Wear the sequins. Find the beat.',
      'Under the mirror ball, Monday does not exist.',
      'Turn the bass up till the floor tiles glow.',
      'No cover charge, no dress code — just pure funk.',
      'If your shoulders are moving, the radio is working.',
      'Studio 54 energy right from your browser tab.',
      'Keep calm and blame it on the boogie.',
      'Four-on-the-floor beats never go out of style.',
      'Spotlights spinning, worries disappearing.',
      'Good vibes only — satin shirts optional.',
      'Every chorus is a reason to hit the dancefloor.',
      'Spinning timeless grooves under neon skies.',
      'Catch the sparkle, ride the bassline.',
      'Dance first, check your emails tomorrow.'
    ],
    seededChat: [
      {
        id: 'disco-1',
        author: 'FunkMaster_79',
        text: 'That bassline just woke up my entire living room 🪩',
        time: '09:12 PM'
      },
      {
        id: 'disco-2',
        author: 'NinaSparkle',
        text: 'Mirror ball spinning + Friday energy all week long!',
        time: '09:15 PM'
      },
      {
        id: 'disco-3',
        author: 'DJ_Velvet',
        text: 'Welcome to the Disco floor! Drop your favourite groove below.',
        time: '09:18 PM'
      }
    ]
  },

  nightingale: {
    id: 'nightingale',
    name: 'Nightingale Night',
    emoji: '🌌',
    tagline: 'Starlit midnight ballads, quiet skies & soft rain',
    cssClass: 'theme-nightingale',
    youtubePlaylistId: 'PL1y8hJl4KWcQwFEaBFTgxwhNQwE5SinuO',
    startIndex: 0,
    ambientEffect: 'nightingale',
    supportsRain: true,
    themeColor: '#060b19',
    accentColors: ['#f3c677', '#5e81ac', '#93c5fd'],
    fontPairing: {
      display: "'Cormorant Garamond', Georgia, serif",
      body: "'Poppins', system-ui, sans-serif",
      googleFontUrl:
        'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600;700&display=swap'
    },
    heroArtwork: {
      src: 'img/hero-nightingale.svg',
      alt: 'Moonlit midnight sky with a silhouette nightingale perched on a branch'
    },
    nowPlayingHint: 'Acoustic midnight ballads, heartfelt vocals & night rain',
    quotes: [
      'When the city falls asleep, the quiet songs say everything.',
      'Moonlight on still water and an acoustic chord in the dark.',
      'Some melodies are meant only for after midnight.',
      'Let the night breeze carry the noise away.',
      'Soft strings, glowing stars, zero rush.',
      'A lantern in the dark for late-night thinkers.',
      'Listen closely — every lyric sounds deeper under starlight.',
      'Quiet hours, warm headphones, endless midnight skies.',
      'Just you, the moon, and a song that knows how you feel.',
      'Stay up a little longer; the night still has music left.'
    ],
    seededChat: [
      {
        id: 'nightingale-1',
        author: 'MoonlightEcho',
        text: 'Acoustic tracks with soft rain on is pure midnight magic 🌌',
        time: '11:42 PM'
      },
      {
        id: 'nightingale-2',
        author: 'StarryListener',
        text: 'Anyone else unwinding here after a long day?',
        time: '11:48 PM'
      }
    ]
  },

  lofi: {
    id: 'lofi',
    name: 'Lo-fi Chill',
    emoji: '🌙',
    tagline: 'Soft pastel night window for focus and calm',
    cssClass: 'theme-lofi',
    // Real YouTube Playlist ID provided by user:
    youtubePlaylistId: 'PL0htMPdbfII_oBrA3YPAa2Pm2CJhNv-pY',
    startIndex: 0,
    ambientEffect: 'lofi',
    supportsRain: true,
    themeColor: '#111326',
    accentColors: ['#ffb4a2', '#b8c0ff', '#bde0fe'],
    fontPairing: {
      display: "'Quicksand', sans-serif",
      body: "'Poppins', system-ui, sans-serif",
      googleFontUrl:
        'https://fonts.googleapis.com/css2?family=Quicksand:wght@600;700&display=swap'
    },
    heroArtwork: {
      src: 'img/hero-lofi.svg',
      alt: 'Pastel midnight window overlooking a quiet city skyline'
    },
    nowPlayingHint: 'Mellow beats, warm crackle & rainy window calm',
    quotes: [
      'Breathe out the noise. One slow chord at a time.',
      'Rain on the glass, warm tea on the desk, zero hurry.',
      'Late-night study energy without the deadline panic.',
      'Soft keys and dusty drums for quiet minds.',
      'Let the city lights blur outside the window.',
      'Low tempo, high peace.',
      'A gentle soundtrack for midnight journaling.',
      'No alerts, no rush — just drifting clouds and warm tape hiss.'
    ],
    seededChat: [
      {
        id: 'lofi-1',
        author: 'MidnightInk',
        text: 'Studying with rain toggled on — pure calm.',
        time: '11:20 PM'
      }
    ]
  },

  synthwave: {
    id: 'synthwave',
    name: 'Synthwave',
    emoji: '🌆',
    tagline: 'Neon highway cruise into a chrome sunset',
    cssClass: 'theme-synthwave',
    // Replace with your real YouTube Playlist ID to activate this vibe:
    youtubePlaylistId: 'PLACEHOLDER_SYNTHWAVE_PLAYLIST_ID',
    startIndex: 0,
    ambientEffect: 'synthwave',
    supportsRain: false,
    themeColor: '#090218',
    accentColors: ['#ff2a85', '#ffe066', '#00f5d4'],
    fontPairing: {
      display: "'Orbitron', sans-serif",
      body: "'Poppins', system-ui, sans-serif",
      googleFontUrl:
        'https://fonts.googleapis.com/css2?family=Orbitron:wght@600;800&display=swap'
    },
    heroArtwork: {
      src: 'img/hero-synthwave.svg',
      alt: 'Retro neon sunset over a glowing outrun perspective grid'
    },
    nowPlayingHint: 'Analog synths, neon grids & midnight highway energy',
    quotes: [
      'Eyes on the horizon. Analog synths locked at 88 MPH.',
      'Chrome sunsets and endless laser grids.',
      'Midnight drive with nowhere you have to be.',
      'Powered by vintage cassette tape and pure neon.',
      'When the arpeggio hits, the highway lights up.',
      'Retro future, streaming live tonight.',
      'Shift into overdrive and ride the skyline.'
    ],
    seededChat: [
      {
        id: 'synth-1',
        author: 'Turbo_84',
        text: 'Cruising through the neon grid tonight 🌆',
        time: '10:05 PM'
      }
    ]
  },

  jazz: {
    id: 'jazz',
    name: 'Jazz Lounge',
    emoji: '🎷',
    tagline: 'Dim smoky bar, warm brass & slow-spinning vinyl',
    cssClass: 'theme-jazz',
    // Replace with your real YouTube Playlist ID to activate this vibe:
    youtubePlaylistId: 'PLACEHOLDER_JAZZ_PLAYLIST_ID',
    startIndex: 0,
    ambientEffect: 'jazz',
    supportsRain: false,
    themeColor: '#0c0806',
    accentColors: ['#d49b54', '#9c4221', '#f3d5a5'],
    fontPairing: {
      display: "'Playfair Display', Georgia, serif",
      body: "'Poppins', system-ui, sans-serif",
      googleFontUrl:
        'https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700&display=swap'
    },
    heroArtwork: {
      src: 'img/hero-jazz.svg',
      alt: 'Dim smoky jazz lounge with brass vinyl silhouette'
    },
    nowPlayingHint: 'Velvet saxophone, upright bass & late-night vinyl warmth',
    quotes: [
      'Take a corner booth. The saxophone knows the story.',
      'Warm brass, brushed cymbals, and unhurried conversation.',
      'Every crackle on the vinyl is part of the melody.',
      'After midnight, the tempo slows down just right.',
      'Espresso, amber light, and walking basslines.',
      'No spotlight needed — just an upright piano and good company.'
    ],
    seededChat: [
      {
        id: 'jazz-1',
        author: 'BlueNoteSam',
        text: 'Nothing beats late-night brass and warm vinyl crackle 🎷',
        time: '11:45 PM'
      }
    ]
  }
};

/**
 * Check if a theme has a real YouTube playlist ID configured (not a placeholder).
 */
export function isThemeAvailable(theme) {
  return Boolean(
    theme &&
      theme.youtubePlaylistId &&
      !theme.youtubePlaylistId.startsWith('PLACEHOLDER_')
  );
}

/**
 * Dynamically load only the display font needed for the active theme.
 */
export function loadThemeFont(theme) {
  const url = theme?.fontPairing?.googleFontUrl;
  if (!url) return;

  const existing = document.querySelector(`link[data-theme-font="${theme.id}"]`);
  if (existing) return;

  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = url;
  link.dataset.themeFont = theme.id;
  document.head.appendChild(link);
}

/**
 * Apply visual theme attributes, metadata, hero artwork, and CSS class to the page.
 */
export function applyThemeToDocument(theme) {
  if (!theme) return;

  const root = document.documentElement;
  root.dataset.theme = theme.id;

  // Swap theme-* class cleanly on <html>
  Array.from(root.classList)
    .filter((cls) => cls.startsWith('theme-'))
    .forEach((cls) => root.classList.remove(cls));
  if (theme.cssClass) root.classList.add(theme.cssClass);

  // Load theme-specific Google display font on demand
  loadThemeFont(theme);

  // Update <meta name="theme-color">
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta && theme.themeColor) {
    themeMeta.setAttribute('content', theme.themeColor);
  }

  // Update document title
  document.title = `${theme.emoji} ${theme.name} — ${UI_STRINGS.brandName} (${UI_STRINGS.brandShort})`;

  // Update hero elements
  const vibeBadge = document.getElementById('hero-vibe-badge');
  const taglineEl = document.getElementById('hero-tagline');
  const heroImg = document.getElementById('hero-artwork');
  const radioBandEl = document.getElementById('radio-band');
  const quoteAvatarEl = document.getElementById('quote-avatar');

  if (vibeBadge) vibeBadge.textContent = `${theme.emoji} ${theme.name} Vibe`;
  if (taglineEl) taglineEl.textContent = theme.tagline;
  if (radioBandEl) radioBandEl.textContent = `${theme.name.toUpperCase()} • FM LIVE`;
  if (quoteAvatarEl) quoteAvatarEl.textContent = theme.emoji;

  if (heroImg && theme.heroArtwork) {
    heroImg.src = theme.heroArtwork.src;
    heroImg.alt = theme.heroArtwork.alt;
  }

  const ytPlaylistUrl = isThemeAvailable(theme)
    ? `https://www.youtube.com/playlist?list=${encodeURIComponent(theme.youtubePlaylistId)}`
    : '';
  const openYtBtn = document.getElementById('open-yt-playlist-btn');
  const footerYtLink = document.getElementById('footer-yt-playlist-link');

  if (openYtBtn) {
    openYtBtn.hidden = !ytPlaylistUrl;
    if (ytPlaylistUrl) {
      openYtBtn.href = ytPlaylistUrl;
      openYtBtn.setAttribute('aria-label', `Open ${theme.name} playlist on YouTube`);
    }
  }
  if (footerYtLink && ytPlaylistUrl) {
    footerYtLink.href = ytPlaylistUrl;
    footerYtLink.textContent = `YouTube ${theme.name} Playlist`;
  }
}
