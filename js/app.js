import {
  DEFAULT_THEME_ID,
  THEMES,
  UI_STRINGS,
  applyThemeToDocument,
  isThemeAvailable
} from './themes.js?v=12';
import { createRadioPlayer } from './player.js?v=12';
import { initChat } from './chat.js?v=12';

const APP_STORAGE = {
  theme: 'ggm_active_theme',
  rainEnabled: 'ggm_rain_enabled',
  rainVolume: 'ggm_rain_volume',
  installDismissed: 'ggm_install_dismissed'
};

function safeGet(key, fallback = null) {
  try {
    const val = window.localStorage.getItem(key);
    return val !== null ? val : fallback;
  } catch {
    return fallback;
  }
}

function safeSet(key, value) {
  try {
    window.localStorage.setItem(key, String(value));
  } catch {
    // Ignore private mode / storage quota errors
  }
}

/* ============================================================================
   TOAST NOTIFICATIONS
   ============================================================================ */

function createToaster() {
  const toastEl = document.getElementById('toast-banner');
  let timer = null;

  return (message) => {
    if (!toastEl || !message) return;
    toastEl.textContent = message;
    toastEl.hidden = false;
    if (timer) window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      toastEl.hidden = true;
    }, 3200);
  };
}

/* ============================================================================
   SIMULATED LIVE LISTENER COUNT (~900 to ~1300)
   ============================================================================ */

function initOnlineCounter() {
  const countEl = document.getElementById('online-count');
  if (!countEl) return;

  let count = 1040 + Math.floor(Math.random() * 140);
  countEl.textContent = count.toLocaleString('en-US');

  window.setInterval(() => {
    const delta = Math.floor(Math.random() * 17) - 8;
    count = Math.min(1300, Math.max(900, count + delta));
    countEl.textContent = count.toLocaleString('en-US');
  }, 4500);
}

/* ============================================================================
   ROTATING QUOTES ENGINE (PER THEME, ~15s)
   ============================================================================ */

function initQuotesController(initialTheme) {
  const quoteEl = document.getElementById('quote-text');
  const nextBtn = document.getElementById('next-quote-btn');
  let quotes = Array.isArray(initialTheme.quotes) ? initialTheme.quotes : [];
  let index = 0;

  const renderQuote = (animate = false) => {
    if (!quoteEl || quotes.length === 0) return;
    if (!animate) {
      quoteEl.textContent = quotes[index];
      return;
    }
    quoteEl.classList.add('is-fading');
    window.setTimeout(() => {
      quoteEl.textContent = quotes[index];
      quoteEl.classList.remove('is-fading');
    }, 220);
  };

  const advance = () => {
    if (quotes.length === 0) return;
    index = (index + 1) % quotes.length;
    renderQuote(true);
  };

  let timer = window.setInterval(advance, 15000);

  if (nextBtn) {
    nextBtn.addEventListener('click', () => {
      window.clearInterval(timer);
      advance();
      timer = window.setInterval(advance, 15000);
    });
  }

  renderQuote(false);

  return {
    setTheme(theme) {
      quotes = Array.isArray(theme.quotes) ? theme.quotes : [];
      index = Math.floor(Math.random() * Math.max(1, quotes.length));
      renderQuote(true);
    }
  };
}

/* ============================================================================
   WEB AUDIO RAIN LAYER (FOR THEMES WITH supportsRain: true)
   ============================================================================ */

class RainAudioEngine {
  constructor() {
    this.ctx = null;
    this.gainNode = null;
    this.isRunning = false;
    this.volume = 0.45;
  }

  ensureContext() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    const bufferSize = this.ctx.sampleRate * 3;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = buffer.getChannelData(0);

    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < bufferSize; i += 1) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      output[i] = (b0 + b1 + b2 + white * 0.1848) * 0.05;
    }

    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const lowpass = this.ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 1400;

    const highpass = this.ctx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.value = 260;

    this.gainNode = this.ctx.createGain();
    this.gainNode.gain.value = 0;

    source.connect(highpass);
    highpass.connect(lowpass);
    lowpass.connect(this.gainNode);
    this.gainNode.connect(this.ctx.destination);
    source.start();
  }

  start() {
    this.ensureContext();
    if (!this.ctx || !this.gainNode) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.isRunning = true;
    this.gainNode.gain.setTargetAtTime(this.volume * 0.45, this.ctx.currentTime, 0.25);
  }

  stop() {
    this.isRunning = false;
    if (!this.ctx || !this.gainNode) return;
    this.gainNode.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2);
  }

  setVolume(percent) {
    this.volume = Math.max(0, Math.min(1, percent / 100));
    if (this.isRunning && this.ctx && this.gainNode) {
      this.gainNode.gain.setTargetAtTime(this.volume * 0.45, this.ctx.currentTime, 0.1);
    }
  }
}

