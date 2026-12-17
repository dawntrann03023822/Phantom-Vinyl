// Direct YouTube Music Innertube HTTP client (Node 24 native fetch, zero npm dependencies)

const YT_MUSIC_BASE = 'https://music.youtube.com/youtubei/v1';
const INNERTUBE_CONTEXT = {
  client: {
    clientName: 'WEB_REMIX',
    clientVersion: '1.20250101.01.00',
    hl: 'vi',
    gl: 'VN',
  },
};

const CACHE_TTL_MS = 5 * 60 * 1000;
const cache = new Map();

function getCached(key) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.ts > CACHE_TTL_MS) {
    cache.delete(key);
    return null;
  }
  return entry.value;
}

function setCached(key, value) {
  if (cache.size > 200) {
    const oldestKey = cache.keys().next().value;
    cache.delete(oldestKey);
  }
  cache.set(key, { ts: Date.now(), value });
}

async function innertubePost(endpoint, body) {
  const res = await fetch(`${YT_MUSIC_BASE}/${endpoint}?prettyPrint=false`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      Origin: 'https://music.youtube.com',
      Referer: 'https://music.youtube.com/',
      'Accept-Language': 'vi-VN,vi;q=0.9,en-US;q=0.8,en;q=0.7',
    },
    body: JSON.stringify({
      context: INNERTUBE_CONTEXT,
      ...body,
    }),
    signal: AbortSignal.timeout(10000),
  });

  if (!res.ok) {
    throw new Error(`YouTube Music API returned ${res.status}`);
  }
  return res.json();
}

function bestThumbnail(thumbnails) {
  if (!Array.isArray(thumbnails) || thumbnails.length === 0) return '';
  const sorted = [...thumbnails].sort((a, b) => (b.width || 0) - (a.width || 0));
  let url = sorted[0]?.url || '';
  if (url.startsWith('//')) url = 'https:' + url;
  // Upscale googleusercontent thumbnails gently for crisp vinyl cover textures
  if (url.includes('lh3.googleusercontent.com') && url.includes('=w')) {
    url = url.replace(/=w\d+-h\d+[^&]*/, '=w720-h720-l90-rj');
  }
  return url;
}

function extractRunsText(runs) {
  if (!Array.isArray(runs)) return '';
  return runs.map((r) => r.text || '').join('').trim();
}

function findAllRenderers(obj, keyName, results = []) {
  if (!obj || typeof obj !== 'object') return results;
  if (Array.isArray(obj)) {
    for (const item of obj) findAllRenderers(item, keyName, results);
    return results;
  }
  if (obj[keyName]) {
    results.push(obj[keyName]);
  }
  for (const k of Object.keys(obj)) {
    if (k !== keyName) findAllRenderers(obj[k], keyName, results);
  }
  return results;
}

function parseDurationToSeconds(str) {
  if (!str) return 0;
  const parts = str.split(':').map((n) => parseInt(n, 10));
  if (parts.some(Number.isNaN)) return 0;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 0;
}

function parseAlbumSearchItem(item) {
  const flexCols = item.flexColumns || [];
  const titleRuns = flexCols[0]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs || [];
  const subRuns = flexCols[1]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs || [];

  const title = extractRunsText(titleRuns);
  const browseId =
    item.navigationEndpoint?.browseEndpoint?.browseId ||
    titleRuns.find((r) => r.navigationEndpoint?.browseEndpoint?.browseId)?.navigationEndpoint
      ?.browseEndpoint?.browseId ||
    '';

  if (!title || !browseId) return null;

  const subText = extractRunsText(subRuns);
  const yearMatch = subText.match(/\b(19|20)\d{2}\b/);
  const artistRuns = subRuns.filter((r) => {
    const t = (r.text || '').trim();
    return t && t !== '•' && t !== 'Album' && t !== 'EP' && t !== 'Single' && !/^(19|20)\d{2}$/.test(t);
  });
  const artist = artistRuns.map((r) => r.text).join('').replace(/\s*•\s*$/, '').trim() || 'Various Artists';

  return {
    id: browseId,
    browseId,
    title,
    artist,
    year: yearMatch ? yearMatch[0] : '',
    coverUrl: bestThumbnail(item.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails),
    source: 'ytmusic',
  };
}

