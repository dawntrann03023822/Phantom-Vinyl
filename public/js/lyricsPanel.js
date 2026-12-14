import { playerState, getActiveTrack } from './store.js';

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const lyricsCache = new Map();
let activeFetchId = '';
let lastRenderedVid = '';
let lastActiveTimedIdx = -1;

export async function fetchLyricsForTrack(track, onUpdate) {
  const vid = track?.videoId;
  if (!vid) return;
  if (lyricsCache.has(vid) || activeFetchId === vid) return;

  activeFetchId = vid;
  try {
    const res = await fetch(`/api/lyrics/${encodeURIComponent(vid)}`);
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
          <div class="text-xs font-mono text-zinc-400">Đang tải lời bài hát từ YouTube Music...</div>
        </div>
      `;
    } else if (entry.timed.length > 0) {
      bodyHtml = `
        <div class="lyrics-scroll-box space-y-2.5 pr-2">
          ${entry.timed
            .map(
              (line, i) => `
              <div data-lyric-idx="${i}" class="lyric-line text-sm sm:text-base leading-relaxed transition-all duration-300 text-zinc-400">
                ${escapeHtml(line.text)}
              </div>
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
          <p class="text-xs text-zinc-400">YouTube Music chưa cung cấp lyrics cho bản thu "${escapeHtml(track.title)}".</p>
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

        <div class="pt-2 border-t border-white/10 text-[10px] font-mono text-zinc-500 flex items-center justify-between shrink-0">
          <span>${escapeHtml(entry?.source || 'YouTube Music Lyrics')}</span>
          <span class="text-[var(--accent)] font-bold">${entry?.timed?.length ? 'SYNCED LYRICS' : 'LYRICS'}</span>
        </div>
      </div>
    `;

    targets.forEach((el) => {
      el.innerHTML = markup;
    });
  }

  // Highlight active synced line if timed lyrics exist
  if (entry?.timed?.length) {
    const ms = (playerState.currentTime || 0) * 1000;
    let activeIdx = -1;
    for (let i = 0; i < entry.timed.length; i++) {
      if (ms >= entry.timed[i].startMs) activeIdx = i;
      else break;
    }
    if (activeIdx !== lastActiveTimedIdx) {
      lastActiveTimedIdx = activeIdx;
      targets.forEach((el) => {
        el.querySelectorAll('[data-lyric-idx]').forEach((node) => {
          const i = Number(node.getAttribute('data-lyric-idx'));
          const isCur = i === activeIdx;
          node.classList.toggle('text-white', isCur);
          node.classList.toggle('font-black', isCur);
          node.classList.toggle('scale-[1.03]', isCur);
          node.classList.toggle('text-[var(--accent)]', false);
          node.classList.toggle('text-zinc-400', !isCur);
          if (isCur) {
            node.style.textShadow = '2px 2px 0 #e60012';
            node.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
          } else {
            node.style.textShadow = 'none';
          }
        });
      });
    }
  }
}
