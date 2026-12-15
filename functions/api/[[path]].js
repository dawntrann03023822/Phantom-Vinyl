// Cloudflare Pages Function: catch-all router for /api/*
// Reuses the exact same fetch-based YouTube Music & OAuth logic as the local Node server!

import { searchAlbumFirst, getAlbumDetails, getRelatedTracks, getSeedAlbums, getLyrics } from '../../server/ytmusic.mjs';
import {
  getAuthStatus,
  buildAuthUrl,
  exchangeCodeForToken,
  getUserProfile,
  getConnectedChannel,
  saveAlbumToYouTubeMusic,
  listUserPlaylists,
  importPlaylistAsAlbum,
} from '../../server/youtubeSync.mjs';

const ALLOWED_IMAGE_HOSTS = new Set([
  'i.ytimg.com',
  'img.youtube.com',
  'lh3.googleusercontent.com',
  'yt3.ggpht.com',
  'yt3.googleusercontent.com',
  'music.youtube.com',
]);

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type,Authorization',
    },
  });
}

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const pathname = url.pathname;
  const origin = url.origin;

  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type,Authorization',
      },
    });
  }

  if (pathname === '/api/health' && request.method === 'GET') {
    return jsonResponse({ ok: true, service: 'phantom-vinyl', runtime: 'cloudflare-pages' });
  }

  if (pathname === '/api/seed' && request.method === 'GET') {
    try {
      const albums = await getSeedAlbums();
      return jsonResponse({ albums });
    } catch (err) {
      return jsonResponse({ albums: [], error: err.message });
    }
  }

  if (pathname === '/api/search' && request.method === 'GET') {
    const q = url.searchParams.get('q') || '';
    try {
      const result = await searchAlbumFirst(q);
      return jsonResponse(result);
    } catch (err) {
      return jsonResponse({ albums: [], singles: [], offlineFallback: true, error: err.message });
    }
  }

  if (pathname.startsWith('/api/album/') && request.method === 'GET') {
    const browseId = decodeURIComponent(pathname.slice('/api/album/'.length));
    try {
      const album = await getAlbumDetails(browseId);
      return jsonResponse(album);
    } catch (err) {
      return jsonResponse({ error: err.message }, 502);
    }
  }

  if (pathname.startsWith('/api/related/') && request.method === 'GET') {
    const videoId = decodeURIComponent(pathname.slice('/api/related/'.length));
    try {
      const tracks = await getRelatedTracks(videoId);
      return jsonResponse({ tracks });
    } catch (err) {
      return jsonResponse({ tracks: [], error: err.message });
    }
  }

  if (pathname.startsWith('/api/lyrics/') && request.method === 'GET') {
    const videoId = decodeURIComponent(pathname.slice('/api/lyrics/'.length));
    const title = url.searchParams.get('title') || '';
    const artist = url.searchParams.get('artist') || '';
    const durationSec = Number(url.searchParams.get('duration') || 0);
    try {
      const data = await getLyrics(videoId, { title, artist, durationSec });
      return jsonResponse(data);
    } catch (err) {
      return jsonResponse({ ok: false, lyrics: '', timed: [], error: err.message });
    }
  }

  if (pathname === '/api/img-proxy' && request.method === 'GET') {
    const rawUrl = url.searchParams.get('url') || '';
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== 'https:' || !ALLOWED_IMAGE_HOSTS.has(parsed.hostname)) {
        return jsonResponse({ error: 'Image host not allowlisted' }, 403);
      }
      const imgRes = await fetch(parsed.toString(), {
        headers: { 'User-Agent': 'Mozilla/5.0' },
      });
      if (!imgRes.ok) return new Response(null, { status: imgRes.status });
      return new Response(imgRes.body, {
        status: 200,
        headers: {
          'Content-Type': imgRes.headers.get('content-type') || 'image/jpeg',
          'Cache-Control': 'public, max-age=86400',
          'Access-Control-Allow-Origin': '*',
        },
      });
    } catch {
      return new Response(null, { status: 404 });
    }
  }

  if (pathname === '/api/yt-sync/status' && request.method === 'GET') {
    return jsonResponse({
      ...getAuthStatus(env, origin),
      authUrl: buildAuthUrl(env, origin),
    });
  }

  if (pathname === '/api/yt-sync/me' && request.method === 'GET') {
    const auth = request.headers.get('authorization') || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
    const user = await getUserProfile(token);
    if (!user) return jsonResponse({ ok: false, error: 'Token hết hạn hoặc chưa đăng nhập' }, 401);
    return jsonResponse({ ok: true, user });
  }

  if (pathname === '/api/yt-sync/callback' && request.method === 'GET') {
    const code = url.searchParams.get('code');
    if (!code) {
      return new Response('<h3>Thiếu mã OAuth code từ Google.</h3>', {
        status: 400,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      });
    }
    try {
      const tokens = await exchangeCodeForToken(code, env, origin);
      const user = await getUserProfile(tokens.access_token || '');
      const html = `
        <!doctype html>
        <html><body style="background:#09090b;color:#fff;font-family:sans-serif;padding:24px;">
          <h2 style="color:#e60012;">PHANTOM VINYL — Đăng nhập Gmail thành công!</h2>
          <p>Xin chào <b>${user?.email || 'bạn'}</b>. Đang đồng bộ về ứng dụng...</p>
          <script>
            if (window.opener) {
              window.opener.postMessage({
                type: 'YT_OAUTH_TOKEN',
                accessToken: ${JSON.stringify(tokens.access_token || '')},
                user: ${JSON.stringify(user)}
              }, '*');
              setTimeout(() => window.close(), 500);
            }
          </script>
        </body></html>
      `;
      return new Response(html, {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      });
    } catch (err) {
      return new Response(`<pre>OAuth error: ${err.message}</pre>`, {
        status: 500,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      });
    }
  }

  if (pathname === '/api/yt-sync/save-album' && request.method === 'POST') {
    try {
      const body = await request.json();
      const result = await saveAlbumToYouTubeMusic(body);
      return jsonResponse(result);
    } catch (err) {
      return jsonResponse({ ok: false, error: err.message }, 400);
    }
  }

  if (pathname === '/api/yt-sync/playlists' && request.method === 'GET') {
    const auth = request.headers.get('authorization') || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
    try {
      const [playlists, channel] = await Promise.all([
        listUserPlaylists(token),
        getConnectedChannel(token),
      ]);
      return jsonResponse({ ok: true, playlists, channel });
    } catch (err) {
      return jsonResponse({ ok: false, error: err.message }, 400);
    }
  }

  if (pathname === '/api/yt-sync/import-playlist' && request.method === 'POST') {
    try {
      const body = await request.json();
      const album = await importPlaylistAsAlbum(body);
      return jsonResponse({ ok: true, album });
    } catch (err) {
      return jsonResponse({ ok: false, error: err.message }, 400);
    }
  }

  return jsonResponse({ error: 'Not found' }, 404);
}