function parseSongSearchItem(item) {
  const flexCols = item.flexColumns || [];
  const titleRuns = flexCols[0]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs || [];
  const subRuns = flexCols[1]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs || [];

  const title = extractRunsText(titleRuns);
  const videoId =
    item.playlistItemData?.videoId ||
    item.overlay?.musicItemThumbnailOverlayRenderer?.content?.musicPlayButtonRenderer?.playNavigationEndpoint
      ?.watchEndpoint?.videoId ||
    titleRuns.find((r) => r.navigationEndpoint?.watchEndpoint?.videoId)?.navigationEndpoint?.watchEndpoint?.videoId ||
    '';

  if (!title || !videoId) return null;

  let artist = '';
  let albumTitle = '';
  let albumBrowseId = '';
  let duration = '';

  for (const run of subRuns) {
    const txt = (run.text || '').trim();
    if (!txt || txt === '•') continue;
    const browse = run.navigationEndpoint?.browseEndpoint;
    const pageType =
      browse?.browseEndpointContextSupportedConfigs?.browseEndpointContextMusicConfig?.pageType || '';
    if (pageType === 'MUSIC_PAGE_TYPE_ALBUM' || (browse?.browseId && browse.browseId.startsWith('MPREb_'))) {
      albumTitle = txt;
      albumBrowseId = browse.browseId;
    } else if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(txt)) {
      duration = txt;
    } else if (!artist && txt !== 'Song' && txt !== 'Video') {
      artist = txt;
    }
  }

  if (!artist) {
    artist = extractRunsText(subRuns).split('•')[0]?.trim() || 'Unknown Artist';
  }

  return {
    videoId,
    title,
    artist,
    duration: duration || '3:30',
    durationSec: parseDurationToSeconds(duration || '3:30'),
    coverUrl: bestThumbnail(item.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails),
    albumTitle,
    albumBrowseId,
  };
}

/**
 * Album-First Search:
 * Queries Albums + Songs in parallel, extracts parent albums from matching songs
 * so any album containing the searched song is prioritized at the top, followed by Singles.
 */
