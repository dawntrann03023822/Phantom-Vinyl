import http from 'node:http';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { searchAlbumFirst, getAlbumDetails, getRelatedTracks, getSeedAlbums, getLyrics } from './ytmusic.mjs';
import {
  getAuthStatus,
  buildAuthUrl,
  exchangeCodeForToken,
  getUserProfile,
  getConnectedChannel,
  saveAlbumToYouTubeMusic,
  listUserPlaylists,
  importPlaylistAsAlbum,
} from './youtubeSync.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');

// Load .env if present
async function loadEnvFile() {
  try {
    const envPath = path.join(ROOT_DIR, '.env');
    const raw = await fs.readFile(envPath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      const val = trimmed.slice(eq + 1).trim();
      if (!(key in process.env)) process.env[key] = val;
    }
  } catch {
    // .env is optional
  }
}

await loadEnvFile();

const PORT = Number(process.env.PORT || 3001);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

const ALLOWED_IMAGE_HOSTS = new Set([
  'i.ytimg.com',
  'img.youtube.com',
  'lh3.googleusercontent.com',
  'yt3.ggpht.com',
  'yt3.googleusercontent.com',
  'music.youtube.com',
]);

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,Authorization',
  });
  res.end(JSON.stringify(data));
}

async function readJsonBody(req) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > 1024 * 1024) throw new Error('Body too large');
    chunks.push(chunk);
  }
  const text = Buffer.concat(chunks).toString('utf8');
  return text ? JSON.parse(text) : {};
}

