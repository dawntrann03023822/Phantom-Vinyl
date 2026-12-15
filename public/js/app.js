import {
  themeState,
  libraryState,
  playerState,
  authState,
  subscribe,
  setDeckModel,
  setDiscStyle,
  toggleNeedleSfx,
  toggleTracklistPinned,
  setPinnedTab,
  togglePlayPause,
  nextTrack,
  prevTrack,
  openShelfView,
  returnToPlayerView,
  toggleSaveAlbum,
  getActiveTrack,
  getFilteredShelfAlbums,
  setShelfCenterIdx,
  hydrateSeedAlbums,
  setAuthSession,
  logoutAuthSession,
  SEED_VERSION,
} from './store.js';
import { initYouTubeAudio, syncAudioWithState, syncAudioSettings, seekAudio } from './ytAudio.js';
import { renderTurntable2D, updateTurntableProgress } from './turntable2d.js';
import { renderRadialShelf } from './radialShelf.js';
import { renderCurvedTracklist } from './curvedTracklist.js';
import { renderLyricsInto } from './lyricsPanel.js';
import { initSearchBar } from './searchBar.js';
import { renderKasumiMascot, setMascotSearching, setMascotMessage, triggerMascotReaction } from './kasumiMascot.js';
import { openCustomVinylModal, openSaveYouTubeModal } from './modals.js';