function initRainController(initialTheme) {
  const rainOverlay = document.getElementById('rain-overlay');
  const extrasBar = document.getElementById('theme-extras-bar');
  const consoleBtn = document.getElementById('rain-toggle-btn');
  const fabBtn = document.getElementById('fab-rain');
  const volWrap = document.getElementById('rain-vol-wrap');
  const volSlider = document.getElementById('rain-volume');

  const engine = new RainAudioEngine();
  let supportsRain = Boolean(initialTheme.supportsRain);
  let enabled = safeGet(APP_STORAGE.rainEnabled, 'false') === 'true';

  const savedVol = Number(safeGet(APP_STORAGE.rainVolume, '45'));
  const initialVol = Number.isFinite(savedVol) ? Math.min(100, Math.max(0, savedVol)) : 45;
  if (volSlider) volSlider.value = String(initialVol);
  engine.setVolume(initialVol);

  const applyRainUI = (allowAudioStart = false) => {
    const active = supportsRain && enabled;
    if (extrasBar) extrasBar.hidden = !supportsRain;
    if (fabBtn) fabBtn.hidden = !supportsRain;
    if (rainOverlay) rainOverlay.classList.toggle('is-active', active);
    if (consoleBtn) consoleBtn.setAttribute('aria-pressed', String(active));
    if (fabBtn) fabBtn.setAttribute('aria-pressed', String(active));
    if (volWrap) volWrap.hidden = !active;

    if (active && allowAudioStart) {
      engine.start();
    } else if (!active) {
      engine.stop();
    }
  };

  const toggleRain = () => {
    if (!supportsRain) return;
    enabled = !enabled;
    safeSet(APP_STORAGE.rainEnabled, enabled);
    applyRainUI(true);
  };

  if (consoleBtn) consoleBtn.addEventListener('click', toggleRain);
  if (fabBtn) fabBtn.addEventListener('click', toggleRain);

  if (volSlider) {
    volSlider.addEventListener('input', (event) => {
      const val = Number(event.target.value);
      engine.setVolume(val);
      safeSet(APP_STORAGE.rainVolume, val);
    });
  }

  applyRainUI(false);

  if (enabled) {
    const resumeRain = () => {
      if (supportsRain && enabled) engine.start();
    };
    window.addEventListener('pointerdown', resumeRain, { once: true });
    window.addEventListener('keydown', resumeRain, { once: true });
  }

  return {
    syncTheme(theme) {
      supportsRain = Boolean(theme.supportsRain);
      applyRainUI(supportsRain && enabled);
    }
  };
}

/* ============================================================================
   THEME PICKER UI (KEYBOARD ACCESSIBLE BOTTOM SHEET / DESKTOP BAR)
   ============================================================================ */

