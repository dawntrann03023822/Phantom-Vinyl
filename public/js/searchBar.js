import {
  libraryState,
  addOrSelectAlbumOnShelf,
  stageTrackForCustomVinyl,
} from './store.js';
import { triggerMountAlbum } from './radialShelf.js';
import { triggerMascotReaction } from './kasumiMascot.js';

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function initSearchBar(rootEl, { onNotify, onSearchingChange } = {}) {
  if (!rootEl) return;

  rootEl.innerHTML = `
    <div class="flex items-center bg-black/75 p5-cut-btn px-3.5 py-1.5">
      <span class="text-[var(--accent)] font-black mr-2 text-sm">⌕</span>
      <input
        id="ytSearchInput"
        type="text"
        placeholder="Tìm bài hát → Đề xuất Album Vinyl trước..."
        class="w-full bg-transparent text-xs sm:text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none"
      />
      <button id="ytClearSearch" class="hidden text-xs font-black text-[var(--accent)] ml-2">✕</button>
    </div>

    <div id="ytSearchDropdown" class="hidden absolute left-0 right-0 mt-2 bg-[var(--bg-panel)]/95 p-3.5 shadow-2xl z-50 max-h-[75vh] overflow-y-auto p5-hard-shadow">
      <div class="flex items-center justify-between text-[11px] font-black uppercase tracking-widest text-[var(--accent)] mb-2">
        <span>💿 ALBUM VINYL CHỨA BÀI HÁT (ƯU TIÊN)</span>
        <span id="ytSearchStatus" class="text-[var(--ink-muted)] font-mono">YT MUSIC</span>
      </div>
      <div id="ytSearchAlbums" class="space-y-2 mb-3"></div>

      <div class="border-t border-white/15 pt-2.5">
        <div class="text-[11px] font-black uppercase tracking-widest text-[var(--ink-muted)] mb-1.5">
          🎵 BÀI HÁT ĐƠN LẺ (CÓ THỂ ÉP VÀO ĐĨA CUSTOM)
        </div>
        <div id="ytSearchSingles" class="space-y-1.5"></div>
      </div>
    </div>
  `;

  const input = rootEl.querySelector('#ytSearchInput');
  const clearBtn = rootEl.querySelector('#ytClearSearch');
  const dropdown = rootEl.querySelector('#ytSearchDropdown');
  const statusEl = rootEl.querySelector('#ytSearchStatus');
  const albumsEl = rootEl.querySelector('#ytSearchAlbums');
  const singlesEl = rootEl.querySelector('#ytSearchSingles');

  let debounceTimer = null;
  let lastAlbums = [];
  let lastSingles = [];

  function localFallbackSearch(q) {
    const lower = q.toLowerCase();
    const albums = [];
    const singles = [];
    for (const alb of libraryState.albums) {
      let albMatch =
        alb.title.toLowerCase().includes(lower) || alb.artist.toLowerCase().includes(lower);
      for (const t of alb.tracks) {
        if (t.title.toLowerCase().includes(lower)) {
          albMatch = true;
          singles.push({ ...t, coverUrl: t.coverUrl || alb.coverUrl, localAlbum: alb });
        }
      }
      if (albMatch) {
        albums.push({
          id: alb.id,
          browseId: alb.browseId || '',
          localAlbum: alb,
          title: alb.title,
          artist: alb.artist,
          year: alb.year,
          coverUrl: alb.coverUrl,
        });
      }
    }
    return { albums, singles };
  }

  function renderResults(albums, singles) {
    lastAlbums = albums;
    lastSingles = singles;

    albumsEl.innerHTML = albums.length
      ? albums
          .map((alb, idx) => {
            const img = alb.coverUrl ? `/api/img-proxy?url=${encodeURIComponent(alb.coverUrl)}` : '';
            return `
              <button data-pick-album="${idx}" class="w-full text-left flex items-center gap-3 p-2 bg-black/60 hover:bg-[var(--accent)] hover:text-black transition group">
                <div class="w-10 h-10 shrink-0 bg-zinc-900 overflow-hidden flex items-center justify-center font-black text-[10px]">
                  ${img ? `<img src="${escapeHtml(img)}" alt="" class="w-full h-full object-cover" onerror="this.remove()" />` : 'LP'}
                </div>
                <div class="min-w-0 flex-1">
                  <div class="text-xs font-black truncate">${escapeHtml(alb.title)}</div>
                  <div class="text-[11px] opacity-75 font-mono truncate">
                    ${escapeHtml(alb.artist)}${alb.matchedTrack ? ` · Có bài "${escapeHtml(alb.matchedTrack)}"` : ''}
                  </div>
                </div>
                <span class="text-[10px] font-black px-2 py-0.5 bg-white/10 group-hover:bg-black group-hover:text-white">GẮN ĐĨA</span>
              </button>
            `;
          })
          .join('')
      : '<div class="text-xs text-[var(--ink-muted)] italic">Chưa thấy album khớp.</div>';

    singlesEl.innerHTML = singles.length
      ? singles
          .map(
            (tr, idx) => `
            <div class="flex items-center justify-between gap-2 px-2 py-1.5 bg-black/40 hover:bg-white/10 transition">
              <button data-play-single="${idx}" class="flex-1 text-left min-w-0 text-xs hover:text-[var(--accent)] transition">
                <span class="font-bold truncate block">♫ ${escapeHtml(tr.title)}</span>
                <span class="text-[11px] text-[var(--ink-muted)] font-mono truncate block">${escapeHtml(tr.artist)} · ${escapeHtml(tr.duration || '3:30')}</span>
              </button>
              <button data-stage-single="${idx}" class="shrink-0 text-[10px] font-black px-2 py-1 bg-white/10 hover:bg-[var(--accent)] hover:text-black transition">
                + Ép đĩa
              </button>
            </div>
          `
          )
          .join('')
      : '<div class="text-xs text-[var(--ink-muted)] italic">Không có bài đơn khớp.</div>';

    // Bind Album Pick
    albumsEl.querySelectorAll('[data-pick-album]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const idx = Number(btn.getAttribute('data-pick-album'));
        const item = lastAlbums[idx];
        if (!item) return;

        dropdown.classList.add('hidden');
        if (item.localAlbum) {
          addOrSelectAlbumOnShelf(item.localAlbum);
          triggerMountAlbum(item.localAlbum, 0);
          return;
        }
        try {
          statusEl.textContent = 'ĐANG TẢI ALBUM...';
          const res = await fetch(`/api/album/${encodeURIComponent(item.browseId)}`);
          const fullAlbum = await res.json();
          if (fullAlbum?.tracks?.length) {
            const added = addOrSelectAlbumOnShelf(fullAlbum);
            triggerMountAlbum(added, 0);
          } else {
            onNotify?.('Album này hiện chưa lấy được danh sách bài từ YouTube Music.');
          }
        } catch {
          onNotify?.('Không tải được chi tiết album từ YouTube Music.');
        }
      });
    });

    // Bind Single Play
    singlesEl.querySelectorAll('[data-play-single]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-play-single'));
        const tr = lastSingles[idx];
        if (!tr) return;
        dropdown.classList.add('hidden');
        if (tr.localAlbum) {
          const tIdx = tr.localAlbum.tracks.findIndex((x) => x.videoId === tr.videoId);
          addOrSelectAlbumOnShelf(tr.localAlbum);
          triggerMountAlbum(tr.localAlbum, Math.max(0, tIdx));
          return;
        }
        const singleVinyl = {
          id: `single-${tr.videoId}`,
          title: tr.albumTitle || tr.title,
          artist: tr.artist,
          year: 'SINGLE',
          genre: 'YT SINGLE 45RPM',
          coverUrl: tr.coverUrl,
          accentGradient: 'linear-gradient(135deg, #e60012 0%, #111114 70%)',
          vinylColor: 'classic-black',
          isCustom: false,
          tracks: [tr],
        };
        const added = addOrSelectAlbumOnShelf(singleVinyl);
        triggerMountAlbum(added, 0);
      });
    });

    // Bind Stage to Custom Vinyl
    singlesEl.querySelectorAll('[data-stage-single]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const idx = Number(btn.getAttribute('data-stage-single'));
        const tr = lastSingles[idx];
        if (!tr) return;
        stageTrackForCustomVinyl(tr);
        btn.textContent = '✓ Đã thêm';
        onNotify?.(`Đã thêm "${tr.title}" vào danh sách ép Đĩa Custom!`);
      });
    });
  }

  async function runSearch(q) {
    statusEl.textContent = 'ĐANG TÌM...';
    onSearchingChange?.(true);
    const local = localFallbackSearch(q);
    renderResults(local.albums, local.singles);

    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      const mergedAlbums = [...(data.albums || [])];
      for (const la of local.albums) {
        if (!mergedAlbums.some((a) => a.title.toLowerCase() === la.title.toLowerCase())) {
          mergedAlbums.push(la);
        }
      }
      const mergedSingles = [...(data.singles || [])];
      for (const ls of local.singles) {
        if (!mergedSingles.some((s) => s.videoId === ls.videoId)) {
          mergedSingles.push(ls);
        }
      }
      statusEl.textContent = data.offlineFallback ? 'LOCAL KỆ ĐĨA' : 'YT MUSIC LIVE';
      renderResults(mergedAlbums, mergedSingles);
      if (mergedAlbums.length === 0 && mergedSingles.length === 0) {
        triggerMascotReaction('confused', 3000, `"Ủa? Sumi tìm không thấy bài <b>${escapeHtml(q)}</b> rồi Senpai ơi... thử từ khóa khác nha! ?"`);
      }
    } catch {
      statusEl.textContent = 'LOCAL KỆ ĐĨA';
      if (local.albums.length === 0 && local.singles.length === 0) {
        triggerMascotReaction('confused', 3000);
      }
    } finally {
      onSearchingChange?.(false);
    }
  }

  input.addEventListener('input', (e) => {
    const q = e.target.value.trim();
    if (!q) {
      dropdown.classList.add('hidden');
      clearBtn.classList.add('hidden');
      return;
    }
    clearBtn.classList.remove('hidden');
    dropdown.classList.remove('hidden');

    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => runSearch(q), 340);
  });

  clearBtn.addEventListener('click', () => {
    input.value = '';
    dropdown.classList.add('hidden');
    clearBtn.classList.add('hidden');
  });

  document.addEventListener('click', (e) => {
    if (!rootEl.contains(e.target)) {
      dropdown.classList.add('hidden');
    }
  });
}
