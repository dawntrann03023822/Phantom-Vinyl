import { SEED_ALBUMS } from './seedAlbums.js';

const THEME_STORAGE_KEY = 'phantom_vinyl_theme_v1';
const LIBRARY_STORAGE_PREFIX = 'phantom_vinyl_library_v1';
const AUTH_STORAGE_KEY = 'phantom_yt_auth_v1';
const YT_TOKEN_STORAGE = 'phantom_yt_oauth_token';

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // ignore storage quota errors
  }
}

// 1. Appearance & Layout Preferences (Strictly isolated from library & player)
const savedTheme = loadJson(THEME_STORAGE_KEY, {});
export const themeState = {
  theme: 'p5', // Locked to Persona 5 Royal
  deckModel: savedTheme.deckModel || 'phantom', // 'phantom' | 'sees' | 'velvet'
  discStyle: savedTheme.discStyle || 'classic', // 'classic' | 'picture'
  needleSfxEnabled: savedTheme.needleSfxEnabled ?? true,
  tracklistPinned: savedTheme.tracklistPinned ?? false, // false = Theater/Focus centered large vinyl + hover drawers
  pinnedTab: savedTheme.pinnedTab || 'tracklist', // 'tracklist' | 'lyrics' (used when pinned or on mobile)
};

// 2. Auth Session State (Per-Gmail User Isolation)
const savedAuth = loadJson(AUTH_STORAGE_KEY, null);
export const authState = {
  accessToken: savedAuth?.accessToken || (typeof localStorage !== 'undefined' ? localStorage.getItem(YT_TOKEN_STORAGE) || '' : ''),
  user: savedAuth?.user || null, // { email, name, picture } | null
};

function getLibraryStorageKey() {
  const email = authState.user?.email?.toLowerCase().trim();
  return email ? `${LIBRARY_STORAGE_PREFIX}:${email}` : LIBRARY_STORAGE_PREFIX;
}

// 3. User Vinyl Library State (Scoped per Gmail account; never lost when switching deck)
const savedLib = loadJson(getLibraryStorageKey(), null);
export const libraryState = {
  seedVersion: savedLib?.seedVersion || 0,
  albums: Array.isArray(savedLib?.albums) && savedLib.albums.length > 0 ? savedLib.albums : [...SEED_ALBUMS],
  savedIds: Array.isArray(savedLib?.savedIds) ? savedLib.savedIds : ['seed-p5r', 'seed-p3r'],
  shelfFilter: 'all', // 'all' | 'saved' | 'custom'
  shelfCenterIdx: 0,
  customDraftTracks: [], // Single tracks staged for Custom Vinyl Press
};

// 3. Runtime Playback & View State
export const playerState = {
  viewMode: 'shelf', // 'shelf' | 'transitioning' | 'player'
  activeAlbum: null,
  currentTrackIndex: 0,
  isPlaying: false,
  currentTime: 0,
  duration: 0,
  volume: 85,
  isMuted: false,
  playbackRate: 1.0,
  discMountTrigger: 0, // Increments whenever a disc is newly mounted onto platter
};

const listeners = new Set();

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function emit(scope) {
  for (const fn of listeners) {
    try {
      fn(scope);
    } catch (err) {
      console.error('Store listener error:', err);
    }
  }
}

// --- Theme Actions ---
export function setTheme(theme) {
  themeState.theme = theme === 'p3r' ? 'p3r' : 'p5';
  saveJson(THEME_STORAGE_KEY, themeState);
  emit('theme');
}

export function setDeckModel(deckModel) {
  themeState.deckModel = deckModel;
  saveJson(THEME_STORAGE_KEY, themeState);
  emit('theme');
}

export function setDiscStyle(discStyle) {
  themeState.discStyle = discStyle === 'picture' ? 'picture' : 'classic';
  saveJson(THEME_STORAGE_KEY, themeState);
  emit('theme');
}

export function toggleNeedleSfx() {
  themeState.needleSfxEnabled = !themeState.needleSfxEnabled;
  saveJson(THEME_STORAGE_KEY, themeState);
  emit('theme');
}

export function toggleTracklistPinned() {
  themeState.tracklistPinned = !themeState.tracklistPinned;
  saveJson(THEME_STORAGE_KEY, themeState);
  emit('theme');
}

export function setPinnedTab(tab) {
  themeState.pinnedTab = tab === 'lyrics' ? 'lyrics' : 'tracklist';
  saveJson(THEME_STORAGE_KEY, themeState);
  emit('theme');
}

