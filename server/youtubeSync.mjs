// Google OAuth 2.0 & YouTube Data API v3 Playlist/Album Sync Service

const YT_DATA_API = 'https://www.googleapis.com/youtube/v3';

function getOAuthConfig(env = null, fallbackOrigin = 'http://localhost:3001') {
  const source = env || (typeof process !== 'undefined' ? process.env : {});
  return {
    clientId: source.YOUTUBE_CLIENT_ID || '',
    clientSecret: source.YOUTUBE_CLIENT_SECRET || '',
    redirectUri: source.YOUTUBE_REDIRECT_URI || `${fallbackOrigin}/api/yt-sync/callback`,
  };
}

export function getAuthStatus(env = null, fallbackOrigin = 'http://localhost:3001') {
  const { clientId, redirectUri } = getOAuthConfig(env, fallbackOrigin);
  return {
    oauthConfigured: Boolean(clientId),
    redirectUri,
  };
}

export function buildAuthUrl(env = null, fallbackOrigin = 'http://localhost:3001') {
  const { clientId, redirectUri } = getOAuthConfig(env, fallbackOrigin);
  if (!clientId) return null;
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: [
      'https://www.googleapis.com/auth/youtube',
      'https://www.googleapis.com/auth/userinfo.email',
      'https://www.googleapis.com/auth/userinfo.profile',
    ].join(' '),
    access_type: 'offline',
    prompt: 'select_account consent',
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export async function getUserProfile(accessToken) {
  if (!accessToken) return null;
  try {
    const res = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const u = await res.json();
    return {
      email: u.email || '',
      name: u.name || u.email || 'YouTube User',
      picture: u.picture || '',
    };
  } catch {
    return null;
  }
}

export async function exchangeCodeForToken(code, env = null, fallbackOrigin = 'http://localhost:3001') {
  const { clientId, clientSecret, redirectUri } = getOAuthConfig(env, fallbackOrigin);
  if (!clientId || !clientSecret) {
    throw new Error('YOUTUBE_CLIENT_ID / YOUTUBE_CLIENT_SECRET chưa được cấu hình trong .env');
  }
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error_description || data.error || 'OAuth token exchange failed');
  }
  return data;
}

function extractPlaylistId(raw = '') {
  const s = String(raw || '').trim();
  if (!s) return '';
  try {
    if (s.includes('list=')) {
      const u = new URL(s.startsWith('http') ? s : `https://music.youtube.com/playlist?${s}`);
      return u.searchParams.get('list') || s;
    }
  } catch {
    // ignore URL parse error
  }
  return s;
}

/**
 * Create a new playlist OR append tracks to an existing playlist on YouTube / YouTube Music.
 */
export async function saveAlbumToYouTubeMusic({
  accessToken,
  title,
  description,
  privacyStatus = 'private',
  videoIds = [],
  playlistId: existingPlaylistId = '',
}) {
  if (!accessToken) {
    const authUrl = buildAuthUrl();
    return {
      ok: false,
      requiresAuth: true,
      authUrl,
      message: 'Cần Google OAuth Access Token (quyền youtube) để lưu nhạc lên YouTube Music.',
    };
  }

  const cleanIds = [...new Set(videoIds.filter((id) => typeof id === 'string' && id.trim().length > 0))];
  if (cleanIds.length === 0) {
    throw new Error('Không có bài hát hợp lệ nào được chọn để lưu lên YouTube Music.');
  }

  let playlistId = extractPlaylistId(existingPlaylistId);
  const isExisting = Boolean(playlistId);
  const existingVideoIds = new Set();

  if (isExisting) {
    // Fetch current items in the target playlist to avoid adding duplicates
    try {
      const curRes = await fetch(
        `${YT_DATA_API}/playlistItems?part=contentDetails&playlistId=${encodeURIComponent(playlistId)}&maxResults=50`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: AbortSignal.timeout(8000),
        }
      );
      if (curRes.ok) {
        const curData = await curRes.json();
        for (const it of curData.items || []) {
          if (it.contentDetails?.videoId) existingVideoIds.add(it.contentDetails.videoId);
        }
      }
    } catch {
      // proceed even if duplicate check fails
    }
  } else {
    // 1. Create a brand new Playlist
    const createRes = await fetch(`${YT_DATA_API}/playlists?part=snippet,status`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        snippet: {
          title: title || 'Phantom Vinyl Album',
          description: description || 'Created with PHANTOM VINYL 3D Deck',
        },
        status: {
          privacyStatus,
        },
      }),
    });

    const playlistData = await createRes.json();
    if (!createRes.ok) {
      throw new Error(playlistData.error?.message || `YouTube API error ${createRes.status}`);
    }
    playlistId = playlistData.id;
  }

  let addedCount = 0;
  let skippedCount = 0;
  const failedItems = [];

  // 2. Insert tracks sequentially with a small gap + retry on 409/5xx to avoid YouTube concurrent-write drops
  for (let i = 0; i < cleanIds.length; i++) {
    const videoId = cleanIds[i];
    if (isExisting && existingVideoIds.has(videoId)) {
      skippedCount++;
      continue;
    }

    let ok = false;
    let lastErr = '';
    for (let attempt = 0; attempt < 2; attempt++) {
      if (i > 0 || attempt > 0) {
        await new Promise((r) => setTimeout(r, attempt > 0 ? 550 : 250));
      }
      const itemRes = await fetch(`${YT_DATA_API}/playlistItems?part=snippet`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          snippet: {
            playlistId,
            resourceId: {
              kind: 'youtube#video',
              videoId,
            },
          },
        }),
      });
      if (itemRes.ok) {
        ok = true;
        break;
      }
      try {
        const errData = await itemRes.json();
        lastErr = errData?.error?.message || `HTTP ${itemRes.status}`;
      } catch {
        lastErr = `HTTP ${itemRes.status}`;
      }
      // Only retry on 409 conflict or 5xx transient errors
      if (itemRes.status !== 409 && itemRes.status < 500) break;
    }

    if (ok) addedCount++;
    else failedItems.push({ videoId, error: lastErr });
  }

  return {
    ok: true,
    playlistId,
    isExisting,
    addedCount,
    skippedCount,
    failedCount: failedItems.length,
    failedItems,
    totalCount: cleanIds.length,
    ytMusicUrl: `https://music.youtube.com/playlist?list=${playlistId}`,
  };
}