async function handleApi(req, res, urlObj) {
  const pathname = urlObj.pathname;

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type,Authorization',
    });
    res.end();
    return;
  }

  if (pathname === '/api/health' && req.method === 'GET') {
    return sendJson(res, 200, { ok: true, service: 'phantom-vinyl', node: process.version });
  }

  if (pathname === '/api/search' && req.method === 'GET') {
    const q = urlObj.searchParams.get('q') || '';
    try {
      const result = await searchAlbumFirst(q);
      return sendJson(res, 200, result);
    } catch (err) {
      return sendJson(res, 200, {
        albums: [],
        singles: [],
        offlineFallback: true,
        error: err.message,
      });
    }
  }

  if (pathname === '/api/seed' && req.method === 'GET') {
    try {
      const albums = await getSeedAlbums();
      return sendJson(res, 200, { albums });
    } catch (err) {
      return sendJson(res, 200, { albums: [], error: err.message });
    }
  }

  if (pathname.startsWith('/api/album/') && req.method === 'GET') {
    const browseId = decodeURIComponent(pathname.slice('/api/album/'.length));
    try {
      const album = await getAlbumDetails(browseId);
      return sendJson(res, 200, album);
    } catch (err) {
      return sendJson(res, 502, { error: err.message });
    }
  }

  if (pathname.startsWith('/api/related/') && req.method === 'GET') {
    const videoId = decodeURIComponent(pathname.slice('/api/related/'.length));
    try {
      const tracks = await getRelatedTracks(videoId);
      return sendJson(res, 200, { tracks });
    } catch (err) {
      return sendJson(res, 200, { tracks: [], error: err.message });
    }
  }

  if (pathname.startsWith('/api/lyrics/') && req.method === 'GET') {
    const videoId = decodeURIComponent(pathname.slice('/api/lyrics/'.length));
    const title = urlObj.searchParams.get('title') || '';
    const artist = urlObj.searchParams.get('artist') || '';
    const durationSec = Number(urlObj.searchParams.get('duration') || 0);
    try {
      const data = await getLyrics(videoId, { title, artist, durationSec });
      return sendJson(res, 200, data);
    } catch (err) {
      return sendJson(res, 200, { ok: false, lyrics: '', timed: [], error: err.message });
    }
  }

  if (pathname === '/api/img-proxy' && req.method === 'GET') {
    const rawUrl = urlObj.searchParams.get('url') || '';
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== 'https:' || !ALLOWED_IMAGE_HOSTS.has(parsed.hostname)) {
        return sendJson(res, 403, { error: 'Image host not allowlisted' });
      }
      const imgRes = await fetch(parsed.toString(), {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        signal: AbortSignal.timeout(8000),
      });
      if (!imgRes.ok) {
        res.writeHead(imgRes.status);
        res.end();
        return;
      }
      const contentType = imgRes.headers.get('content-type') || 'image/jpeg';
      const buf = Buffer.from(await imgRes.arrayBuffer());
      res.writeHead(200, {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=86400',
        'Access-Control-Allow-Origin': '*',
      });
      res.end(buf);
    } catch {
      res.writeHead(404);
      res.end();
    }
    return;
  }

  if (pathname === '/api/yt-sync/status' && req.method === 'GET') {
    return sendJson(res, 200, {
      ...getAuthStatus(),
      authUrl: buildAuthUrl(),
    });
  }

  if (pathname === '/api/yt-sync/me' && req.method === 'GET') {
    const auth = req.headers.authorization || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
    const user = await getUserProfile(token);
    if (!user) return sendJson(res, 401, { ok: false, error: 'Token hết hạn hoặc chưa đăng nhập' });
    return sendJson(res, 200, { ok: true, user });
  }

  if (pathname === '/api/yt-sync/callback' && req.method === 'GET') {
    const code = urlObj.searchParams.get('code');
    if (!code) {
      res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end('<h3>Thiếu mã OAuth code từ Google.</h3>');
      return;
    }
    try {
      const tokens = await exchangeCodeForToken(code);
      const user = await getUserProfile(tokens.access_token || '');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(`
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
      `);
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(`<pre>OAuth error: ${err.message}</pre>`);
    }
    return;
  }

  if (pathname === '/api/yt-sync/save-album' && req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      const result = await saveAlbumToYouTubeMusic(body);
      return sendJson(res, 200, result);
    } catch (err) {
      return sendJson(res, 400, { ok: false, error: err.message });
    }
  }

  if (pathname === '/api/yt-sync/playlists' && req.method === 'GET') {
    const auth = req.headers.authorization || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
    try {
      const [playlists, channel] = await Promise.all([
        listUserPlaylists(token),
        getConnectedChannel(token),
      ]);
      return sendJson(res, 200, { ok: true, playlists, channel });
    } catch (err) {
      return sendJson(res, 400, { ok: false, error: err.message });
    }
  }

  if (pathname === '/api/yt-sync/import-playlist' && req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      const album = await importPlaylistAsAlbum(body);
      return sendJson(res, 200, { ok: true, album });
    } catch (err) {
      return sendJson(res, 400, { ok: false, error: err.message });
    }
  }

  sendJson(res, 404, { error: 'Not found' });
}

async function handleStatic(req, res, urlObj) {
  let reqPath = decodeURIComponent(urlObj.pathname);
  if (reqPath === '/') reqPath = '/index.html';

  const safePath = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, '');
  const filePath = path.join(PUBLIC_DIR, safePath);

  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  try {
    const stat = await fs.stat(filePath);
    if (stat.isDirectory()) {
      const indexFile = path.join(filePath, 'index.html');
      const data = await fs.readFile(indexFile);
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(data);
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const mime = MIME_TYPES[ext] || 'application/octet-stream';
    const data = await fs.readFile(filePath);
    res.writeHead(200, { 'Content-Type': mime });
    res.end(data);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
  }
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  if (urlObj.pathname.startsWith('/api/')) {
    await handleApi(req, res, urlObj);
  } else {
    await handleStatic(req, res, urlObj);
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`PHANTOM VINYL server running at http://localhost:${PORT}`);
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        console.log(`  Mobile (same Wi-Fi): http://${net.address}:${PORT}`);
      }
    }
  }
});
