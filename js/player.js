import { UI_STRINGS, isThemeAvailable } from './themes.js?v=12';

const PLAYER_STORAGE = {
  volume: 'ggm_player_volume',
  shuffle: 'ggm_player_shuffle',
  loop: 'ggm_player_repeat_one',
  trackMeta: 'ggm_track_meta_v1',
  trackViews: 'ggm_track_views_v1'
};

function cleanArtistName(author) {
  return (author || '').replace(/\s*-\s*Topic$/i, '').trim();
}

function formatCompactViews(count) {
  try {
    return new Intl.NumberFormat('en', {
      notation: 'compact',
      maximumFractionDigits: 1
    }).format(count);
  } catch {
    return String(count);
  }
}

function getStored(key, fallback) {
  try {
    const val = window.localStorage.getItem(key);
    return val !== null ? val : fallback;
  } catch {
    return fallback;
  }
}

function setStored(key, val) {
  try {
    window.localStorage.setItem(key, String(val));
  } catch {
    // Ignore storage quota / private-browsing failures
  }
}

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Create and manage the YouTube IFrame radio player with theme-switching,
 * volume fading, Media Session controls, and error recovery.
 */
export function createRadioPlayer({ initialTheme, onToast }) {
  const consoleEl = document.querySelector('.radio-console');
  const statusEl = document.getElementById('player-status');
  const counterEl = document.getElementById('track-counter');
  const titleEl = document.getElementById('track-title');
  const artistEl = document.getElementById('track-artist');
  const progressRange = document.getElementById('progress-range');
  const timeElapsedEl = document.getElementById('time-elapsed');
  const timeTotalEl = document.getElementById('time-total');
  const dialNeedle = document.getElementById('dial-needle');

  const tuneInWrap = document.getElementById('tune-in-wrap');
  const tuneInBtn = document.getElementById('tune-in-btn');
  const playPauseBtn = document.getElementById('play-pause-btn');
  const playIcon = document.getElementById('play-icon');
  const playLabel = document.getElementById('play-label');
  const prevBtn = document.getElementById('prev-btn');
  const nextBtn = document.getElementById('next-btn');
  const muteBtn = document.getElementById('mute-btn');
  const muteIcon = document.getElementById('mute-icon');
  const volumeSlider = document.getElementById('volume-slider');

  const playlistToggleBtn = document.getElementById('playlist-toggle-btn');
  const playlistToggleLabel = document.getElementById('playlist-toggle-label');
  const playlistPanel = document.getElementById('playlist-panel');
  const loopBtn = document.getElementById('loop-btn');
  const shuffleBtn = document.getElementById('shuffle-btn');
  const luckyBtn = document.getElementById('lucky-btn');
  const playlistTracksEl = document.getElementById('playlist-tracks');

  let activeTheme = initialTheme;
  let loadedPlaylistId = null;
  let player = null;
  let apiReady = false;
  let apiLoaded = false;
  let hasUserTunedIn = false;
  let pendingPlay = false;
  let pendingLuckyJump = false;
  let isPlaying = false;
  let isMuted = false;
  let isSeeking = false;
  let consecutiveErrors = 0;
  let progressTimer = null;
  let switchDebounceTimer = null;
  let fadeTimer = null;
  let switchGeneration = 0;

  const trackMetaCache = new Map();
  const inFlightMeta = new Set();
  const failedMeta = new Set();

  const viewCountCache = new Map();
  const inFlightViews = new Set();
  const luckyCursorByPlaylist = new Map();
  let isLuckyBusy = false;

  // Restore cached YouTube view counts
  try {
    const rawViews = getStored(PLAYER_STORAGE.trackViews, '');
    if (rawViews) {
      const parsedViews = JSON.parse(rawViews);
      if (parsedViews && typeof parsedViews === 'object') {
        Object.entries(parsedViews).forEach(([vid, count]) => {
          if (Number.isFinite(Number(count))) {
            viewCountCache.set(vid, Number(count));
          }
        });
      }
    }
  } catch {
    // Ignore malformed view cache
  }

  const persistViewCountCache = () => {
    try {
      const entries = Array.from(viewCountCache.entries()).slice(-250);
      setStored(PLAYER_STORAGE.trackViews, JSON.stringify(Object.fromEntries(entries)));
    } catch {
      // Ignore storage quota errors
    }
  };

  const hydratePlaylistViewCounts = async (videoIds) => {
    if (!Array.isArray(videoIds) || videoIds.length === 0) return;
    const missing = videoIds.filter(
      (id) => id && !viewCountCache.has(id) && !inFlightViews.has(id)
    );
    if (missing.length === 0) return;

    const concurrency = 3;
    let cursor = 0;

    const worker = async () => {
      while (cursor < missing.length) {
        const idx = cursor;
        cursor += 1;
        const videoId = missing[idx];
        inFlightViews.add(videoId);
        try {
          const res = await window.fetch(
            `https://returnyoutubedislikeapi.com/votes?videoId=${encodeURIComponent(videoId)}`
          );
          if (res.ok) {
            const data = await res.json();
            if (typeof data.viewCount === 'number' && Number.isFinite(data.viewCount)) {
              viewCountCache.set(videoId, data.viewCount);
            }
          }
        } catch {
          // Ignore network errors for individual videos
        } finally {
          inFlightViews.delete(videoId);
        }
      }
    };

    await Promise.all(
      Array.from({ length: Math.min(concurrency, missing.length) }, worker)
    );
    persistViewCountCache();
  };

  // Restore previously cached YouTube titles/artists
  try {
    const rawMeta = getStored(PLAYER_STORAGE.trackMeta, '');
    if (rawMeta) {
      const parsed = JSON.parse(rawMeta);
      if (parsed && typeof parsed === 'object') {
        Object.entries(parsed).forEach(([vid, info]) => {
          if (info && info.title) trackMetaCache.set(vid, info);
        });
      }
    }
  } catch {
    // Ignore malformed cache
  }

  const persistTrackMetaCache = () => {
    try {
      const entries = Array.from(trackMetaCache.entries()).slice(-250);
      setStored(PLAYER_STORAGE.trackMeta, JSON.stringify(Object.fromEntries(entries)));
    } catch {
      // Ignore storage quota errors
    }
  };

  const applyMetaToRow = (videoId, info) => {
    if (!playlistTracksEl || !info) return;
    playlistTracksEl
      .querySelectorAll(`[data-video-id="${videoId}"]`)
      .forEach((row) => {
        const nameEl = row.querySelector('.playlist-track-name');
        const artistElRow = row.querySelector('.playlist-track-artist');
        if (nameEl) nameEl.textContent = info.title;
        if (artistElRow) {
          artistElRow.textContent = info.author || '';
          artistElRow.hidden = !info.author;
        }
      });
  };

  const hydratePlaylistMetadata = async (videoIds) => {
    if (!Array.isArray(videoIds) || videoIds.length === 0) return;
    const missing = videoIds.filter(
      (id) => id && !trackMetaCache.has(id) && !inFlightMeta.has(id) && !failedMeta.has(id)
    );
    if (missing.length === 0) return;

    const concurrency = 4;
    let cursor = 0;

    const worker = async () => {
      while (cursor < missing.length) {
        const idx = cursor;
        cursor += 1;
        const videoId = missing[idx];
        inFlightMeta.add(videoId);
        try {
          const endpoint = `https://www.youtube.com/oembed?url=${encodeURIComponent(
            `https://www.youtube.com/watch?v=${videoId}`
          )}&format=json`;
          const res = await window.fetch(endpoint);
          if (res.ok) {
            const data = await res.json();
            const info = {
              title: data.title || `Track (${videoId})`,
              author: cleanArtistName(data.author_name)
            };
            trackMetaCache.set(videoId, info);
            applyMetaToRow(videoId, info);
          } else {
            failedMeta.add(videoId);
            applyMetaToRow(videoId, { title: `Unavailable track (${videoId})`, author: '' });
          }
        } catch {
          failedMeta.add(videoId);
          applyMetaToRow(videoId, { title: `Track (${videoId})`, author: '' });
        } finally {
          inFlightMeta.delete(videoId);
        }
      }
    };

    await Promise.all(
      Array.from({ length: Math.min(concurrency, missing.length) }, worker)
    );
    persistTrackMetaCache();
  };

  const savedVol = Number(getStored(PLAYER_STORAGE.volume, '80'));
  let volume = Number.isFinite(savedVol) ? Math.min(100, Math.max(0, savedVol)) : 80;
  let shuffleEnabled = getStored(PLAYER_STORAGE.shuffle, 'true') !== 'false';
  let loopEnabled = getStored(PLAYER_STORAGE.loop, 'false') === 'true';
  let lockedLoopIndex = null;
  let lockedLoopVideoId = null;
  let isLoopSeeking = false;
  setStored(PLAYER_STORAGE.shuffle, shuffleEnabled);
  setStored(PLAYER_STORAGE.loop, loopEnabled);

  if (volumeSlider) volumeSlider.value = String(volume);

  const updatePlaylistModeUI = () => {
    if (loopBtn) {
      loopBtn.setAttribute('aria-pressed', String(loopEnabled));
      loopBtn.setAttribute('aria-label', loopEnabled ? UI_STRINGS.player.loopOn : UI_STRINGS.player.loopOff);
    }
    if (shuffleBtn) {
      shuffleBtn.setAttribute('aria-pressed', String(shuffleEnabled));
      shuffleBtn.setAttribute(
        'aria-label',
        shuffleEnabled ? UI_STRINGS.player.shuffleOn : UI_STRINGS.player.shuffleOff
      );
    }
    if (nextBtn) {
      nextBtn.disabled = loopEnabled;
      nextBtn.setAttribute('aria-disabled', String(loopEnabled));
    }
    if (prevBtn) {
      prevBtn.disabled = loopEnabled;
      prevBtn.setAttribute('aria-disabled', String(loopEnabled));
    }
  };

  const centerActiveTrackInPlaylist = ({ instant = false } = {}) => {
    if (!playlistTracksEl || !playlistPanel || playlistPanel.hidden) return;
    const activeBtn = playlistTracksEl.querySelector('.playlist-track-item.is-active');
    if (!activeBtn) return;

    const containerRect = playlistTracksEl.getBoundingClientRect();
    const activeRect = activeBtn.getBoundingClientRect();
    if (containerRect.height <= 0) return;

    const targetTop = Math.max(
      0,
      activeRect.top -
        containerRect.top +
        playlistTracksEl.scrollTop -
        containerRect.height / 2 +
        activeRect.height / 2
    );

    const reducedMotion =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const behavior = instant || reducedMotion ? 'auto' : 'smooth';

    if (typeof playlistTracksEl.scrollTo === 'function') {
      playlistTracksEl.scrollTo({ top: targetTop, behavior });
    } else {
      playlistTracksEl.scrollTop = targetTop;
    }
  };

  const renderPlaylistQueue = ({ instantCenter = false } = {}) => {
    if (!playlistTracksEl) return;

    let playlist = null;
    let activeIdx = -1;
    try {
      if (player && typeof player.getPlaylist === 'function') {
        playlist = player.getPlaylist();
      }
      if (player && typeof player.getPlaylistIndex === 'function') {
        activeIdx = player.getPlaylistIndex();
      }
    } catch {
      playlist = null;
    }

    if (!Array.isArray(playlist) || playlist.length === 0) {
      playlistTracksEl.innerHTML = '';
      const emptyP = document.createElement('p');
      emptyP.className = 'playlist-empty';
      emptyP.textContent = UI_STRINGS.player.playlistEmptyHint;
      playlistTracksEl.appendChild(emptyP);
      return;
    }

    const prevScrollTop = playlistTracksEl.scrollTop;
    playlistTracksEl.innerHTML = '';
    playlist.forEach((videoId, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'playlist-track-item';
      btn.setAttribute('role', 'listitem');
      if (idx === activeIdx) {
        btn.classList.add('is-active');
        btn.setAttribute('aria-current', 'true');
      }

      const left = document.createElement('span');
      left.className = 'playlist-track-left';

      const num = document.createElement('span');
      num.className = 'playlist-track-num';
      num.textContent = String(idx + 1).padStart(2, '0');

      const cached = trackMetaCache.get(videoId);
      const metaWrap = document.createElement('span');
      metaWrap.className = 'playlist-track-meta';

      const name = document.createElement('span');
      name.className = 'playlist-track-name';
      name.textContent = cached?.title || `Loading song #${idx + 1}...`;

      const artistRow = document.createElement('span');
      artistRow.className = 'playlist-track-artist';
      artistRow.textContent = cached?.author || '';
      artistRow.hidden = !cached?.author;

      metaWrap.append(name, artistRow);
      left.append(num, metaWrap);

      btn.dataset.videoId = videoId;

      const badge = document.createElement('span');
      badge.className = 'playlist-track-badge';
      badge.textContent = idx === activeIdx ? '▶ Playing' : 'Play';

      btn.append(left, badge);
      btn.addEventListener('click', () => {
        if (!player || typeof player.playVideoAt !== 'function') return;
        consecutiveErrors = 0;
        if (loopEnabled) {
          lockedLoopIndex = idx;
          lockedLoopVideoId = videoId;
        }
        resetProgressUI();
        setStatus(UI_STRINGS.player.tuningIn);
        player.playVideoAt(idx);
      });

      playlistTracksEl.appendChild(btn);
    });

    playlistTracksEl.scrollTop = prevScrollTop;
    window.requestAnimationFrame(() => {
      centerActiveTrackInPlaylist({ instant: instantCenter });
    });

    hydratePlaylistMetadata(playlist);
  };

  const setStatus = (text) => {
    if (statusEl) statusEl.textContent = text;
  };

  const setRetuningUI = (retuning) => {
    if (consoleEl) consoleEl.classList.toggle('is-retuning', retuning);
  };

  const updatePlayButtonUI = () => {
    if (consoleEl) consoleEl.classList.toggle('is-playing', isPlaying);
    if (playIcon) playIcon.textContent = isPlaying ? '⏸' : '▶';
    if (playLabel) {
      playLabel.textContent = isPlaying ? UI_STRINGS.player.pause : UI_STRINGS.player.play;
    }
    if (playPauseBtn) {
      playPauseBtn.setAttribute('aria-label', isPlaying ? 'Pause radio' : 'Play radio');
    }
    if ('mediaSession' in navigator) {
      navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
    }
  };

  const updateVolumeUI = () => {
    const mutedState = isMuted || volume === 0;
    if (muteIcon) muteIcon.textContent = mutedState ? '🔇' : '🔊';
    if (muteBtn) {
      muteBtn.setAttribute('aria-pressed', String(mutedState));
      muteBtn.setAttribute('aria-label', mutedState ? 'Unmute radio' : 'Mute radio');
    }
  };

  const updateMediaSession = (title, artist) => {
    if (!('mediaSession' in navigator)) return;
    try {
      const artwork = [
        { src: 'img/icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: 'img/icon-512.png', sizes: '512x512', type: 'image/png' }
      ];
      if (activeTheme?.heroArtwork?.src) {
        artwork.unshift({
          src: activeTheme.heroArtwork.src,
          sizes: '512x512',
          type: 'image/svg+xml'
        });
      }
      navigator.mediaSession.metadata = new window.MediaMetadata({
        title,
        artist,
        album: `${UI_STRINGS.brandName} — ${activeTheme.name}`,
        artwork
      });
    } catch {
      // Ignore MediaMetadata errors on unsupported browsers
    }
  };

  const updateNowPlaying = () => {
    let videoData = null;
    let index = -1;
    let playlist = null;
    try {
      if (player && typeof player.getVideoData === 'function') {
        videoData = player.getVideoData();
      }
      if (player && typeof player.getPlaylistIndex === 'function') {
        index = player.getPlaylistIndex();
      }
      if (player && typeof player.getPlaylist === 'function') {
        playlist = player.getPlaylist();
      }
    } catch {
      videoData = null;
    }

    const title = videoData?.title || `${activeTheme.name} Mix`;
    const artist = cleanArtistName(videoData?.author) || activeTheme.nowPlayingHint;

    if (videoData?.video_id && videoData?.title) {
      trackMetaCache.set(videoData.video_id, {
        title: videoData.title,
        author: cleanArtistName(videoData.author)
      });
      persistTrackMetaCache();
    }

    if (titleEl) titleEl.textContent = title;
    if (artistEl) artistEl.textContent = artist;
    if (counterEl) {
      if (Array.isArray(playlist) && playlist.length > 0 && index >= 0) {
        counterEl.textContent = `${String(index + 1).padStart(2, '0')} / ${String(playlist.length).padStart(2, '0')}`;
      } else {
        counterEl.textContent = `${activeTheme.emoji} LIVE`;
      }
    }
    if (dialNeedle && index >= 0) {
      dialNeedle.style.left = `${12 + ((index * 17) % 76)}%`;
    }

    updateMediaSession(title, artist);
    renderPlaylistQueue();
  };

  const stopProgressPolling = () => {
    if (progressTimer) {
      window.clearInterval(progressTimer);
      progressTimer = null;
    }
  };

  const syncProgress = () => {
    if (!player || typeof player.getDuration !== 'function' || isSeeking) return;
    const duration = player.getDuration();
    const current = player.getCurrentTime();
    if (duration > 0) {
      // Keep replaying the locked song even if the tab is in the background
      if (loopEnabled && duration > 1.5 && current >= duration - 1.2 && !isLoopSeeking) {
        isLoopSeeking = true;
        window.setTimeout(() => {
          isLoopSeeking = false;
        }, 1500);
        if (typeof player.seekTo === 'function') player.seekTo(0, true);
        if (typeof player.playVideo === 'function') player.playVideo();
      }

      if (!document.hidden) {
        if (progressRange) {
          progressRange.disabled = false;
          progressRange.value = String(Math.min(100, Math.round((current / duration) * 100)));
        }
        if (timeElapsedEl) timeElapsedEl.textContent = formatTime(current);
        if (timeTotalEl) timeTotalEl.textContent = formatTime(duration);
      }
    }
  };

  const startProgressPolling = () => {
    stopProgressPolling();
    syncProgress();
    progressTimer = window.setInterval(syncProgress, 250);
  };

  const resetProgressUI = () => {
    if (progressRange) {
      progressRange.value = '0';
      progressRange.disabled = true;
    }
    if (timeElapsedEl) timeElapsedEl.textContent = '00:00';
    if (timeTotalEl) timeTotalEl.textContent = '00:00';
  };

  const cancelFade = () => {
    if (fadeTimer) {
      window.clearInterval(fadeTimer);
      fadeTimer = null;
    }
  };

  const fadeVolumeTo = (targetVol, durationMs, genToken, onDone) => {
    cancelFade();
    if (!player || typeof player.getVolume !== 'function' || typeof player.setVolume !== 'function') {
      if (onDone) onDone();
      return;
    }

    const startVol = player.getVolume();
    const steps = 8;
    const stepMs = Math.max(20, Math.floor(durationMs / steps));
    let currentStep = 0;

    fadeTimer = window.setInterval(() => {
      if (genToken !== switchGeneration) {
        cancelFade();
        return;
      }
      currentStep += 1;
      const ratio = currentStep / steps;
      const nextVol = Math.round(startVol + (targetVol - startVol) * ratio);
      player.setVolume(Math.min(100, Math.max(0, nextVol)));

      if (currentStep >= steps) {
        cancelFade();
        if (onDone) onDone();
      }
    }, stepMs);
  };

  const loadYouTubeAPI = () => {
    if (apiLoaded) return;
    apiLoaded = true;
    const tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    tag.async = true;
    document.head.appendChild(tag);
  };

  const enforceSingleSongLoop = () => {
    if (!loopEnabled || !lockedLoopVideoId || !player) return false;
    let currentVid = '';
    try {
      currentVid =
        typeof player.getVideoData === 'function' ? player.getVideoData()?.video_id || '' : '';
    } catch {
      currentVid = '';
    }
    if (!currentVid || currentVid === lockedLoopVideoId) return false;

    const list = typeof player.getPlaylist === 'function' ? player.getPlaylist() : null;
    const matchedIdx = Array.isArray(list) ? list.indexOf(lockedLoopVideoId) : -1;
    const targetIdx = matchedIdx >= 0 ? matchedIdx : lockedLoopIndex;

    if (targetIdx !== null && targetIdx >= 0 && typeof player.playVideoAt === 'function') {
      player.playVideoAt(targetIdx);
      return true;
    }
    if (typeof player.loadVideoById === 'function') {
      player.loadVideoById(lockedLoopVideoId);
      return true;
    }
    return false;
  };

  const createPlayer = () => {
    if (player || !window.YT || !window.YT.Player || !isThemeAvailable(activeTheme)) return;

    setStatus(UI_STRINGS.player.tuningIn);
    loadedPlaylistId = activeTheme.youtubePlaylistId;

    player = new window.YT.Player('yt-player', {
      height: '200',
      width: '200',
      playerVars: {
        autoplay: 1,
        controls: 0,
        disablekb: 1,
        fs: 0,
        modestbranding: 1,
        playsinline: 1,
        rel: 0,
        listType: 'playlist',
        list: loadedPlaylistId,
        index: Number.isInteger(activeTheme.startIndex) ? activeTheme.startIndex : 0
      },
      events: {
        onReady: (event) => {
          event.target.setVolume(volume);
          if (isMuted) event.target.mute();
          if (activeTheme.youtubePlaylistId !== loadedPlaylistId && isThemeAvailable(activeTheme)) {
            loadedPlaylistId = activeTheme.youtubePlaylistId;
            event.target.loadPlaylist({
              list: loadedPlaylistId,
              listType: 'playlist',
              index: Number.isInteger(activeTheme.startIndex) ? activeTheme.startIndex : 0
            });
          }
          if (typeof event.target.setLoop === 'function') {
            event.target.setLoop(!loopEnabled);
          }
          if (typeof event.target.setShuffle === 'function') {
            event.target.setShuffle(shuffleEnabled);
          }
          if (pendingLuckyJump) {
            pendingLuckyJump = false;
            pendingPlay = false;
            window.setTimeout(() => {
              triggerLuckyPlay();
            }, 250);
          } else if (pendingPlay) {
            pendingPlay = false;
            event.target.playVideo();
          }
          renderPlaylistQueue();
          window.setTimeout(renderPlaylistQueue, 650);
        },
        onStateChange: (event) => {
          const YTState = window.YT.PlayerState;
          switch (event.data) {
            case YTState.BUFFERING:
              if (enforceSingleSongLoop()) return;
              setStatus(UI_STRINGS.player.tuningIn);
              renderPlaylistQueue();
              break;
            case YTState.CUED:
              enforceSingleSongLoop();
              break;
            case YTState.PLAYING: {
              if (enforceSingleSongLoop()) return;
              consecutiveErrors = 0;
              isPlaying = true;
              setRetuningUI(false);
              setStatus(UI_STRINGS.player.onAir);
              if (loopEnabled && !lockedLoopVideoId) {
                const playingIdx =
                  typeof event.target.getPlaylistIndex === 'function'
                    ? event.target.getPlaylistIndex()
                    : -1;
                const playingVid =
                  typeof event.target.getVideoData === 'function'
                    ? event.target.getVideoData()?.video_id || null
                    : null;
                if (playingIdx >= 0) lockedLoopIndex = playingIdx;
                if (playingVid) lockedLoopVideoId = playingVid;
              }
              updateNowPlaying();
              updatePlayButtonUI();
              startProgressPolling();
              break;
            }
            case YTState.PAUSED:
              isPlaying = false;
              setStatus(UI_STRINGS.player.paused);
              updatePlayButtonUI();
              stopProgressPolling();
              break;
            case YTState.ENDED:
              isPlaying = false;
              stopProgressPolling();
              if (loopEnabled && player) {
                if (!enforceSingleSongLoop()) {
                  if (typeof player.seekTo === 'function') player.seekTo(0, true);
                  if (typeof player.playVideo === 'function') player.playVideo();
                }
              }
              break;
            default:
              break;
          }
        },
        onError: () => {
          consecutiveErrors += 1;
          isPlaying = false;
          stopProgressPolling();
          setRetuningUI(false);

          if (consecutiveErrors >= 8) {
            setStatus(UI_STRINGS.player.playlistUnavailable);
            updatePlayButtonUI();
            if (onToast) onToast(UI_STRINGS.player.playlistUnavailable);
            return;
          }

          if (onToast) onToast(UI_STRINGS.player.skippingToast);
          setStatus(UI_STRINGS.player.tuningIn);
          window.setTimeout(() => {
            if (player && typeof player.nextVideo === 'function') {
              player.nextVideo();
            }
          }, 350);
        }
      }
    });
  };

  window.onYouTubeIframeAPIReady = () => {
    apiReady = true;
    if (pendingPlay) {
      createPlayer();
    }
  };

  const tuneInOrToggle = () => {
    if (!hasUserTunedIn) {
      hasUserTunedIn = true;
      if (tuneInWrap) tuneInWrap.hidden = true;
      setStatus(UI_STRINGS.player.tuningIn);
      pendingPlay = true;
      if (apiReady) createPlayer();
      else loadYouTubeAPI();
      return;
    }

    if (!player) {
      pendingPlay = true;
      if (apiReady) createPlayer();
      else loadYouTubeAPI();
      return;
    }

    if (isPlaying) {
      player.pauseVideo();
    } else {
      setStatus(UI_STRINGS.player.tuningIn);
      player.playVideo();
    }
  };

  const playRandomFromPlaylist = () => {
    if (!player || typeof player.getPlaylist !== 'function' || typeof player.playVideoAt !== 'function') {
      return false;
    }
    const list = player.getPlaylist();
    if (!Array.isArray(list) || list.length <= 1) return false;

    const currentIdx = typeof player.getPlaylistIndex === 'function' ? player.getPlaylistIndex() : -1;
    let randIdx = Math.floor(Math.random() * list.length);
    if (randIdx === currentIdx) {
      randIdx = (randIdx + 1 + Math.floor(Math.random() * (list.length - 1))) % list.length;
    }
    player.playVideoAt(randIdx);
    return true;
  };

  const nextTrack = () => {
    if (loopEnabled) return;
    if (!hasUserTunedIn) {
      tuneInOrToggle();
      return;
    }
    if (!player || typeof player.nextVideo !== 'function') return;
    consecutiveErrors = 0;
    resetProgressUI();
    setStatus(UI_STRINGS.player.tuningIn);
    if (shuffleEnabled && playRandomFromPlaylist()) return;
    player.nextVideo();
  };

  const prevTrack = () => {
    if (loopEnabled) return;
    if (!hasUserTunedIn) {
      tuneInOrToggle();
      return;
    }
    if (!player || typeof player.previousVideo !== 'function') return;
    consecutiveErrors = 0;
    resetProgressUI();
    setStatus(UI_STRINGS.player.tuningIn);
    if (shuffleEnabled && playRandomFromPlaylist()) return;
    player.previousVideo();
  };

  const triggerLuckyPlay = async () => {
    if (!hasUserTunedIn) {
      pendingLuckyJump = true;
      tuneInOrToggle();
      return;
    }
    if (!player || typeof player.getPlaylist !== 'function') {
      pendingLuckyJump = true;
      return;
    }
    const list = player.getPlaylist();
    if (!Array.isArray(list) || list.length === 0 || typeof player.playVideoAt !== 'function') {
      nextTrack();
      return;
    }
    if (isLuckyBusy) return;
    isLuckyBusy = true;
    if (luckyBtn) luckyBtn.disabled = true;

    const playlistKey = loadedPlaylistId || activeTheme.youtubePlaylistId;
    const needsFetch = list.some((id) => !viewCountCache.has(id));
    if (needsFetch && onToast) {
      onToast(UI_STRINGS.player.luckyCheckingViews);
    }

    try {
      await hydratePlaylistViewCounts(list);

      const ranked = list
        .map((videoId, idx) => ({
          videoId,
          idx,
          views: viewCountCache.get(videoId) ?? -1
        }))
        .sort((a, b) => b.views - a.views);

      const hasAnyViewData = ranked.some((item) => item.views > 0);
      if (!hasAnyViewData) {
        if (!playRandomFromPlaylist()) nextTrack();
        if (onToast) {
          const idx = typeof player.getPlaylistIndex === 'function' ? player.getPlaylistIndex() : 0;
          onToast(UI_STRINGS.player.luckyToast.replace('{num}', String(idx + 1)));
        }
        return;
      }

      const step = luckyCursorByPlaylist.get(playlistKey) || 0;
      const rankIndex = step % ranked.length;
      const chosen = ranked[rankIndex];
      luckyCursorByPlaylist.set(playlistKey, rankIndex + 1);

      consecutiveErrors = 0;
      if (loopEnabled) {
        lockedLoopIndex = chosen.idx;
        lockedLoopVideoId = chosen.videoId;
      }
      resetProgressUI();
      setStatus(UI_STRINGS.player.tuningIn);
      player.playVideoAt(chosen.idx);

      if (onToast) {
        const msg = UI_STRINGS.player.luckyMostViewedToast
          .replace('{rank}', String(rankIndex + 1))
          .replace('{views}', formatCompactViews(Math.max(0, chosen.views)));
        onToast(msg);
      }
    } finally {
      isLuckyBusy = false;
      if (luckyBtn) luckyBtn.disabled = false;
    }
  };

  /**
   * Switch active theme playlist safely:
   * debounces rapid clicks, fades out, stops previous stream, loads new playlist,
   * restores shuffle/loop, and fades back to user's volume.
   */
  const switchTheme = (newTheme) => {
    activeTheme = newTheme;
    updateMediaSession(
      titleEl?.textContent || `${newTheme.name} Mix`,
      newTheme.nowPlayingHint
    );

    if (!isThemeAvailable(newTheme)) return;

    // Before first user gesture, just update display preview without autoplaying
    if (!hasUserTunedIn) {
      if (titleEl) titleEl.textContent = `${newTheme.name} Deck Ready`;
      if (artistEl) artistEl.textContent = newTheme.nowPlayingHint;
      if (counterEl) counterEl.textContent = `${newTheme.emoji} READY`;
      return;
    }

    if (switchDebounceTimer) {
      window.clearTimeout(switchDebounceTimer);
    }
    switchGeneration += 1;
    const token = switchGeneration;

    setStatus(UI_STRINGS.player.retuning);
    setRetuningUI(true);
    resetProgressUI();

    switchDebounceTimer = window.setTimeout(() => {
      if (token !== switchGeneration) return;

      if (!player) {
        pendingPlay = true;
        if (apiReady) createPlayer();
        else loadYouTubeAPI();
        return;
      }

      if (typeof player.loadPlaylist !== 'function') {
        pendingPlay = true;
        return;
      }

      fadeVolumeTo(0, 260, token, () => {
        if (token !== switchGeneration) return;

        if (typeof player.stopVideo === 'function') {
          player.stopVideo();
        }
        consecutiveErrors = 0;
        loadedPlaylistId = newTheme.youtubePlaylistId;
        lockedLoopIndex = null;
        lockedLoopVideoId = null;
        luckyCursorByPlaylist.set(loadedPlaylistId, 0);
        player.loadPlaylist({
          list: loadedPlaylistId,
          listType: 'playlist',
          index: Number.isInteger(newTheme.startIndex) ? newTheme.startIndex : 0
        });

        if (typeof player.setLoop === 'function') player.setLoop(!loopEnabled);
        if (typeof player.setShuffle === 'function') {
          player.setShuffle(shuffleEnabled);
        }

        const targetVol = isMuted ? 0 : volume;
        fadeVolumeTo(targetVol, 340, token, () => {
          setRetuningUI(false);
        });
      });
    }, 220);
  };

  // Wire DOM Controls
  if (tuneInBtn) tuneInBtn.addEventListener('click', tuneInOrToggle);
  if (playPauseBtn) playPauseBtn.addEventListener('click', tuneInOrToggle);
  if (nextBtn) nextBtn.addEventListener('click', nextTrack);
  if (prevBtn) prevBtn.addEventListener('click', prevTrack);

  if (playlistToggleBtn && playlistPanel) {
    playlistToggleBtn.addEventListener('click', () => {
      const willOpen = playlistPanel.hidden;
      playlistPanel.hidden = !willOpen;
      playlistToggleBtn.setAttribute('aria-expanded', String(willOpen));
      if (playlistToggleLabel) {
        playlistToggleLabel.textContent = willOpen
          ? UI_STRINGS.player.playlistClose
          : 'Expand Playlist';
      }
      if (willOpen) renderPlaylistQueue({ instantCenter: true });
    });
  }

  if (loopBtn) {
    loopBtn.addEventListener('click', () => {
      loopEnabled = !loopEnabled;
      setStored(PLAYER_STORAGE.loop, loopEnabled);
      if (loopEnabled) {
        const currentIdx =
          player && typeof player.getPlaylistIndex === 'function' ? player.getPlaylistIndex() : -1;
        const currentVid =
          player && typeof player.getVideoData === 'function'
            ? player.getVideoData()?.video_id || null
            : null;
        lockedLoopIndex = currentIdx >= 0 ? currentIdx : null;
        lockedLoopVideoId = currentVid;
      } else {
        lockedLoopIndex = null;
        lockedLoopVideoId = null;
      }
      if (player && typeof player.setLoop === 'function') {
        player.setLoop(!loopEnabled);
      }
      updatePlaylistModeUI();
      if (onToast) {
        onToast(loopEnabled ? UI_STRINGS.player.loopOn : UI_STRINGS.player.loopOff);
      }
    });
  }

  if (shuffleBtn) {
    shuffleBtn.addEventListener('click', () => {
      shuffleEnabled = !shuffleEnabled;
      setStored(PLAYER_STORAGE.shuffle, shuffleEnabled);
      if (player && typeof player.setShuffle === 'function') {
        player.setShuffle(shuffleEnabled);
        window.setTimeout(renderPlaylistQueue, 250);
      }
      updatePlaylistModeUI();
      if (onToast) {
        onToast(shuffleEnabled ? UI_STRINGS.player.shuffleOn : UI_STRINGS.player.shuffleOff);
      }
    });
  }

  if (luckyBtn) {
    luckyBtn.addEventListener('click', triggerLuckyPlay);
  }

  if (volumeSlider) {
    volumeSlider.addEventListener('input', (event) => {
      volume = Number(event.target.value);
      setStored(PLAYER_STORAGE.volume, volume);
      if (volume > 0 && isMuted) {
        isMuted = false;
        if (player && typeof player.unMute === 'function') player.unMute();
      }
      if (player && typeof player.setVolume === 'function') {
        player.setVolume(volume);
      }
      updateVolumeUI();
    });
  }

  if (muteBtn) {
    muteBtn.addEventListener('click', () => {
      isMuted = !isMuted;
      if (player) {
        if (isMuted && typeof player.mute === 'function') player.mute();
        if (!isMuted && typeof player.unMute === 'function') player.unMute();
      }
      updateVolumeUI();
    });
  }

  if (progressRange) {
    const endSeek = () => {
      isSeeking = false;
    };
    progressRange.addEventListener('pointerdown', () => {
      isSeeking = true;
    });
    progressRange.addEventListener('pointerup', endSeek);
    progressRange.addEventListener('pointercancel', endSeek);
    progressRange.addEventListener('blur', endSeek);
    progressRange.addEventListener('input', (event) => {
      if (!player || typeof player.getDuration !== 'function') return;
      const duration = player.getDuration();
      if (timeElapsedEl) {
        timeElapsedEl.textContent = formatTime((Number(event.target.value) / 100) * duration);
      }
    });
    progressRange.addEventListener('change', (event) => {
      isSeeking = false;
      if (!player || typeof player.getDuration !== 'function') return;
      const duration = player.getDuration();
      player.seekTo((Number(event.target.value) / 100) * duration, true);
    });
  }

  // Media Session Lock-Screen Handlers
  if ('mediaSession' in navigator) {
    try {
      navigator.mediaSession.setActionHandler('play', () => {
        if (!hasUserTunedIn) tuneInOrToggle();
        else if (player) player.playVideo();
      });
      navigator.mediaSession.setActionHandler('pause', () => {
        if (player) player.pauseVideo();
      });
      navigator.mediaSession.setActionHandler('nexttrack', nextTrack);
      navigator.mediaSession.setActionHandler('previoustrack', prevTrack);
    } catch {
      // Ignore unsupported Media Session handlers
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && isPlaying) {
      syncProgress();
    }
  });

  // Preload YouTube API silently after initial page load
  window.addEventListener('load', () => {
    window.setTimeout(loadYouTubeAPI, 1200);
  });

  updateVolumeUI();
  updatePlayButtonUI();
  updatePlaylistModeUI();
  renderPlaylistQueue();

  return {
    switchTheme
  };
}
