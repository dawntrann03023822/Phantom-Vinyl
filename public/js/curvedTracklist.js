import { playerState, selectTrack } from './store.js';

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderCurvedTracklist(rootEl) {
  if (!rootEl) return;
  const album = playerState.activeAlbum;
  if (!album) {
    rootEl.innerHTML = '';
    return;
  }

  const coverSrc = album.coverUrl ? `/api/img-proxy?url=${encodeURIComponent(album.coverUrl)}` : '';
  const activeIdx = playerState.currentTrackIndex;

  rootEl.innerHTML = `
    <div>
      <!-- Album Side Header -->
      <div class="flex items-start justify-between gap-3 pb-3">
        <div class="min-w-0">
          <div class="text-[11px] font-black uppercase tracking-widest text-[var(--accent)]">
            SIDE A // TRACK COMMAND
          </div>
          <h2 class="font-display-p5 text-2xl sm:text-3xl italic tracking-wide text-[var(--ink)] truncate mt-0.5">
            ${escapeHtml(album.title)}
          </h2>
          <p class="text-xs font-mono text-[var(--ink-muted)] truncate">
            ${escapeHtml(album.artist)} · ${escapeHtml(album.year || 'LP')} · ${album.tracks.length} TRACKS
          </p>
        </div>

        <div class="w-14 h-14 shrink-0 relative overflow-hidden flex items-center justify-center shadow-lg"
             style="background: ${album.accentGradient || '#e60012'}">
          ${coverSrc ? `<img src="${escapeHtml(coverSrc)}" alt="" class="w-full h-full object-cover" onerror="this.remove()" />` : '<span class="font-black text-xs">LP</span>'}
        </div>
      </div>

      <!-- Atlus / Persona Curved Cascading Menu Tracklist -->
      <div class="mt-4 mb-2 max-h-[370px] overflow-y-auto overflow-x-hidden pr-2 pl-2 py-2 space-y-1.5">
        ${album.tracks
          .map((track, idx) => {
            const isActive = idx === activeIdx;
            const dist = idx - activeIdx;
            // Sweeping curved arc like the Persona 5 / Metaphor command menus!
            const curveX = Math.min(34, Math.pow(Math.abs(dist), 1.35) * 7.5);
            const tiltDeg = isActive ? -3 : Math.max(-5, Math.min(5, dist * 1.4));

            return `
              <button
                data-track-idx="${idx}"
                class="track-curve-item w-full text-left relative flex items-center justify-between gap-3 px-3.5 py-2.5 group focus:outline-none"
                style="transform: translateX(${isActive ? -4 : curveX}px) rotate(${tiltDeg}deg) scale(${isActive ? 1.04 : 1});"
              >
                ${
                  isActive
                    ? `<span class="track-active-ribbon absolute inset-0 bg-[var(--accent)] z-0"></span>`
                    : `<span class="absolute inset-0 bg-black/40 group-hover:bg-white/10 transition z-0" style="clip-path: polygon(1% 0, 100% 4%, 99% 100%, 0 96%);"></span>`
                }

                <div class="relative z-10 flex items-center gap-3 min-w-0">
                  <span class="font-mono text-xs font-black px-1.5 py-0.5 ${
                    isActive
                      ? 'bg-black text-white'
                      : 'bg-white/10 text-[var(--accent)] group-hover:bg-[var(--accent)] group-hover:text-black'
                  } transition">
                    ${String(idx + 1).padStart(2, '0')}
                  </span>

                  <div class="min-w-0">
                    <div class="font-display-p5 uppercase italic leading-tight truncate ${
                      isActive
                        ? 'text-xl sm:text-2xl text-black drop-shadow-[1px_1px_0px_rgba(255,255,255,0.45)]'
                        : 'text-base sm:text-lg text-[var(--ink)] group-hover:text-[var(--accent)]'
                    }">
                      ${escapeHtml(track.title)}
                    </div>
                    ${
                      isActive
                        ? `<div class="text-[11px] font-mono font-bold text-black/80 truncate">${escapeHtml(track.artist || album.artist)}</div>`
                        : ''
                    }
                  </div>
                </div>

                <div class="relative z-10 flex items-center gap-2 shrink-0">
                  ${
                    isActive && playerState.isPlaying
                      ? `<div class="flex items-end gap-0.5 h-4">
                           <span class="eq-bar w-1 bg-black" style="animation-delay:0s"></span>
                           <span class="eq-bar w-1 bg-black" style="animation-delay:0.18s"></span>
                           <span class="eq-bar w-1 bg-black" style="animation-delay:0.35s"></span>
                         </div>`
                      : ''
                  }
                  <span class="font-mono text-xs font-bold ${isActive ? 'text-black' : 'text-[var(--ink-muted)]'}">
                    ${escapeHtml(track.duration || '3:30')}
                  </span>
                </div>
              </button>
            `;
          })
          .join('')}
      </div>
    </div>

    <div class="pt-3 border-t border-white/15 flex items-center justify-between text-[11px] font-mono text-[var(--ink-muted)]">
      <span>★ CHỌN BÀI → KIM ĐĨA TỰ DỊCH VÀO RÃNH</span>
      <span class="text-[var(--accent)] font-bold">YT MUSIC STREAM</span>
    </div>
  `;

  rootEl.querySelectorAll('[data-track-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.getAttribute('data-track-idx'));
      selectTrack(idx);
    });
  });
}