export async function searchAlbumFirst(query) {
  const q = (query || '').trim();
  if (!q) return { albums: [], singles: [] };

  const cacheKey = `search:${q.toLowerCase()}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  // EgWKAQIYAWoKEAkQBRAKEAMQBA== -> Albums filter on YT Music
  // EgWKAQIIAWoKEAkQBRAKEAMQBA== -> Songs filter on YT Music
  const [albumRes, songRes] = await Promise.allSettled([
    innertubePost('search', { query: q, params: 'EgWKAQIYAWoKEAkQBRAKEAMQBA%3D%3D' }),
    innertubePost('search', { query: q, params: 'EgWKAQIIAWoKEAkQBRAKEAMQBA%3D%3D' }),
  ]);

  const albumsMap = new Map();
  const singles = [];

  // 1. Parse Songs first so parent albums of matched songs can be prioritized!
  if (songRes.status === 'fulfilled') {
    const songItems = findAllRenderers(songRes.value, 'musicResponsiveListItemRenderer');
    for (const item of songItems) {
      const song = parseSongSearchItem(item);
      if (!song) continue;
      singles.push(song);

      if (song.albumBrowseId && !albumsMap.has(song.albumBrowseId)) {
        albumsMap.set(song.albumBrowseId, {
          id: song.albumBrowseId,
          browseId: song.albumBrowseId,
          title: song.albumTitle || song.title,
          artist: song.artist,
          year: '',
          coverUrl: song.coverUrl,
          matchedTrack: song.title,
          source: 'ytmusic',
        });
      }
    }
  }

  // 2. Merge direct album matches
  if (albumRes.status === 'fulfilled') {
    const albumItems = findAllRenderers(albumRes.value, 'musicResponsiveListItemRenderer');
    for (const item of albumItems) {
      const alb = parseAlbumSearchItem(item);
      if (!alb) continue;
      if (!albumsMap.has(alb.browseId)) {
        albumsMap.set(alb.browseId, alb);
      } else {
        const existing = albumsMap.get(alb.browseId);
        if (!existing.year && alb.year) existing.year = alb.year;
        if (!existing.coverUrl && alb.coverUrl) existing.coverUrl = alb.coverUrl;
      }
    }
  }

  const result = {
    albums: Array.from(albumsMap.values()).slice(0, 8),
    singles: singles.slice(0, 10),
  };

  setCached(cacheKey, result);
  return result;
}

/**
 * Fetch complete tracklist and metadata for a YouTube Music album browseId.
 */
export async function getAlbumDetails(browseId) {
  if (!browseId) throw new Error('Missing browseId');

  const cacheKey = `album:${browseId}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const data = await innertubePost('browse', { browseId });

  // Extract header info (supports both musicDetailHeaderRenderer and musicResponsiveHeaderRenderer)
  const detailHeaders = findAllRenderers(data, 'musicDetailHeaderRenderer');
  const respHeaders = findAllRenderers(data, 'musicResponsiveHeaderRenderer');
  const header = detailHeaders[0] || respHeaders[0] || {};

  const title = extractRunsText(header.title?.runs) || 'Unknown Album';
  const subText = extractRunsText(header.subtitle?.runs);
  const strapText = extractRunsText(header.straplineTextOne?.runs);
  const yearMatch = subText.match(/\b(19|20)\d{2}\b/);

  const artist =
    strapText ||
    subText
      .split('•')
      .map((s) => s.trim())
      .find((s) => s && !['Album', 'EP', 'Single'].includes(s) && !/^(19|20)\d{2}$/.test(s)) ||
    'Unknown Artist';

  const coverUrl = bestThumbnail(
    header.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails ||
      header.thumbnail?.croppedSquareThumbnailRenderer?.thumbnail?.thumbnails
  );

  // Extract tracks
  const trackRenderers = findAllRenderers(data, 'musicResponsiveListItemRenderer');
  const tracks = [];
  const seenVideoIds = new Set();

  for (const item of trackRenderers) {
    const flexCols = item.flexColumns || [];
    const fixedCols = item.fixedColumns || [];
    const trackTitle = extractRunsText(flexCols[0]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs);
    const videoId =
      item.playlistItemData?.videoId ||
      item.overlay?.musicItemThumbnailOverlayRenderer?.content?.musicPlayButtonRenderer?.playNavigationEndpoint
        ?.watchEndpoint?.videoId ||
      flexCols[0]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs?.find(
        (r) => r.navigationEndpoint?.watchEndpoint?.videoId
      )?.navigationEndpoint?.watchEndpoint?.videoId ||
      '';

    if (!trackTitle || !videoId || seenVideoIds.has(videoId)) continue;
    seenVideoIds.add(videoId);

    const trackArtist =
      extractRunsText(flexCols[1]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs).split('•')[0]?.trim() ||
      artist;
    const durationText =
      extractRunsText(fixedCols[0]?.musicResponsiveListItemFixedColumnRenderer?.text?.runs) || '3:30';

    tracks.push({
      videoId,
      title: trackTitle,
      artist: trackArtist,
      duration: durationText,
      durationSec: parseDurationToSeconds(durationText),
      coverUrl,
      mood: inferMood(trackTitle),
    });
  }

  const album = {
    id: browseId,
    browseId,
    title,
    artist,
    year: yearMatch ? yearMatch[0] : 'YT',
    genre: 'YOUTUBE MUSIC',
    coverUrl,
    vinylColor: 'classic-black',
    isCustom: false,
    tracks,
  };

  setCached(cacheKey, album);
  return album;
}

/**
 * Fetch up-next / related tracks for Kasumi Chibi Mascot recommendations.
 */