// --- Library Actions ---
function persistLibrary() {
  saveJson(getLibraryStorageKey(), {
    seedVersion: libraryState.seedVersion,
    albums: libraryState.albums,
    savedIds: libraryState.savedIds,
  });
}

function reloadLibraryForActiveUser() {
  const lib = loadJson(getLibraryStorageKey(), null);
  libraryState.seedVersion = lib?.seedVersion || 0;
  libraryState.albums = Array.isArray(lib?.albums) && lib.albums.length > 0 ? lib.albums : [...SEED_ALBUMS];
  libraryState.savedIds = Array.isArray(lib?.savedIds) ? lib.savedIds : ['seed-p5r', 'seed-p3r'];
  libraryState.shelfFilter = 'all';
  libraryState.shelfCenterIdx = 0;
  emit('library');
}

export function setAuthSession({ accessToken = '', user = null }) {
  authState.accessToken = accessToken || '';
  authState.user = user || null;
  saveJson(AUTH_STORAGE_KEY, authState);
  try {
    if (authState.accessToken) localStorage.setItem(YT_TOKEN_STORAGE, authState.accessToken);
    else localStorage.removeItem(YT_TOKEN_STORAGE);
  } catch {
    // ignore
  }
  reloadLibraryForActiveUser();
  emit('auth');
}

export function logoutAuthSession() {
  setAuthSession({ accessToken: '', user: null });
}

export const SEED_VERSION = 3;

// Replace the placeholder starter albums with REAL YouTube Music albums (real covers + real videoIds).
export function hydrateSeedAlbums(realAlbums) {
  if (!Array.isArray(realAlbums) || realAlbums.length === 0) return;
  const userAlbums = libraryState.albums.filter((a) => !String(a.id).startsWith('seed-'));
  libraryState.albums = [...realAlbums, ...userAlbums];
  libraryState.savedIds = [
    ...libraryState.savedIds.filter((id) => !String(id).startsWith('seed-')),
    ...realAlbums.slice(0, 2).map((a) => a.id),
  ];
  libraryState.seedVersion = SEED_VERSION;
  libraryState.shelfCenterIdx = 0;
  persistLibrary();
  emit('library');
}

export function setShelfFilter(filter) {
  libraryState.shelfFilter = filter;
  libraryState.shelfCenterIdx = 0;
  emit('library');
}

export function setShelfCenterIdx(idx) {
  const list = getFilteredShelfAlbums();
  if (list.length === 0) {
    libraryState.shelfCenterIdx = 0;
  } else {
    libraryState.shelfCenterIdx = ((idx % list.length) + list.length) % list.length;
  }
  emit('library');
}

export function getFilteredShelfAlbums() {
  if (libraryState.shelfFilter === 'saved') {
    return libraryState.albums.filter((a) => libraryState.savedIds.includes(a.id));
  }
  if (libraryState.shelfFilter === 'custom') {
    return libraryState.albums.filter((a) => a.isCustom);
  }
  return libraryState.albums;
}

export function addOrSelectAlbumOnShelf(album) {
  const existingIdx = libraryState.albums.findIndex((a) => a.id === album.id);
  if (existingIdx === -1) {
    libraryState.albums.unshift(album);
  } else {
    libraryState.albums[existingIdx] = { ...libraryState.albums[existingIdx], ...album };
  }
  libraryState.shelfFilter = 'all';
  const newIdx = libraryState.albums.findIndex((a) => a.id === album.id);
  libraryState.shelfCenterIdx = Math.max(0, newIdx);
  persistLibrary();
  emit('library');
  return libraryState.albums[libraryState.shelfCenterIdx];
}

export function toggleSaveAlbum(albumId) {
  if (!albumId) return;
  const idx = libraryState.savedIds.indexOf(albumId);
  if (idx >= 0) {
    libraryState.savedIds.splice(idx, 1);
  } else {
    libraryState.savedIds.push(albumId);
    emit('favorite');
  }
  persistLibrary();
  emit('library');
}

export function stageTrackForCustomVinyl(track) {
  if (!track?.videoId) return;
  if (!libraryState.customDraftTracks.some((t) => t.videoId === track.videoId)) {
    libraryState.customDraftTracks.push(track);
    emit('favorite');
    emit('library');
  }
}

export function removeDraftTrack(videoId) {
  libraryState.customDraftTracks = libraryState.customDraftTracks.filter((t) => t.videoId !== videoId);
  emit('library');
}

