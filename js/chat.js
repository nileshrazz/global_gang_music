import { UI_STRINGS } from './themes.js?v=12';

const CHAT_STORAGE = {
  username: 'ggm_chat_username',
  roomPrefix: 'ggm_chat_room_'
};

const CHAT_LIMITS = {
  maxChars: 200,
  rateLimitMs: 3000
};

const PROFANITY_LIST = [
  'fuck',
  'shit',
  'bitch',
  'asshole',
  'bastard',
  'dick',
  'cunt',
  'chutiya',
  'madarchod',
  'behenchod',
  'bhosdike',
  'gandu',
  'harami'
];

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
    // Ignore storage errors
  }
}

function filterProfanity(text) {
  let clean = text;
  PROFANITY_LIST.forEach((word) => {
    const pattern = new RegExp(`\\b${word}\\b`, 'gi');
    clean = clean.replace(pattern, (match) => '*'.repeat(match.length));
  });
  return clean;
}

/**
 * Demo Chat Adapter backed by localStorage with per-theme rooms.
 * To plug in Firebase or WebSockets, implement a class with:
 *   - joinRoom(roomId, seededMessages, onUpdate)
 *   - sendMessage(roomId, { author, text })
 */
class DemoChatAdapter {
  constructor() {
    this.rooms = new Map();
    this.onUpdate = null;
  }

  joinRoom(roomId, seededMessages, onUpdate) {
    this.onUpdate = onUpdate;
    const key = `${CHAT_STORAGE.roomPrefix}${roomId}`;
    const raw = safeGet(key);
    let messages = null;

    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          messages = parsed;
        }
      } catch {
        messages = null;
      }
    }

    if (!messages) {
      messages = Array.isArray(seededMessages) ? [...seededMessages] : [];
      safeSet(key, JSON.stringify(messages));
    }

    this.rooms.set(roomId, messages);
    if (this.onUpdate) this.onUpdate(messages);
  }

  sendMessage(roomId, { author, text }) {
    const now = new Date();
    const time = now.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit'
    });

    const current = this.rooms.get(roomId) || [];
    const nextMsg = {
      id: `msg-${Date.now()}`,
      author,
      text,
      time
    };

    const updated = [...current.slice(-49), nextMsg];
    this.rooms.set(roomId, updated);
    safeSet(`${CHAT_STORAGE.roomPrefix}${roomId}`, JSON.stringify(updated));

    if (this.onUpdate) this.onUpdate(updated);
    return Promise.resolve(nextMsg);
  }
}

export function createChatAdapter() {
  // Replace with FirebaseChatAdapter or WebSocketChatAdapter for production multi-user chat
  return new DemoChatAdapter();
}

/**
 * Initialize the per-theme Live Chat slide-up drawer.
 */