function parseIsoDuration(iso = '') {
  const m = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!m) return '3:30';
  const h = Number(m[1] || 0);
  const min = Number(m[2] || 0);
  const sec = Number(m[3] || 0);
  if (h > 0) return `${h}:${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  return `${min}:${String(sec).padStart(2, '0')}`;
}

export async function getConnectedChannel(accessToken) {
  if (!accessToken) return null;
  try {
    const res = await fetch(`${YT_DATA_API}/channels?part=snippet&mine=true`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const ch = data.items?.[0];
    if (!ch) return { id: '', title: '(Chưa tạo kênh YouTube)' };
    return {
      id: ch.id || '',
      title: ch.snippet?.title || 'YouTube Channel',
    };
  } catch {
    return null;
  }
}

/**
 * List all playlists/albums owned by the authenticated user on YouTube / YouTube Music.
 */
export async function listUserPlaylists(accessToken) {
  if (!accessToken) {
    throw new Error('Thiếu Google OAuth Access Token.');
  }
  const res = await fetch(
    `${YT_DATA_API}/playlists?part=snippet,contentDetails,status&mine=true&maxResults=50`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(10000),
    }
  );
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error?.message || `YouTube API error ${res.status}`);
  }

  return (data.items || []).map((pl) => {
    const thumbs = pl.snippet?.thumbnails || {};
    const coverUrl =
      thumbs.maxres?.url || thumbs.high?.url || thumbs.medium?.url || thumbs.default?.url || '';
    return {
      playlistId: pl.id,
      title: pl.snippet?.title || 'Untitled Playlist',
      description: pl.snippet?.description || '',
      itemCount: pl.contentDetails?.itemCount ?? 0,
      privacyStatus: pl.status?.privacyStatus || 'private',
      coverUrl,
      ytMusicUrl: `https://music.youtube.com/playlist?list=${pl.id}`,
    };
  });
}

/**
 * Import a specific YouTube / YouTube Music playlist as a playable Vinyl Album.
 */
export async function importPlaylistAsAlbum({ accessToken, playlistId, title, coverUrl }) {
  if (!accessToken || !playlistId) {
    throw new Error('Thiếu Access Token hoặc playlistId.');
  }

  const res = await fetch(
    `${YT_DATA_API}/playlistItems?part=snippet,contentDetails&playlistId=${encodeURIComponent(playlistId)}&maxResults=50`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(10000),
    }
  );
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error?.message || `YouTube API error ${res.status}`);
  }

  const rawItems = (data.items || []).filter(
    (it) => it.contentDetails?.videoId && it.snippet?.title !== 'Private video' && it.snippet?.title !== 'Deleted video'
  );

  // Fetch durations in one batch call
  const videoIds = rawItems.map((it) => it.contentDetails.videoId).slice(0, 50);
  const durationMap = new Map();
  if (videoIds.length > 0) {
    try {
      const vRes = await fetch(
        `${YT_DATA_API}/videos?part=contentDetails&id=${encodeURIComponent(videoIds.join(','))}`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: AbortSignal.timeout(8000),
        }
      );
      if (vRes.ok) {
        const vData = await vRes.json();
        for (const v of vData.items || []) {
          durationMap.set(v.id, parseIsoDuration(v.contentDetails?.duration));
        }
      }
    } catch {
      // ignore duration lookup failure
    }
  }

  const tracks = rawItems.map((it) => {
    const vid = it.contentDetails.videoId;
    const thumbs = it.snippet?.thumbnails || {};
    const tCover = thumbs.high?.url || thumbs.medium?.url || thumbs.default?.url || coverUrl || '';
    const artist = (it.snippet?.videoOwnerChannelTitle || 'YouTube Music').replace(/\s*-\s*Topic$/i, '');
    return {
      videoId: vid,
      title: it.snippet?.title || 'Untitled Track',
      artist,
      duration: durationMap.get(vid) || '3:30',
      coverUrl: tCover,
    };
  });

  const firstCover = coverUrl || tracks[0]?.coverUrl || '';
  return {
    id: `ytpl-${playlistId}`,
    playlistId,
    title: title || 'YouTube Music Playlist',
    artist: 'My YouTube Music',
    year: 'YT SYNC',
    genre: 'MY YT MUSIC',
    coverUrl: firstCover,
    accentGradient: 'linear-gradient(135deg, #e60012 0%, #111114 65%, #ff2a3c 100%)',
    vinylColor: 'classic-black',
    isCustom: false,
    tracks,
  };
}