export async function getRelatedTracks(videoId) {
  if (!videoId) return [];
  const cacheKey = `related:${videoId}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const data = await innertubePost('next', {
    videoId,
    isAudioOnly: true,
  });

  const panelItems = findAllRenderers(data, 'playlistPanelVideoRenderer');
  const results = [];
  for (const item of panelItems) {
    const vid = item.videoId;
    const title = extractRunsText(item.title?.runs);
    if (!vid || !title || vid === videoId) continue;

    const sub = extractRunsText(item.longBylineText?.runs) || extractRunsText(item.shortBylineText?.runs);
    const artist = sub.split('•')[0]?.trim() || 'Unknown Artist';
    const duration = extractRunsText(item.lengthText?.runs) || '3:30';
    const albumRun = (item.longBylineText?.runs || []).find(
      (r) => r.navigationEndpoint?.browseEndpoint?.browseId?.startsWith('MPREb_')
    );

    results.push({
      videoId: vid,
      title,
      artist,
      duration,
      coverUrl: bestThumbnail(item.thumbnail?.thumbnails),
      albumTitle: albumRun?.text || '',
      albumBrowseId: albumRun?.navigationEndpoint?.browseEndpoint?.browseId || '',
      mood: inferMood(title),
    });
  }

  const sliced = results.slice(0, 8);
  setCached(cacheKey, sliced);
  return sliced;
}

function parseLrc(lrcText = '') {
  const lines = [];
  let globalOffsetMs = 0;
  for (const rawLine of lrcText.split(/\r?\n/)) {
    const offsetMatch = rawLine.match(/^\[offset:\s*([+-]?\d+)\s*\]/i);
    if (offsetMatch) {
      globalOffsetMs = Number(offsetMatch[1]) || 0;
      continue;
    }
    const matches = [...rawLine.matchAll(/\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g)];
    if (matches.length === 0) continue;
    const text = rawLine.replace(/\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g, '').trim();
    if (!text) continue;
    for (const m of matches) {
      const min = Number(m[1]);
      const sec = Number(m[2]);
      const frac = m[3] ? Number(m[3].padEnd(3, '0')) : 0;
      const startMs = Math.max(0, min * 60000 + sec * 1000 + frac + globalOffsetMs);
      lines.push({ text, startMs });
    }
  }
  lines.sort((a, b) => a.startMs - b.startMs);
  return lines;
}

function cleanTrackTitle(title = '') {
  return title
    .replace(/\((?:feat\.?|ft\.?|official|video|audio|lyric|remaster|cùng với)[^)]*\)/gi, '')
    .replace(/\[[^\]]*\]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchLrcLibSynced(title, artist, durationSec = 0) {
  const cleanTitle = cleanTrackTitle(title);
  if (!cleanTitle) return null;
  const cleanArtist = (artist || '').split(/[·,&•]/)[0].trim();

  const trySearch = async (params) => {
    const qs = new URLSearchParams(params).toString();
    const res = await fetch(`https://lrclib.net/api/search?${qs}`, {
      headers: { 'User-Agent': 'PhantomVinyl/1.0 (https://github.com/dawntrann03023822/Phantom-Vinyl)' },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return [];
    const list = await res.json();
    return Array.isArray(list) ? list : [];
  };

  let candidates = [];
  if (cleanArtist) {
    candidates = await trySearch({ track_name: cleanTitle, artist_name: cleanArtist });
  }
  if (candidates.length === 0) {
    candidates = await trySearch({ q: `${cleanTitle} ${cleanArtist}`.trim() });
  }

  // Prefer entries that actually have syncedLyrics, closest to durationSec if provided
  const withSynced = candidates.filter((c) => typeof c.syncedLyrics === 'string' && c.syncedLyrics.trim().length > 0);
  if (withSynced.length > 0) {
    withSynced.sort((a, b) => {
      if (!durationSec) return 0;
      return Math.abs((a.duration || 0) - durationSec) - Math.abs((b.duration || 0) - durationSec);
    });
    const best = withSynced[0];
    const timed = parseLrc(best.syncedLyrics);
    if (timed.length > 0) {
      return {
        ok: true,
        lyrics: best.plainLyrics || timed.map((l) => l.text).join('\n'),
        source: 'Synced Lyrics · LRCLIB',
        durationSec: best.duration || 0,
        timed,
      };
    }
  }
  return null;
}

/**
 * Fetch song lyrics: prioritizes real timestamped Synced Lyrics (LRCLIB),
 * then falls back to YouTube Music Innertube (/next -> Lyrics tab -> /browse).
 */