export function initChat({ initialTheme }) {
  const fabChat = document.getElementById('fab-chat');
  const unreadBadge = document.getElementById('chat-unread-badge');
  const drawer = document.getElementById('chat-drawer');
  const closeBtn = document.getElementById('close-chat-btn');
  const titleEl = document.getElementById('chat-drawer-title');
  const subtitleEl = document.getElementById('chat-mode-label');
  const messagesEl = document.getElementById('chat-messages');
  const namePromptForm = document.getElementById('chat-name-prompt');
  const nameInput = document.getElementById('chat-name-input');
  const chatForm = document.getElementById('chat-form');
  const chatInput = document.getElementById('chat-input');
  const charCountEl = document.getElementById('chat-char-count');
  const feedbackEl = document.getElementById('chat-feedback');

  if (!drawer || !fabChat || !messagesEl) {
    return { switchRoom: () => {} };
  }

  const adapter = createChatAdapter();
  let activeTheme = initialTheme;
  let username = safeGet(CHAT_STORAGE.username, '');
  let isOpen = false;
  let unreadCount = Array.isArray(activeTheme.seededChat) ? activeTheme.seededChat.length : 0;
  let lastSentAt = 0;
  let pendingText = '';

  if (subtitleEl) subtitleEl.textContent = UI_STRINGS.chat.demoModeLabel;

  const updateUnreadBadge = () => {
    if (!unreadBadge) return;
    if (unreadCount > 0 && !isOpen) {
      unreadBadge.hidden = false;
      unreadBadge.textContent = unreadCount > 9 ? '9+' : String(unreadCount);
    } else {
      unreadBadge.hidden = true;
    }
  };

  const renderMessages = (msgs) => {
    messagesEl.innerHTML = '';
    msgs.forEach((msg) => {
      const card = document.createElement('div');
      card.className = 'chat-msg';

      const head = document.createElement('div');
      head.className = 'chat-msg-head';

      const authorSpan = document.createElement('span');
      authorSpan.className = 'chat-msg-author';
      authorSpan.textContent = msg.author;

      const timeSpan = document.createElement('span');
      timeSpan.className = 'chat-msg-time';
      timeSpan.textContent = msg.time;

      const bodyP = document.createElement('p');
      bodyP.className = 'chat-msg-text';
      bodyP.textContent = msg.text;

      head.append(authorSpan, timeSpan);
      card.append(head, bodyP);
      messagesEl.appendChild(card);
    });
    messagesEl.scrollTop = messagesEl.scrollHeight;
  };

  const loadRoomForTheme = (theme) => {
    activeTheme = theme;
    if (titleEl) {
      titleEl.textContent = `${theme.emoji} ${theme.name} · ${UI_STRINGS.chat.titlePrefix}`;
    }
    adapter.joinRoom(theme.id, theme.seededChat, renderMessages);
    if (!isOpen) {
      unreadCount = Array.isArray(theme.seededChat) ? theme.seededChat.length : 0;
      updateUnreadBadge();
    }
  };

  const openDrawer = () => {
    isOpen = true;
    unreadCount = 0;
    updateUnreadBadge();
    drawer.hidden = false;
    fabChat.setAttribute('aria-expanded', 'true');
    messagesEl.scrollTop = messagesEl.scrollHeight;
    if (chatInput) chatInput.focus();
  };

  const closeDrawer = () => {
    isOpen = false;
    drawer.hidden = true;
    fabChat.setAttribute('aria-expanded', 'false');
    fabChat.focus();
  };

  fabChat.addEventListener('click', () => {
    if (isOpen) closeDrawer();
    else openDrawer();
  });

  if (closeBtn) closeBtn.addEventListener('click', closeDrawer);

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && isOpen) {
      closeDrawer();
    }
  });

  if (chatInput && charCountEl) {
    chatInput.addEventListener('input', () => {
      charCountEl.textContent = `${chatInput.value.length}/${CHAT_LIMITS.maxChars}`;
      if (feedbackEl) feedbackEl.textContent = '';
    });
  }

  const submitMessage = (rawText) => {
    const trimmed = rawText.trim();
    if (!trimmed) return;

    if (trimmed.length > CHAT_LIMITS.maxChars) {
      if (feedbackEl) {
        feedbackEl.textContent = UI_STRINGS.chat.maxCharMsg.replace(
          '{max}',
          String(CHAT_LIMITS.maxChars)
        );
      }
      return;
    }

    const now = Date.now();
    const waitMs = CHAT_LIMITS.rateLimitMs - (now - lastSentAt);
    if (waitMs > 0) {
      const sec = Math.ceil(waitMs / 1000);
      if (feedbackEl) {
        feedbackEl.textContent = UI_STRINGS.chat.rateLimitMsg.replace('{sec}', String(sec));
      }
      return;
    }

    if (!username) {
      pendingText = trimmed;
      if (namePromptForm) namePromptForm.hidden = false;
      if (nameInput) nameInput.focus();
      return;
    }

    lastSentAt = now;
    const cleanText = filterProfanity(trimmed);
    adapter.sendMessage(activeTheme.id, { author: username, text: cleanText });

    if (chatInput) chatInput.value = '';
    if (charCountEl) charCountEl.textContent = `0/${CHAT_LIMITS.maxChars}`;
    if (feedbackEl) feedbackEl.textContent = '';
  };

  if (chatForm) {
    chatForm.addEventListener('submit', (event) => {
      event.preventDefault();
      submitMessage(chatInput ? chatInput.value : '');
    });
  }

  if (namePromptForm) {
    namePromptForm.addEventListener('submit', (event) => {
      event.preventDefault();
      const chosen = (nameInput ? nameInput.value : '').trim();
      if (!chosen) return;
      username = filterProfanity(chosen).slice(0, 24);
      safeSet(CHAT_STORAGE.username, username);
      namePromptForm.hidden = true;

      if (pendingText) {
        const queued = pendingText;
        pendingText = '';
        submitMessage(queued);
      } else if (chatInput) {
        chatInput.focus();
      }
    });
  }

  loadRoomForTheme(initialTheme);

  return {
    switchRoom: loadRoomForTheme
  };
}