export function clearDraftTracks() {
  libraryState.customDraftTracks = [];
  emit('library');
}

export function createCustomVinylAlbum({ title, artist, vinylColor, tracks }) {
  const id = `custom-${Date.now()}`;
  const firstCover = tracks[0]?.coverUrl || '';
  const colorGradients = {
    'classic-black': 'linear-gradient(135deg, #27272a 0%, #09090b 65%, #52525b 100%)',
    'translucent-crimson': 'linear-gradient(135deg, #e60012 0%, #1a0407 65%, #ff2a3c 100%)',
    'neon-cyan': 'linear-gradient(135deg, #00d4ff 0%, #04122b 65%, #38bdf8 100%)',
  };

  const album = {
    id,
    title: title.trim() || 'My Custom Vinyl',
    artist: artist.trim() || 'Custom Pressing',
    year: String(new Date().getFullYear()),
    genre: 'CUSTOM VINYL',
    coverUrl: firstCover,
    accentGradient: colorGradients[vinylColor] || colorGradients['classic-black'],
    vinylColor: vinylColor || 'classic-black',
    isCustom: true,
    tracks: [...tracks],
  };

  libraryState.albums.unshift(album);
  if (!libraryState.savedIds.includes(id)) libraryState.savedIds.push(id);
  libraryState.customDraftTracks = [];
  libraryState.shelfFilter = 'all';
  libraryState.shelfCenterIdx = 0;
  persistLibrary();
  emit('library');
  return album;
}

// --- Player & View Actions ---
export function getActiveTrack() {
  if (!playerState.activeAlbum?.tracks?.length) return null;
  return playerState.activeAlbum.tracks[playerState.currentTrackIndex] || playerState.activeAlbum.tracks[0];
}

export function mountAndPlayAlbum(album, trackIndex = 0, onNeedleDrop) {
  if (!album || !album.tracks?.length) return;
  playerState.activeAlbum = album;
  playerState.currentTrackIndex = Math.max(0, Math.min(trackIndex, album.tracks.length - 1));
  playerState.isPlaying = true;
  playerState.currentTime = 0;
  playerState.viewMode = 'transitioning';
  playerState.discMountTrigger += 1;
  emit('player');

  // Swap Shelf -> Player right when the black starburst wipe covers the screen (~500ms)
  setTimeout(() => {
    playerState.viewMode = 'player';
    emit('player');
  }, 500);

  // Play subtle needle-drop SFX right as the rolling vinyl lands onto the platter (~1020ms)
  setTimeout(() => {
    if (typeof onNeedleDrop === 'function') onNeedleDrop();
  }, 1020);
}

export function selectTrack(index) {
  if (!playerState.activeAlbum?.tracks?.length) return;
  const max = playerState.activeAlbum.tracks.length;
  playerState.currentTrackIndex = ((index % max) + max) % max;
  playerState.isPlaying = true;
  playerState.currentTime = 0;
  emit('player');
}

export function togglePlayPause() {
  if (!playerState.activeAlbum) return;
  playerState.isPlaying = !playerState.isPlaying;
  emit('player');
}

export function nextTrack() {
  if (!playerState.activeAlbum?.tracks?.length) return;
  selectTrack(playerState.currentTrackIndex + 1);
}

export function prevTrack() {
  if (!playerState.activeAlbum?.tracks?.length) return;
  selectTrack(playerState.currentTrackIndex - 1);
}

export function updatePlaybackProgress(currentTime, duration) {
  playerState.currentTime = currentTime;
  if (duration > 0) playerState.duration = duration;
  emit('time');
}

export function setVolume(vol) {
  const clamped = Math.max(0, Math.min(100, Math.round(vol)));
  playerState.volume = clamped;
  if (clamped > 0 && playerState.isMuted) {
    playerState.isMuted = false;
  }
  emit('audio');
}

export function toggleMute() {
  playerState.isMuted = !playerState.isMuted;
  emit('audio');
}

export function setPlaybackRate(rate) {
  const clamped = Math.max(0.75, Math.min(1.25, Math.round(rate * 100) / 100));
  playerState.playbackRate = clamped;
  emit('audio');
}

export function openShelfView() {
  // Keeps playerState.isPlaying and activeAlbum untouched so music plays in background!
  playerState.viewMode = 'shelf';
  emit('player');
}

export function returnToPlayerView() {
  if (!playerState.activeAlbum) return;
  playerState.viewMode = 'player';
  emit('player');
}