function initThemePicker({ initialTheme, onSelectTheme, showToast }) {
  const backdrop = document.getElementById('theme-picker-backdrop');
  const panel = document.getElementById('theme-picker');
  const grid = document.getElementById('theme-options-grid');
  const closeBtn = document.getElementById('close-picker-btn');
  const topBtn = document.getElementById('top-vibe-btn');
  const fabBtn = document.getElementById('fab-vibe');

  if (!panel || !grid) return { setActiveTheme: () => {} };

  let activeId = initialTheme.id;
  let isOpen = false;
  let openerEl = null;
  const optionButtons = [];

  const renderOptions = () => {
    grid.innerHTML = '';
    optionButtons.length = 0;

    Object.values(THEMES).forEach((theme) => {
      const available = isThemeAvailable(theme);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'theme-option';
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', String(theme.id === activeId));
      btn.dataset.themeId = theme.id;

      if (!available) {
        btn.disabled = true;
        btn.setAttribute('aria-disabled', 'true');
      }

      const main = document.createElement('div');
      main.className = 'theme-opt-main';

      const emoji = document.createElement('span');
      emoji.className = 'theme-opt-emoji';
      emoji.setAttribute('aria-hidden', 'true');
      emoji.textContent = theme.emoji;

      const textWrap = document.createElement('div');
      const name = document.createElement('span');
      name.className = 'theme-opt-name';
      name.textContent = theme.name;

      const hint = document.createElement('span');
      hint.className = 'theme-opt-hint';
      hint.textContent = available ? theme.nowPlayingHint : UI_STRINGS.picker.comingSoonHint;

      textWrap.append(name, hint);
      main.append(emoji, textWrap);

      const right = document.createElement('div');
      right.className = 'theme-opt-right';

      const swatches = document.createElement('div');
      swatches.className = 'theme-swatches';
      swatches.setAttribute('aria-hidden', 'true');
      theme.accentColors.forEach((hex) => {
        const dot = document.createElement('span');
        dot.style.backgroundColor = hex;
        swatches.appendChild(dot);
      });

      const statusTag = document.createElement('span');
      statusTag.className = 'theme-status-tag';
      if (!available) statusTag.textContent = UI_STRINGS.picker.comingSoon;
      else if (theme.id === activeId) statusTag.textContent = UI_STRINGS.picker.activeBadge;
      else statusTag.textContent = 'Play';

      right.append(swatches, statusTag);
      btn.append(main, right);

      btn.addEventListener('click', () => {
        if (!available) {
          showToast(UI_STRINGS.picker.comingSoonHint);
          return;
        }
        onSelectTheme(theme.id);
        closePicker();
      });

      grid.appendChild(btn);
      optionButtons.push(btn);
    });
  };

  const openPicker = (trigger) => {
    openerEl = trigger || document.activeElement;
    isOpen = true;
    renderOptions();
    if (backdrop) backdrop.hidden = false;
    panel.hidden = false;
    if (topBtn) topBtn.setAttribute('aria-expanded', 'true');
    if (fabBtn) fabBtn.setAttribute('aria-expanded', 'true');

    const activeBtn =
      optionButtons.find((b) => b.dataset.themeId === activeId) || optionButtons[0];
    if (activeBtn) activeBtn.focus();
  };

  const closePicker = () => {
    if (!isOpen) return;
    isOpen = false;
    if (backdrop) backdrop.hidden = true;
    panel.hidden = true;
    if (topBtn) topBtn.setAttribute('aria-expanded', 'false');
    if (fabBtn) fabBtn.setAttribute('aria-expanded', 'false');
    if (openerEl && typeof openerEl.focus === 'function') openerEl.focus();
  };

  const togglePicker = (trigger) => {
    if (isOpen) closePicker();
    else openPicker(trigger);
  };

  if (topBtn) topBtn.addEventListener('click', () => togglePicker(topBtn));
  if (fabBtn) fabBtn.addEventListener('click', () => togglePicker(fabBtn));
  if (closeBtn) closeBtn.addEventListener('click', closePicker);
  if (backdrop) backdrop.addEventListener('click', closePicker);

  panel.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      closePicker();
      return;
    }

    if (event.key === 'Tab') {
      const focusables = [closeBtn, ...optionButtons.filter((b) => !b.disabled)].filter(Boolean);
      if (focusables.length > 0) {
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
      return;
    }

    const enabledButtons = optionButtons.filter((b) => !b.disabled);
    if (enabledButtons.length === 0) return;

    const currentIdx = enabledButtons.indexOf(document.activeElement);
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault();
      const next = enabledButtons[(currentIdx + 1) % enabledButtons.length];
      if (next) next.focus();
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault();
      const prev = enabledButtons[(currentIdx - 1 + enabledButtons.length) % enabledButtons.length];
      if (prev) prev.focus();
    }
  });

  renderOptions();

  return {
    setActiveTheme(themeId) {
      activeId = themeId;
      if (isOpen) renderOptions();
    }
  };
}

/* ============================================================================
   ACCESSIBLE SUPPORT MODAL (FOCUS TRAP, ESC, ×)
   ============================================================================ */

function initModals() {
  const modal = document.getElementById('support-modal');
  const openBtn = document.getElementById('open-support-btn');
  if (!modal || !openBtn) return;

  let lastFocus = null;

  const getFocusables = () =>
    Array.from(
      modal.querySelectorAll(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )
    ).filter((el) => !el.hidden && el.offsetParent !== null);

  const open = () => {
    lastFocus = openBtn;
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    const focusables = getFocusables();
    if (focusables[0]) focusables[0].focus();
  };

  const close = () => {
    if (modal.hidden) return;
    modal.hidden = true;
    document.body.style.overflow = '';
    if (lastFocus) lastFocus.focus();
  };

  openBtn.addEventListener('click', open);
  modal.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', close);
  });
  modal.addEventListener('click', (event) => {
    if (event.target === modal) close();
  });

  document.addEventListener('keydown', (event) => {
    if (modal.hidden) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      return;
    }
    if (event.key === 'Tab') {
      const focusables = getFocusables();
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });
}