function formatTime(sec) {
  if (!sec || !Number.isFinite(sec)) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

const el = {
  shelfView: document.getElementById('shelfViewSection'),
  playerView: document.getElementById('playerViewSection'),
  radialShelfRoot: document.getElementById('radialShelfRoot'),
  curvedTracklistRoot: document.getElementById('curvedTracklistRoot'),
  hoverLyricsRoot: document.getElementById('hoverLyricsRoot'),
  pinnedLyricsRoot: document.getElementById('pinnedLyricsRoot'),
  lyricsHoverZone: document.getElementById('lyricsHoverZone'),
  btnPeekLyrics: document.getElementById('btnPeekLyrics'),
  tabSideTracklist: document.getElementById('tabSideTracklist'),
  tabSideLyrics: document.getElementById('tabSideLyrics'),
  turntableMount: document.getElementById('turntable2dMount'),
  searchRoot: document.getElementById('searchRoot'),
  mascotRoot: document.getElementById('mascotRoot'),
  modalsRoot: document.getElementById('modalsRoot'),
  bgBanner: document.getElementById('bgPlayingBanner'),
  bgText: document.getElementById('bgPlayingText'),
  btnBgTogglePlay: document.getElementById('btnBgTogglePlay'),
  selectDeckModel: document.getElementById('selectDeckModel'),
  selectDeckModelMobile: document.getElementById('selectDeckModelMobile'),
  btnNeedleSfx: document.getElementById('btnNeedleSfx'),
  btnNeedleSfxMobile: document.getElementById('btnNeedleSfxMobile'),
  mobileSettingsDrawer: document.getElementById('mobileSettingsDrawer'),
  btnMobileSearchToggle: document.getElementById('btnMobileSearchToggle'),
  btnMobileMenuToggle: document.getElementById('btnMobileMenuToggle'),
  btnAccountLogin: document.getElementById('btnAccountLogin'),
  btnAccountLoginMobile: document.getElementById('btnAccountLoginMobile'),
  btnDiscClassic: document.getElementById('btnDiscClassic'),
  btnDiscPicture: document.getElementById('btnDiscPicture'),
  btnToggleTracklistMode: document.getElementById('btnToggleTracklistMode'),
  playerStageGrid: document.getElementById('playerStageGrid'),
  tracklistHoverZone: document.getElementById('tracklistHoverZone'),
  btnPeekTracklist: document.getElementById('btnPeekTracklist'),
  deckSpecsLabel: document.getElementById('deckSpecsLabel'),
  nowPlayingTitle: document.getElementById('nowPlayingTitle'),
  nowPlayingSub: document.getElementById('nowPlayingSub'),
  btnPlayPause: document.getElementById('btnPlayPause'),
  btnToggleSaveAlbum: document.getElementById('btnToggleSaveAlbum'),
  collapsedThumb: document.getElementById('collapsedThumb'),
  collapsedAlbumCount: document.getElementById('collapsedAlbumCount'),
  seekSlider: document.getElementById('seekSlider'),
  timeCurrent: document.getElementById('timeCurrent'),
  timeTotal: document.getElementById('timeTotal'),
};

function renderThemeChrome() {
  document.body.classList.add('theme-p5');
  document.body.classList.remove('theme-p3r');

  el.selectDeckModel.value = themeState.deckModel;
  if (el.selectDeckModelMobile) el.selectDeckModelMobile.value = themeState.deckModel;
  const sfxLabel = themeState.needleSfxEnabled ? '🔊 Kim đĩa: BẬT' : '🔇 Kim đĩa: TẮT';
  el.btnNeedleSfx.textContent = sfxLabel;
  if (el.btnNeedleSfxMobile) el.btnNeedleSfxMobile.textContent = sfxLabel;

  const deckNames = {
    phantom: 'PHANTOM DIRECT-DRIVE · 33⅓ RPM',
    sees: 'SEES CYAN EDITION · 33⅓ RPM',
    velvet: 'VELVET GOLD EDITION · 33⅓ RPM',
  };
  el.deckSpecsLabel.textContent = deckNames[themeState.deckModel] || deckNames.phantom;

  const isPic = themeState.discStyle === 'picture';
  el.btnDiscClassic.className = !isPic
    ? 'px-2.5 py-1 text-xs font-black bg-[var(--accent)] text-white p5-cut-btn transition'
    : 'px-2.5 py-1 text-xs font-black text-zinc-400 hover:text-white transition';
  el.btnDiscPicture.className = isPic
    ? 'px-2.5 py-1 text-xs font-black bg-[var(--accent)] text-white p5-cut-btn transition'
    : 'px-2.5 py-1 text-xs font-black text-zinc-400 hover:text-white transition';

  // Theater/Focus Mode vs Split/Pinned Tracklist Mode
  const pinned = Boolean(themeState.tracklistPinned);
  el.playerStageGrid.classList.toggle('mode-split', pinned);
  el.playerStageGrid.classList.toggle('mode-focus', !pinned);
  el.btnToggleTracklistMode.textContent = pinned ? '⛶ PHÓNG TO MÁY ĐĨA' : '◫ GHIM LIST NHẠC';

  // Pinned / Mobile Side Tab (Tracklist vs Lyrics)
  const useLyricsTab = (pinned || window.innerWidth < 768) && themeState.pinnedTab === 'lyrics';
  el.curvedTracklistRoot?.classList.toggle('hidden', useLyricsTab);
  el.pinnedLyricsRoot?.classList.toggle('hidden', !useLyricsTab);
  if (el.tabSideTracklist) {
    el.tabSideTracklist.className = !useLyricsTab
      ? 'py-1.5 text-xs font-black uppercase p5-cut-btn transition bg-[var(--accent)] text-white'
      : 'py-1.5 text-xs font-black uppercase p5-cut-btn transition bg-black/70 text-zinc-300 hover:text-white';
  }
  if (el.tabSideLyrics) {
    el.tabSideLyrics.className = useLyricsTab
      ? 'py-1.5 text-xs font-black uppercase p5-cut-btn transition bg-[var(--accent)] text-white'
      : 'py-1.5 text-xs font-black uppercase p5-cut-btn transition bg-black/70 text-zinc-300 hover:text-white';
  }

  renderAccountButton();
}

function renderAccountButton() {
  const user = authState.user;
  const html = user
    ? `${user.picture ? `<img src="${user.picture}" alt="" class="w-5 h-5 rounded-full shrink-0" />` : '<span>👤</span>'}<span class="truncate">${user.email || user.name}</span>`
    : '<span class="truncate">🔐 Đăng nhập Gmail</span>';

  if (el.btnAccountLogin) {
    el.btnAccountLogin.innerHTML = html;
    el.btnAccountLogin.title = user
      ? `Đang đăng nhập: ${user.email} (Kệ đĩa riêng) — Bấm để mở Sync hoặc Đăng xuất`
      : 'Đăng nhập Gmail để tách riêng Kệ Đĩa & đồng bộ YouTube Music';
  }
  if (el.btnAccountLoginMobile) {
    el.btnAccountLoginMobile.textContent = user ? `👤 ${user.email || user.name}` : '🔐 Đăng nhập Gmail';
  }
}

function renderViews() {
  const isShelf = playerState.viewMode === 'shelf' || playerState.viewMode === 'transitioning';
  el.shelfView.classList.toggle('hidden', !isShelf);
  el.playerView.classList.toggle('hidden', isShelf);

  // Background playing banner when user browses shelf while music plays
  const activeTrack = getActiveTrack();
  if (isShelf && playerState.activeAlbum && activeTrack) {
    el.bgBanner.classList.remove('hidden');
    el.bgText.textContent = `${activeTrack.title} — ${playerState.activeAlbum.title}`;
    el.btnBgTogglePlay.textContent = playerState.isPlaying ? '❚❚ TẠM DỪNG' : '▶ TIẾP TỤC PHÁT';
  } else {
    el.bgBanner.classList.add('hidden');
  }

  if (isShelf) {
    renderRadialShelf(el.radialShelfRoot);
  } else {
    renderTurntable2D(el.turntableMount);
    renderCurvedTracklist(el.curvedTracklistRoot);
    renderLyricsInto([el.hoverLyricsRoot, el.pinnedLyricsRoot]);
    renderPlayerChrome();
  }
}

function renderPlayerChrome() {
  const album = playerState.activeAlbum;
  const track = getActiveTrack();
  if (!album || !track) return;

  el.nowPlayingTitle.textContent = track.title;
  el.nowPlayingSub.textContent = `${track.artist || album.artist} · ${album.title}`;
  el.btnPlayPause.textContent = playerState.isPlaying ? '❚❚ PAUSE' : '▶ PLAY';
  el.collapsedAlbumCount.textContent = String(libraryState.albums.length);

  const isSaved = libraryState.savedIds.includes(album.id);
  el.btnToggleSaveAlbum.textContent = isSaved ? '♥ Đã lưu Kệ' : '♡ Lưu Kệ';
  el.btnToggleSaveAlbum.classList.toggle('text-[var(--accent)]', isSaved);

  const coverSrc = album.coverUrl ? `/api/img-proxy?url=${encodeURIComponent(album.coverUrl)}` : '';
  el.collapsedThumb.innerHTML = coverSrc
    ? `<img src="${coverSrc}" alt="" class="w-full h-full object-cover" onerror="this.remove()" />`
    : 'LP';
}

function renderTimeBar() {
  const cur = playerState.currentTime || 0;
  const dur = playerState.duration || 0;
  el.timeCurrent.textContent = formatTime(cur);
  el.timeTotal.textContent = formatTime(dur);
  if (dur > 0) {
    el.seekSlider.max = String(Math.floor(dur));
    el.seekSlider.value = String(Math.floor(cur));
  }
}

// --- Bind Static Controls ---
el.selectDeckModel.onchange = (e) => setDeckModel(e.target.value);
if (el.selectDeckModelMobile) el.selectDeckModelMobile.onchange = (e) => setDeckModel(e.target.value);
el.btnNeedleSfx.onclick = () => toggleNeedleSfx();
if (el.btnNeedleSfxMobile) el.btnNeedleSfxMobile.onclick = () => toggleNeedleSfx();
el.btnDiscClassic.onclick = () => setDiscStyle('classic');
el.btnDiscPicture.onclick = () => setDiscStyle('picture');
el.btnToggleTracklistMode.onclick = () => {
  el.tracklistHoverZone.classList.remove('is-open');
  toggleTracklistPinned();
};
el.btnPeekTracklist.onclick = () => {
  el.tracklistHoverZone.classList.toggle('is-open');
};
el.btnPeekLyrics?.addEventListener('click', () => {
  el.lyricsHoverZone?.classList.toggle('is-open');
});
el.tabSideTracklist?.addEventListener('click', () => setPinnedTab('tracklist'));
el.tabSideLyrics?.addEventListener('click', () => setPinnedTab('lyrics'));

// Mobile Header & Bottom Dock Bindings
function toggleMobileSearch() {
  el.mobileSettingsDrawer?.classList.add('hidden');
  const open = el.searchRoot.classList.toggle('mobile-search-open');
  if (open) {
    setTimeout(() => document.getElementById('ytSearchInput')?.focus(), 50);
  }
}

el.btnMobileSearchToggle?.addEventListener('click', toggleMobileSearch);
el.btnMobileMenuToggle?.addEventListener('click', () => {
  el.searchRoot.classList.remove('mobile-search-open');
  el.mobileSettingsDrawer?.classList.toggle('hidden');
});

document.getElementById('navMobileShelf')?.addEventListener('click', () => {
  el.searchRoot.classList.remove('mobile-search-open');
  el.tracklistHoverZone.classList.remove('is-open');
  openShelfView();
});
document.getElementById('navMobileSearch')?.addEventListener('click', toggleMobileSearch);
document.getElementById('navMobileCustom')?.addEventListener('click', () => {
  el.searchRoot.classList.remove('mobile-search-open');
  openCustomVinylModal(el.modalsRoot, (msg) => {
    setMascotMessage(msg);
    renderKasumiMascot(el.mascotRoot);
  });
});
document.getElementById('navMobileSave')?.addEventListener('click', () => {
  el.searchRoot.classList.remove('mobile-search-open');
  openSaveYouTubeModal(el.modalsRoot, (msg) => {
    setMascotMessage(msg);
    renderKasumiMascot(el.mascotRoot);
  });
});

// Auto-close mobile tracklist bottom sheet after tapping a track
el.curvedTracklistRoot?.addEventListener('click', (e) => {
  if (window.innerWidth < 768 && e.target.closest('[data-track-idx]')) {
    el.tracklistHoverZone.classList.remove('is-open');
  }
});

document.getElementById('btnLogoHome').onclick = () => openShelfView();
document.getElementById('btnReopenShelf').onclick = () => openShelfView();
document.getElementById('btnReturnToDeck').onclick = () => returnToPlayerView();
el.btnBgTogglePlay.onclick = () => togglePlayPause();

let rapidSkipCount = 0;
let rapidSkipTimer = null;
function trackRapidSkip() {
  rapidSkipCount += 1;
  if (rapidSkipTimer) clearTimeout(rapidSkipTimer);
  rapidSkipTimer = setTimeout(() => {
    rapidSkipCount = 0;
  }, 1500);
  if (rapidSkipCount >= 3) {
    triggerMascotReaction('dizzy', 1500);
    rapidSkipCount = 0;
  }
}

el.btnPlayPause.onclick = () => togglePlayPause();
document.getElementById('btnNextTrack').onclick = () => {
  trackRapidSkip();
  nextTrack();
};
document.getElementById('btnPrevTrack').onclick = () => {
  trackRapidSkip();
  prevTrack();
};
el.btnToggleSaveAlbum.onclick = () => {
  if (playerState.activeAlbum) toggleSaveAlbum(playerState.activeAlbum.id);
};

el.seekSlider.addEventListener('input', (e) => {
  const sec = Number(e.target.value);
  seekAudio(sec);
});

document.getElementById('btnOpenCustomVinyl').onclick = () => {
  openCustomVinylModal(el.modalsRoot, (msg) => {
    setMascotMessage(msg);
    renderKasumiMascot(el.mascotRoot);
  });
};

async function handleAccountLoginClick() {
  el.mobileSettingsDrawer?.classList.add('hidden');
  if (authState.user) {
    openSaveYouTubeModal(el.modalsRoot, (msg) => {
      setMascotMessage(msg);
      renderKasumiMascot(el.mascotRoot);
    });
    return;
  }
  try {
    const res = await fetch('/api/yt-sync/status');
    const status = await res.json();
    if (status.oauthConfigured && status.authUrl) {
      window.open(status.authUrl, 'yt_oauth', 'width=520,height=640');
      return;
    }
  } catch {
    // fallback to modal
  }
  openSaveYouTubeModal(el.modalsRoot, (msg) => {
    setMascotMessage(msg);
    renderKasumiMascot(el.mascotRoot);
  });
}

el.btnAccountLogin?.addEventListener('click', handleAccountLoginClick);
el.btnAccountLoginMobile?.addEventListener('click', handleAccountLoginClick);

window.addEventListener('message', (ev) => {
  if (ev.data?.type === 'YT_OAUTH_TOKEN' && ev.data.accessToken) {
    setAuthSession({
      accessToken: ev.data.accessToken,
      user: ev.data.user || authState.user,
    });
    if (libraryState.seedVersion !== SEED_VERSION) {
      fetch('/api/seed')
        .then((r) => r.json())
        .then((data) => hydrateSeedAlbums(data.albums))
        .catch(() => {});
    }
    setMascotMessage(`"Chào mừng <b>${ev.data.user?.name || ev.data.user?.email || 'Senpai'}</b>! Kệ đĩa riêng của bạn đã sẵn sàng ★"`);
    renderKasumiMascot(el.mascotRoot);
  }
});

// Verify existing token on boot to populate Gmail avatar/email if needed
if (authState.accessToken && !authState.user) {
  fetch('/api/yt-sync/me', {
    headers: { Authorization: `Bearer ${authState.accessToken}` },
  })
    .then((r) => r.json())
    .then((data) => {
      if (data.ok && data.user) {
        setAuthSession({ accessToken: authState.accessToken, user: data.user });
      }
    })
    .catch(() => {});
}

document.getElementById('btnOpenSaveModal').onclick = () => {
  openSaveYouTubeModal(el.modalsRoot, (msg) => {
    setMascotMessage(msg);
    renderKasumiMascot(el.mascotRoot);
  });
};

// Keyboard navigation on Shelf view
document.addEventListener('keydown', (e) => {
  if (playerState.viewMode !== 'shelf') return;
  if (document.activeElement?.tagName === 'INPUT') return;
  const list = getFilteredShelfAlbums();
  if (list.length === 0) return;
  if (e.key === 'ArrowLeft') setShelfCenterIdx(libraryState.shelfCenterIdx - 1);
  if (e.key === 'ArrowRight') setShelfCenterIdx(libraryState.shelfCenterIdx + 1);
});

// --- Subscribe to Store ---
subscribe((scope) => {
  if (scope === 'time') {
    renderTimeBar();
    if (playerState.viewMode === 'player') {
      updateTurntableProgress();
      renderLyricsInto([el.hoverLyricsRoot, el.pinnedLyricsRoot]);
    }
    return;
  }
  if (scope === 'audio') {
    syncAudioSettings();
    return;
  }
  if (scope === 'favorite') {
    triggerMascotReaction('loved', 2800);
    return;
  }
  // During the 500ms initial roll-out transition, skip heavy DOM rebuilds & YouTube iframe load so GPU animation stays 60fps!
  if (playerState.viewMode === 'transitioning') {
    return;
  }
  renderThemeChrome();
  renderViews();
  renderKasumiMascot(el.mascotRoot);
  syncAudioWithState();
});

// --- Boot Application ---
initSearchBar(el.searchRoot, {
  onNotify: (msg) => {
    setMascotMessage(msg);
    renderKasumiMascot(el.mascotRoot);
  },
  onSearchingChange: (flag) => {
    setMascotSearching(flag);
    renderKasumiMascot(el.mascotRoot);
  },
});

renderThemeChrome();
renderViews();
renderKasumiMascot(el.mascotRoot);
initYouTubeAudio();

// Swap placeholder starter albums for real YouTube Music albums (covers + playable tracks)
if (libraryState.seedVersion !== SEED_VERSION) {
  fetch('/api/seed')
    .then((r) => r.json())
    .then((data) => hydrateSeedAlbums(data.albums))
    .catch(() => {});
}

// Optional deep-link ?view=player for direct deck preview
if (new URLSearchParams(window.location.search).get('view') === 'player' && libraryState.albums[0]) {
  playerState.activeAlbum = libraryState.albums[0];
  playerState.currentTrackIndex = 0;
  playerState.isPlaying = true;
  playerState.viewMode = 'player';
  renderViews();
  renderKasumiMascot(el.mascotRoot);
}