export async function getLyrics(videoId, { title = '', artist = '', durationSec = 0 } = {}) {
  if (!videoId && !title) return { ok: false, lyrics: '', source: '', timed: [] };
  const cacheKey = `lyrics:${videoId}:${title.toLowerCase()}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  // 1. Try LRCLIB for real millisecond-synced karaoke lyrics!
  if (title) {
    try {
      const synced = await fetchLrcLibSynced(title, artist, durationSec);
      if (synced) {
        setCached(cacheKey, synced);
        return synced;
      }
    } catch {
      // fall through to YouTube Music Innertube
    }
  }

  // 2. Fallback to YouTube Music Innertube
  if (!videoId) return { ok: true, lyrics: '', source: '', timed: [] };
  const nextData = await innertubePost('next', { videoId, isAudioOnly: true });
  const tabs = findAllRenderers(nextData, 'tabRenderer');
  const lyricsTab = tabs.find((t) => {
    const bid = t?.endpoint?.browseEndpoint?.browseId || '';
    const tabTitle = (t?.title || '').toLowerCase();
    return bid.startsWith('MPLYt_') || tabTitle.includes('lyrics') || tabTitle.includes('lời');
  });

  const browseId = lyricsTab?.endpoint?.browseEndpoint?.browseId;
  if (!browseId) {
    const emptyRes = { ok: true, lyrics: '', source: '', timed: [] };
    setCached(cacheKey, emptyRes);
    return emptyRes;
  }

  const browseData = await innertubePost('browse', { browseId });

  const timedRenderers = findAllRenderers(browseData, 'musicTimedLyricsRenderer');
  if (timedRenderers.length > 0 && Array.isArray(timedRenderers[0].timedLyricsData)) {
    const timed = timedRenderers[0].timedLyricsData
      .map((line) => ({
        text: line.lyricLine || '',
        startMs: Number(line.cueRange?.startTimeMilliseconds || 0),
        endMs: Number(line.cueRange?.endTimeMilliseconds || 0),
      }))
      .filter((l) => l.text.trim().length > 0);
    const source = extractRunsText(timedRenderers[0].sourceMessage?.runs);
    const res = {
      ok: true,
      lyrics: timed.map((l) => l.text).join('\n'),
      source,
      timed,
    };
    setCached(cacheKey, res);
    return res;
  }

  const shelves = findAllRenderers(browseData, 'musicDescriptionShelfRenderer');
  const shelf = shelves[0];
  const lyrics = extractRunsText(shelf?.description?.runs);
  const source = extractRunsText(shelf?.footer?.runs);

  const res = { ok: true, lyrics, source, timed: [] };
  setCached(cacheKey, res);
  return res;
}

const SEED_ALBUMS_SPEC = [
  { browseId: 'MPREb_cROWAKjuuAR', gradient: 'linear-gradient(135deg, #e60012 0%, #111114 60%, #ff2a3c 100%)', vinyl: 'classic-black' },
  { browseId: 'MPREb_mXptORiImqG', gradient: 'linear-gradient(135deg, #00d4ff 0%, #061433 65%, #38bdf8 100%)', vinyl: 'classic-black' },
  { browseId: 'MPREb_Zk6wFf5XJyi', gradient: 'linear-gradient(135deg, #b91c1c 0%, #09090b 65%, #ef4444 100%)', vinyl: 'classic-black' },
  { browseId: 'MPREb_SA4n4Pms5RR', gradient: 'linear-gradient(135deg, #f43f5e 0%, #18181b 60%, #fb7185 100%)', vinyl: 'classic-black' },
  { browseId: 'MPREb_s27b9Eis9DC', gradient: 'linear-gradient(135deg, #ec4899 0%, #3b0764 65%, #f43f5e 100%)', vinyl: 'classic-black' },
  { q: 'Nujabes Modal Soul', gradient: 'linear-gradient(135deg, #f59e0b 0%, #1e1b4b 65%, #ef4444 100%)', vinyl: 'classic-black' },
];

let seedCache = null;
let seedCacheAt = 0;

/**
 * Resolve the starter shelf to REAL YouTube Music albums (real covers + real playable videoIds).
 */
export async function getSeedAlbums() {
  if (seedCache && Date.now() - seedCacheAt < 30 * 60 * 1000) return seedCache;

  const settled = await Promise.allSettled(
    SEED_ALBUMS_SPEC.map(async (seed) => {
      let browseId = seed.browseId;
      if (!browseId && seed.q) {
        const found = await searchAlbumFirst(seed.q);
        const hit = found.albums.find((a) => a.browseId?.startsWith('MPREb_')) || found.albums[0];
        if (!hit) throw new Error(`No album for ${seed.q}`);
        browseId = hit.browseId;
      }
      const album = await getAlbumDetails(browseId);
      if (!album.tracks.length) throw new Error(`No tracks for ${browseId}`);
      return {
        ...album,
        id: `seed-${browseId}`,
        accentGradient: seed.gradient,
        vinylColor: seed.vinyl,
      };
    })
  );

  const albums = settled.filter((r) => r.status === 'fulfilled').map((r) => r.value);
  if (albums.length > 0) {
    seedCache = albums;
    seedCacheAt = Date.now();
  }
  return albums;
}

function inferMood(title = '') {
  const t = title.toLowerCase();
  if (/(rain|night|mask|chill|lofi|moon|blue|dream|memories|feather|horizon|quiet|slow)/.test(t)) {
    return 'chill';
  }
  if (/(tears|goodbye|sad|believe|never|cry|heart|soul|wish|love)/.test(t)) {
    return 'emotional';
  }
  return 'hyped';
}