/* ============================================================================
   PWA SERVICE WORKER & CUSTOM INSTALL BANNER
   ============================================================================ */

function initPWA() {
  if ('serviceWorker' in navigator) {
    const hadController = Boolean(navigator.serviceWorker.controller);
    let refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || refreshing) return;
      refreshing = true;
      window.location.reload();
    });
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {});
    });
  }

  const banner = document.getElementById('install-banner');
  const installBtn = document.getElementById('install-btn');
  const dismissBtn = document.getElementById('install-dismiss-btn');
  if (!banner || !installBtn || !dismissBtn) return;

  let deferredPrompt = null;

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    if (safeGet(APP_STORAGE.installDismissed, 'false') === 'true') return;
    deferredPrompt = event;
    banner.hidden = false;
  });

  installBtn.addEventListener('click', async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
    banner.hidden = true;
  });

  dismissBtn.addEventListener('click', () => {
    banner.hidden = true;
    safeSet(APP_STORAGE.installDismissed, 'true');
  });

  window.addEventListener('appinstalled', () => {
    banner.hidden = true;
    deferredPrompt = null;
  });
}

/* ============================================================================
   RESOLVE INITIAL THEME FROM HASH / LOCALSTORAGE / DEFAULT
   ============================================================================ */

function getThemeIdFromHash() {
  const match = window.location.hash.match(/theme=([a-z0-9_-]+)/i);
  return match ? match[1].toLowerCase() : null;
}

function resolveTheme(showToast) {
  const hashId = getThemeIdFromHash();
  const storedId = safeGet(APP_STORAGE.theme, DEFAULT_THEME_ID);
  const candidateId = hashId || storedId || DEFAULT_THEME_ID;
  const candidate = THEMES[candidateId];

  if (candidate && isThemeAvailable(candidate)) {
    return candidate;
  }

  if (hashId && candidate && !isThemeAvailable(candidate)) {
    window.setTimeout(() => {
      showToast(`${candidate.name} is coming soon — tuned to ${THEMES[DEFAULT_THEME_ID].name}!`);
    }, 300);
  }

  return THEMES[DEFAULT_THEME_ID];
}

/* ============================================================================
   BOOTSTRAP APPLICATION
   ============================================================================ */

function bootstrap() {
  const showToast = createToaster();
  let currentTheme = resolveTheme(showToast);

  applyThemeToDocument(currentTheme);
  safeSet(APP_STORAGE.theme, currentTheme.id);

  if (getThemeIdFromHash() !== currentTheme.id) {
    window.history.replaceState(null, '', `#theme=${currentTheme.id}`);
  }

  initOnlineCounter();
  const quotes = initQuotesController(currentTheme);
  const rain = initRainController(currentTheme);
  const chat = initChat({ initialTheme: currentTheme });
  const player = createRadioPlayer({
    initialTheme: currentTheme,
    onToast: showToast
  });

  const selectTheme = (themeId) => {
    const nextTheme = THEMES[themeId];
    if (!nextTheme || nextTheme.id === currentTheme.id) return;
    if (!isThemeAvailable(nextTheme)) {
      showToast(UI_STRINGS.picker.comingSoonHint);
      return;
    }

    currentTheme = nextTheme;
    safeSet(APP_STORAGE.theme, nextTheme.id);
    window.history.replaceState(null, '', `#theme=${nextTheme.id}`);

    applyThemeToDocument(nextTheme);
    quotes.setTheme(nextTheme);
    rain.syncTheme(nextTheme);
    chat.switchRoom(nextTheme);
    player.switchTheme(nextTheme);
    picker.setActiveTheme(nextTheme.id);
  };

  const picker = initThemePicker({
    initialTheme: currentTheme,
    onSelectTheme: selectTheme,
    showToast
  });

  window.addEventListener('hashchange', () => {
    const hashId = getThemeIdFromHash();
    if (hashId && THEMES[hashId]) {
      selectTheme(hashId);
    }
  });

  document.addEventListener('visibilitychange', () => {
    document.body.classList.toggle('is-tab-hidden', document.hidden);
  });

  initModals();
  initPWA();
}

bootstrap();
