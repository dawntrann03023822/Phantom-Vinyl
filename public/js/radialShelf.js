import {
  libraryState,
  themeState,
  getFilteredShelfAlbums,
  setShelfFilter,
  setShelfCenterIdx,
  mountAndPlayAlbum,
  toggleSaveAlbum,
} from './store.js';
import { playNeedleDropSfx, unlockNeedleAudio } from './needleSfx.js';
import { unlockYouTubeForMobile } from './ytAudio.js';

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function coverProxy(url) {
  return url ? `/api/img-proxy?url=${encodeURIComponent(url)}` : '';
}

export function triggerMountAlbum(album, trackIndex = 0) {
  if (!album) return;
  // Align viewport to top BEFORE mounting so the turntable & flying disc align 100% cleanly
  if (window.scrollY > 0 || window.scrollX > 0) {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }

  // Unlock Web Audio + YouTube IFrame synchronously inside user gesture for iOS Safari / Android Chrome!
  unlockNeedleAudio();
  const isTouchMobile = window.innerWidth < 768 || 'ontouchstart' in window;
  if (isTouchMobile && album.tracks?.[trackIndex]?.videoId) {
    unlockYouTubeForMobile(album.tracks[trackIndex].videoId);
  }
  const layer = document.getElementById('discTransitionLayer');
  const art = document.getElementById('flyingDiscArt');
  const rollingDisc = document.getElementById('flyingDiscVisual');
  const wipeLayer = document.getElementById('p5BgWipeLayer');
  const wipeTrack = document.getElementById('p5BgWipeTrack');

  // 1. Trigger Persona 5 full-cycle diagonal background wipe (Black Starburst -> Red -> Black Starburst)
  if (wipeLayer && wipeTrack) {
    wipeTrack.classList.remove('is-wiping');
    void wipeTrack.offsetWidth;
    wipeLayer.classList.remove('hidden');
    requestAnimationFrame(() => {
      wipeTrack.classList.add('is-wiping');
    });
    setTimeout(() => {
      wipeLayer.classList.add('hidden');
      wipeTrack.classList.remove('is-wiping');
    }, 1070);
  }

  // 2. Roll crisp vinyl disc right -> measure exact #vinyl2dDisc rect -> land dead-center on platter!
  if (layer && art && rollingDisc) {
    const coverSrc = coverProxy(album.coverUrl);
    art.style.background = album.accentGradient || 'linear-gradient(135deg, #e60012, #111)';
    art.innerHTML = coverSrc
      ? `<img src="${escapeHtml(coverSrc)}" alt="" class="w-full h-full object-cover" onerror="this.remove()" />`
      : '';

    rollingDisc.classList.add('rolling-disc-anim');
    rollingDisc.getAnimations?.().forEach((a) => a.cancel());
    layer.classList.remove('hidden');

    // Phase 1 (0 -> 525ms): roll out to the right while wipe covers screen
    const phase1 = rollingDisc.animate(
      [
        { transform: 'translate3d(44px, -12px, 0) scale(0.98) rotate(0deg)' },
        { transform: 'translate3d(172px, -16px, 0) scale(1.08) rotate(220deg)' },
      ],
      { duration: 525, easing: 'cubic-bezier(0.32, 0.04, 0.45, 0.94)', fill: 'forwards' }
    );

    // Phase 2 (525 -> 1050ms): playerView is now mounted; measure exact platter center & size!
    setTimeout(() => {
      if (window.scrollY > 0) window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      const targetEl = document.getElementById('vinyl2dDisc');
      let dx = -46;
      let dy = 14;
      let targetScale = 1.26;
      if (targetEl) {
        const rect = targetEl.getBoundingClientRect();
        if (rect.width > 40) {
          dx = rect.left + rect.width / 2 - window.innerWidth / 2;
          dy = rect.top + rect.height / 2 - window.innerHeight / 2;
          targetScale = rect.width / 228;
        }
      }
      phase1.cancel();
      rollingDisc.animate(
        [
          { transform: 'translate3d(172px, -16px, 0) scale(1.08) rotate(220deg)' },
          { transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${targetScale.toFixed(3)}) rotate(540deg)` },
        ],
        { duration: 525, easing: 'cubic-bezier(0.22, 0.61, 0.22, 1)', fill: 'forwards' }
      );
    }, 525);

    setTimeout(() => {
      layer.classList.add('hidden');
      rollingDisc.getAnimations?.().forEach((a) => a.cancel());
    }, 1060);
  }

  mountAndPlayAlbum(album, trackIndex, () => {
    if (themeState.needleSfxEnabled) {
      playNeedleDropSfx();
    }
  });
}

/* ------------------------------------------------------------------ */
/*  Shared-spine shelf geometry                                        */
/* ------------------------------------------------------------------ */

const MAX_VISIBLE_PER_SIDE = 12;

/** Circular offset of album idx relative to the centered one (shelf rotates around the spine). */
function circularOffset(idx, center, total) {
  if (total <= 1) return 0;
  const half = Math.floor(total / 2);
  let o = idx - center;
  o = ((((o + half) % total) + total) % total) - half;
  return o;
}

function computePitch(total) {
  const perSide = Math.max(1, Math.floor(total / 2));
  return Math.max(13, Math.min(44, Math.round(560 / perSide)));
}

/**
 * True shared-spine open-book V-fan geometry:
 * Every leaf's inner edge is clamped right to the central vertical spine at the back (z = -95px),
 * and its free outer edge swings forward toward the viewer like pages of an open book!
 * Outer leaves open slightly wider in angle so every album cover fans out clearly from the SAME spine.
 */
function leafPose(offset) {
  if (offset === 0) {
    return {
      transform: 'translateX(0px) translateZ(175px) rotateY(0deg) translateX(0px)',
      opacity: 1,
      tilt: 0,
    };
  }
  const s = Math.sign(offset);
  const d = Math.min(Math.abs(offset), MAX_VISIBLE_PER_SIDE + 1);
  // Inner edge clamped right at the central spine, fanning cleanly outward past the center cover
  const spineOffset = s * (12 + (d - 1) * 10);
  const depth = -95 - (d - 1) * 7;
  // Angle opens wider as pages fan outward from the spine (48° -> 37° -> 27° -> 18°...)
  const tilt = Math.max(14, 48 - (d - 1) * 10);
  return {
    transform: `translateX(${spineOffset}px) translateZ(${depth}px) rotateY(${-s * tilt}deg) translateX(calc(var(--sleeve) * ${0.5 * s}))`,
    opacity: Math.abs(offset) > MAX_VISIBLE_PER_SIDE ? 0 : 1,
    tilt,
  };
}

function buildStage(stage, albums) {
  stage.innerHTML = `
    <div class="shelf-base"></div>
    <div class="shelf-spine"><i style="top:18px"></i><i style="top:50%"></i><i style="bottom:18px"></i></div>
    ${albums
      .map((album, idx) => {
        const src = coverProxy(album.coverUrl);
        return `
          <div class="vinyl-leaf" data-shelf-idx="${idx}">
            <div class="leaf-disc"></div>
            <div class="leaf-face" style="background: ${album.accentGradient || 'linear-gradient(135deg,#e60012,#111)'}">
              ${src ? `<img src="${escapeHtml(src)}" alt="${escapeHtml(album.title)}" draggable="false" onerror="this.remove()" />` : ''}
              ${!src ? `<div class="leaf-title-fallback">${escapeHtml(album.title)}</div>` : ''}
              <div class="leaf-shade"></div>
            </div>
          </div>`;
      })
      .join('')}
  `;
}

function applyPositions(stage, albums) {
  const total = albums.length;
  const pitch = computePitch(total);
  const center = libraryState.shelfCenterIdx;

  stage.querySelectorAll('.vinyl-leaf').forEach((leaf) => {
    const idx = Number(leaf.dataset.shelfIdx);
    const offset = circularOffset(idx, center, total);
    const pose = leafPose(offset, pitch);
    const prev = leaf.dataset.off === undefined ? offset : Number(leaf.dataset.off);

    // a leaf wrapping around the other side of the spine must not fly across the stage
    const wrapped = Math.abs(offset - prev) > 1;
    if (wrapped) leaf.style.transition = 'none';

    leaf.style.transform = pose.transform;
    leaf.style.opacity = String(pose.opacity);
    leaf.style.pointerEvents = pose.opacity === 0 ? 'none' : 'auto';
    leaf.style.zIndex = String(100 - Math.abs(offset));
    leaf.classList.toggle('is-center', offset === 0);
    leaf.dataset.off = String(offset);

    const side = Math.sign(offset);
    if (side !== 0) {
      const visibleStrip = Math.min(0.9, pitch / (230 * Math.cos((pose.tilt * Math.PI) / 180)));
      leaf.style.setProperty('--shade-dir', side > 0 ? 'to right' : 'to left');
      leaf.style.setProperty('--strip', `${Math.round(visibleStrip * 100)}%`);
    }

    if (wrapped) {
      void leaf.offsetWidth;
      leaf.style.transition = '';
    }
  });
}

function renderHeader(headerEl, albums) {
  const filterBtn = (id, label) => {
    const active = libraryState.shelfFilter === id;
    return `
      <button data-shelf-filter="${id}" class="px-4 py-1.5 text-xs font-black uppercase tracking-wider transition p5-cut-btn ${
        active ? 'bg-[var(--accent)] text-black' : 'bg-black/60 text-[var(--ink-muted)] hover:text-white'
      }">${label}</button>`;
  };

  headerEl.innerHTML = `
    <div>
      <div class="flex items-center gap-3 flex-wrap">
        <span class="p5-cut bg-[var(--accent)] text-black font-display-p5 text-sm sm:text-base px-3 py-0.5 italic">PHANTOM VINYL ARCHIVE</span>
        <span class="text-xs font-mono text-[var(--ink-muted)]">${albums.length} ALBUM · KÉO / LĂN CHUỘT / ← → ĐỂ XOAY QUANH TRỤC</span>
      </div>
    </div>
    <div class="flex items-center gap-2 flex-wrap">
      ${filterBtn('all', `Tất cả (${libraryState.albums.length})`)}
      ${filterBtn('saved', `Đã lưu (${libraryState.savedIds.length})`)}
      ${filterBtn('custom', `Custom (${libraryState.albums.filter((a) => a.isCustom).length})`)}
    </div>
  `;
  headerEl.querySelectorAll('[data-shelf-filter]').forEach((btn) => {
    btn.addEventListener('click', () => setShelfFilter(btn.getAttribute('data-shelf-filter')));
  });
}

function renderInfo(infoEl, albums) {
  const centerAlbum = albums[libraryState.shelfCenterIdx] || null;
  if (!centerAlbum) {
    infoEl.innerHTML = `
      <div class="text-center py-6">
        <div class="font-display-p5 text-2xl text-[var(--accent)]">CHƯA CÓ ĐĨA TRONG MỤC NÀY</div>
        <p class="text-xs text-[var(--ink-muted)] mt-1">Tìm album trên YouTube Music hoặc tự ép một đĩa Custom Vinyl.</p>
      </div>`;
    return;
  }
  const isSaved = libraryState.savedIds.includes(centerAlbum.id);

  infoEl.innerHTML = `
    <div class="flex flex-col items-center text-center">
      <div class="flex items-center justify-center gap-3 sm:gap-6">
        <button id="btnShelfPrev" class="shelf-arrow" aria-label="Trước">❮</button>
        <div class="shelf-plaque max-w-[70vw]">
          <h1 class="font-display-p5 text-2xl sm:text-4xl italic tracking-wide text-[var(--ink)] truncate">${escapeHtml(centerAlbum.title)}</h1>
          <div class="text-xs sm:text-sm font-mono text-[var(--ink-muted)] uppercase truncate">
            ${escapeHtml(centerAlbum.artist)} · ${escapeHtml(centerAlbum.year || 'LP')} · ${centerAlbum.tracks.length} BÀI
          </div>
        </div>
        <button id="btnShelfNext" class="shelf-arrow" aria-label="Sau">❯</button>
      </div>

      <div class="mt-5 flex flex-wrap items-center justify-center gap-3">
        <button id="btnMountCenterVinyl" class="p5-cut-btn bg-[var(--accent)] text-black font-display-p5 text-lg px-8 py-2.5 tracking-wider italic hover:brightness-110 active:scale-95 transition">
          ▶ RÚT ĐĨA &amp; PHÁT
        </button>
        <button id="btnShelfSaveCenter" class="p5-cut-btn bg-black/70 px-5 py-2.5 text-xs font-black hover:text-[var(--accent)] transition">
          ${isSaved ? '♥ ĐÃ LƯU TRÊN KỆ' : '♡ LƯU VÀO KỆ'}
        </button>
      </div>
    </div>
  `;

  infoEl.querySelector('#btnShelfPrev').addEventListener('click', () => setShelfCenterIdx(libraryState.shelfCenterIdx - 1));
  infoEl.querySelector('#btnShelfNext').addEventListener('click', () => setShelfCenterIdx(libraryState.shelfCenterIdx + 1));
  infoEl.querySelector('#btnMountCenterVinyl').addEventListener('click', () => triggerMountAlbum(centerAlbum, 0));
  infoEl.querySelector('#btnShelfSaveCenter').addEventListener('click', () => toggleSaveAlbum(centerAlbum.id));
}

function bindStageInteractions(stage) {
  let wheelLock = false;
  stage.addEventListener(
    'wheel',
    (e) => {
      if (Math.abs(e.deltaY) < 4 && Math.abs(e.deltaX) < 4) return;
      e.preventDefault();
      if (wheelLock) return;
      wheelLock = true;
      const dir = e.deltaY + e.deltaX > 0 ? 1 : -1;
      setShelfCenterIdx(libraryState.shelfCenterIdx + dir);
      setTimeout(() => (wheelLock = false), 160);
    },
    { passive: false }
  );

  // drag to rotate the shelf around the spine
  let startX = 0;
  let startIdx = 0;
  let dragging = false;
  let moved = false;

  stage.addEventListener('pointerdown', (e) => {
    dragging = true;
    moved = false;
    startX = e.clientX;
    startIdx = libraryState.shelfCenterIdx;
  });
  window.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - startX;
    if (Math.abs(dx) > 6) {
      moved = true;
      stage.classList.add('is-dragging');
    }
    const steps = Math.round(-dx / 52);
    if (moved && startIdx + steps !== libraryState.shelfCenterIdx) {
      setShelfCenterIdx(startIdx + steps);
    }
  });
  window.addEventListener('pointerup', () => {
    dragging = false;
    stage.classList.remove('is-dragging');
    setTimeout(() => (moved = false), 0);
  });

  stage.addEventListener('click', (e) => {
    if (moved) return;
    const leaf = e.target.closest('.vinyl-leaf');
    if (!leaf) return;
    const albums = getFilteredShelfAlbums();
    const idx = Number(leaf.dataset.shelfIdx);
    if (idx === libraryState.shelfCenterIdx) {
      triggerMountAlbum(albums[idx], 0);
    } else {
      setShelfCenterIdx(idx);
    }
  });
}

export function renderRadialShelf(rootEl) {
  if (!rootEl) return;
  const albums = getFilteredShelfAlbums();
  if (libraryState.shelfCenterIdx >= albums.length) libraryState.shelfCenterIdx = 0;

  // Build the skeleton once so CSS transitions can animate the rotation between renders.
  if (!rootEl.querySelector('#shelfBookStage')) {
    rootEl.innerHTML = `
      <div class="p-4 sm:p-6 relative overflow-hidden">
        <div id="shelfHeader" class="flex flex-wrap items-center justify-between gap-3 mb-2 relative z-10"></div>
        <div id="shelfBookStage" class="shelf-stage"></div>
        <div id="shelfInfo" class="relative z-10"></div>
      </div>
    `;
    bindStageInteractions(rootEl.querySelector('#shelfBookStage'));
  }

  const stage = rootEl.querySelector('#shelfBookStage');
  const sig = albums.map((a) => `${a.id}:${a.coverUrl || ''}`).join('|');
  if (stage.dataset.sig !== sig) {
    stage.dataset.sig = sig;
    buildStage(stage, albums);
  }

  renderHeader(rootEl.querySelector('#shelfHeader'), albums);
  applyPositions(stage, albums);
  renderInfo(rootEl.querySelector('#shelfInfo'), albums);
}
