import { playerState, getActiveTrack } from './store.js';
import { seekAudio } from './ytAudio.js';

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const lyricsCache = new Map();
const LYRIC_OFFSET_KEY = 'phantom_lyrics_offset_v1';
let activeFetchId = '';
let lastRenderedVid = '';
let lastActiveTimedIdx = -1;

function loadOffsetMap() {
  try {
    return JSON.parse(localStorage.getItem(LYRIC_OFFSET_KEY) || '{}') || {};
  } catch {
    return {};
  }
}

function getTrackDelayMs(vid) {
  if (!vid) return 0;
  return Number(loadOffsetMap()[vid] || 0);
}

function setTrackDelayMs(vid, ms) {
  if (!vid) return;
  const map = loadOffsetMap();
  if (ms === 0) delete map[vid];
  else map[vid] = ms;
  try {
    localStorage.setItem(LYRIC_OFFSET_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

function parseDurationStr(str = '') {
  const parts = String(str || '').trim().split(':').map(Number);
  if (parts.some((n) => Number.isNaN(n))) return 0;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 0;
}

export async function fetchLyricsForTrack(track, onUpdate) {
  const vid = track?.videoId;
  if (!vid) return;
  if (lyricsCache.has(vid) || activeFetchId === vid) return;

  activeFetchId = vid;
  try {
    const params = new URLSearchParams();
    const title = track?.title || '';
    const artist = track?.artist || playerState.activeAlbum?.artist || '';
    const duration = Math.round(playerState.duration || track?.durationSec || parseDurationStr(track?.duration) || 0);
    if (title) params.set('title', title);
    if (artist) params.set('artist', artist);
    if (duration > 0) params.set('duration', String(duration));

    const qs = params.toString();
    const res = await fetch(`/api/lyrics/${encodeURIComponent(vid)}${qs ? `?${qs}` : ''}`);
    const data = await res.json();
    lyricsCache.set(vid, {
      lyrics: data.lyrics || '',
      source: data.source || '',
      timed: Array.isArray(data.timed) ? data.timed : [],
      loading: false,
    });
  } catch {
    lyricsCache.set(vid, { lyrics: '', source: '', timed: [], loading: false });
  } finally {
    if (activeFetchId === vid) activeFetchId = '';
    onUpdate?.();
  }
}

export function renderLyricsInto(containers) {
  const track = getActiveTrack();
  const album = playerState.activeAlbum;
  const targets = containers.filter(Boolean);
  if (targets.length === 0) return;

  if (!track) {
    targets.forEach((el) => {
      el.innerHTML = '<div class="text-xs text-zinc-400 italic py-6 text-center">Chọn một đĩa nhạc để xem lời bài hát.</div>';
    });
    return;
  }

  const vid = track.videoId;
  const entry = lyricsCache.get(vid);
  if (!entry && activeFetchId !== vid) {
    fetchLyricsForTrack(track, () => renderLyricsInto(targets));
  }

  // Build HTML only when track or lyrics entry changes
  const sig = `${vid}:${entry ? 'loaded' : 'loading'}`;
  if (lastRenderedVid !== sig) {
    lastRenderedVid = sig;
    lastActiveTimedIdx = -1;

    let bodyHtml = '';
    if (!entry) {
      bodyHtml = `
        <div class="py-12 text-center space-y-2">
          <div class="inline-block w-6 h-6 border-2 border-[var(--accent)] border-t-transparent rounded-full animate-spin"></div>
          <div class="text-xs font-mono text-zinc-400">Đang tải lời bài hát đồng bộ...</div>
        </div>
      `;
    } else if (entry.timed.length > 0) {
      bodyHtml = `
        <div class="lyrics-scroll-box space-y-2 pr-2 py-4">
          ${entry.timed
            .map(
              (line, i) => `
              <button
                type="button"
                data-lyric-idx="${i}"
                data-start-ms="${line.startMs}"
                class="lyric-line w-full text-left block cursor-pointer text-sm sm:text-base leading-relaxed transition-all duration-200 text-zinc-400 hover:text-zinc-200 pl-2 border-l-4 border-transparent py-1 rounded-r-xs"
              >
                ${escapeHtml(line.text)}
              </button>
            `
            )
            .join('')}
        </div>
      `;
    } else if (entry.lyrics) {
      const lines = entry.lyrics.split(/\r?\n/);
      bodyHtml = `
        <div class="lyrics-scroll-box space-y-2 pr-2">
          ${lines
            .map((line) =>
              line.trim()
                ? `<p class="text-sm leading-relaxed text-zinc-200">${escapeHtml(line)}</p>`
                : '<div class="h-2"></div>'
            )
            .join('')}
        </div>
      `;
    } else {
      bodyHtml = `
        <div class="py-10 text-center space-y-2">
          <div class="font-display-p5 text-lg text-zinc-300">CHƯA CÓ LỜI BÀI HÁT</div>
          <p class="text-xs text-zinc-400">Chưa tìm thấy lyrics cho bản thu "${escapeHtml(track.title)}".</p>
        </div>
      `;
    }

    const markup = `
      <div class="flex flex-col h-full justify-between">
        <div class="pb-3 border-b border-white/10 shrink-0">
          <div class="text-[11px] font-black uppercase tracking-widest text-[var(--accent)]">
            LYRICS // PERSONA STAGE
          </div>
          <h3 class="font-display-p5 text-xl sm:text-2xl italic text-white truncate mt-0.5">
            ${escapeHtml(track.title)}
          </h3>
          <p class="text-xs font-mono text-zinc-400 truncate">
            ${escapeHtml(track.artist || album?.artist || '')}
          </p>
        </div>

        <div class="flex-1 overflow-y-auto my-3 max-h-[380px] sm:max-h-[430px] lyrics-scroll-host">
          ${bodyHtml}
        </div>

        <div class="pt-2 border-t border-white/10 text-[10px] font-mono text-zinc-500 space-y-1.5 shrink-0">
          <div class="flex items-center justify-between">
            <span>${escapeHtml(entry?.source || 'Lyrics')}</span>
            <span class="text-[var(--accent)] font-bold">${entry?.timed?.length ? 'SYNCED LYRICS • BẤM ĐỂ TUA' : 'LYRICS'}</span>
          </div>
          ${
            entry?.timed?.length
              ? `
                <div class="flex items-center justify-between gap-1 bg-black/50 px-2 py-1 rounded-xs">
                  <span class="text-zinc-400">Khớp nhịp: <b class="text-white" data-offset-label>${(getTrackDelayMs(vid) / 1000).toFixed(1)}s</b></span>
                  <div class="flex items-center gap-1">
                    <button type="button" data-lyric-shift="-2000" class="px-1.5 py-0.5 bg-white/10 hover:bg-[var(--accent)] text-white font-bold cursor-pointer">-2s</button>
                    <button type="button" data-lyric-shift="-500" class="px-1.5 py-0.5 bg-white/10 hover:bg-[var(--accent)] text-white font-bold cursor-pointer">-0.5s</button>
                    <button type="button" data-lyric-shift="0" class="px-1.5 py-0.5 bg-white/10 hover:bg-white hover:text-black text-zinc-300 font-bold cursor-pointer">0s</button>
                    <button type="button" data-lyric-shift="500" class="px-1.5 py-0.5 bg-white/10 hover:bg-[var(--accent)] text-white font-bold cursor-pointer">+0.5s</button>
                    <button type="button" data-lyric-shift="2000" class="px-1.5 py-0.5 bg-white/10 hover:bg-[var(--accent)] text-white font-bold cursor-pointer">+2s</button>
                  </div>
                </div>
              `
              : ''
          }
        </div>
      </div>
    `;

    targets.forEach((el) => {
      el.innerHTML = markup;
      el.querySelectorAll('[data-start-ms]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const startMs = Number(btn.getAttribute('data-start-ms'));
          if (Number.isFinite(startMs)) {
            seekAudio((startMs + getTrackDelayMs(vid)) / 1000);
          }
        });
      });
      el.querySelectorAll('[data-lyric-shift]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const delta = Number(btn.getAttribute('data-lyric-shift'));
          const next = delta === 0 ? 0 : getTrackDelayMs(vid) + delta;
          setTrackDelayMs(vid, next);
          lastActiveTimedIdx = -1;
          targets.forEach((tEl) => {
            const lbl = tEl.querySelector('[data-offset-label]');
            if (lbl) lbl.textContent = `${next > 0 ? '+' : ''}${(next / 1000).toFixed(1)}s`;
          });
          renderLyricsInto(targets);
        });
      });
    });
  }

  // Highlight active synced line if timed lyrics exist
  if (entry?.timed?.length) {
    const ms = (playerState.currentTime || 0) * 1000 - getTrackDelayMs(vid);
    let activeIdx = -1;
    for (let i = 0; i < entry.timed.length; i++) {
      if (ms >= entry.timed[i].startMs) activeIdx = i;
      else break;
    }
    if (activeIdx !== lastActiveTimedIdx) {
      lastActiveTimedIdx = activeIdx;
      targets.forEach((el) => {
        const scrollHost = el.querySelector('.lyrics-scroll-host');
        let activeNode = null;
        el.querySelectorAll('[data-lyric-idx]').forEach((node) => {
          const i = Number(node.getAttribute('data-lyric-idx'));
          const isCur = i === activeIdx;
          const isPast = activeIdx >= 0 && i < activeIdx;

          node.classList.toggle('text-white', isCur);
          node.classList.toggle('font-black', isCur);
          node.classList.toggle('text-base', isCur);
          node.classList.toggle('sm:text-lg', isCur);
          node.classList.toggle('pl-3', isCur);
          node.classList.toggle('border-[var(--accent)]', isCur);
          node.classList.toggle('bg-[var(--accent)]/15', isCur);
          node.classList.toggle('py-1.5', isCur);

          node.classList.toggle('pl-2', !isCur);
          node.classList.toggle('border-transparent', !isCur);
          node.classList.toggle('py-1', !isCur);
          node.classList.toggle('text-zinc-500', isPast);
          node.classList.toggle('text-zinc-400', !isCur && !isPast);

          if (isCur) {
            node.style.textShadow = '2px 2px 0 #e60012';
            activeNode = node;
          } else {
            node.style.textShadow = 'none';
          }
        });

        // Smooth-center inside the lyrics box itself (never hijack outer page scroll)
        if (activeNode && scrollHost && scrollHost.clientHeight > 0) {
          const targetTop =
            activeNode.offsetTop - scrollHost.offsetTop - scrollHost.clientHeight / 2 + activeNode.clientHeight / 2;
          scrollHost.scrollTo({
            top: Math.max(0, targetTop),
            behavior: 'smooth',
          });
        }
      });
    }
  }
}
