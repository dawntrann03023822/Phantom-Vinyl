import { themeState, playerState, getActiveTrack, togglePlayPause } from './store.js';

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

let lastMountTrigger = 0;

export function renderTurntable2D(mountEl) {
  if (!mountEl) return;

  const album = playerState.activeAlbum;
  const track = getActiveTrack();
  const deckModel = themeState.deckModel || 'phantom';
  const discStyle = themeState.discStyle || 'classic';
  const isPlaying = playerState.isPlaying && Boolean(album);
  const vinylColor = album?.vinylColor || 'classic-black';

  const coverUrl = track?.coverUrl || album?.coverUrl || '';
  const coverSrc = coverProxy(coverUrl);
  const fallbackBg = album?.accentGradient || 'linear-gradient(135deg, #e60012 0%, #111114 70%)';

  // Tonearm sweep relative to the artwork's resting playing angle (0deg = outer groove, +13deg = inner groove, -9deg = paused)
  let armDeg = -8;
  if (album && isPlaying) {
    const total = Math.max(1, album.tracks.length);
    const frac = playerState.currentTrackIndex / Math.max(1, total - 1);
    armDeg = 0 + frac * 13;
  }

  const justMounted = playerState.discMountTrigger !== lastMountTrigger;
  if (justMounted) lastMountTrigger = playerState.discMountTrigger;

  const vinylColorClass =
    discStyle === 'picture'
      ? 'vinyl-2d-picture'
      : vinylColor === 'translucent-crimson'
      ? 'vinyl-2d-crimson'
      : vinylColor === 'neon-cyan'
      ? 'vinyl-2d-cyan'
      : 'vinyl-2d-black';

  const deckFilterClass =
    deckModel === 'sees'
      ? 'deck-art-sees'
      : deckModel === 'velvet'
      ? 'deck-art-velvet'
      : 'deck-art-phantom';

  let stage = mountEl.querySelector('.p5-art-deck-stage');
  if (!stage) {
    mountEl.innerHTML = `
      <div class="p5-art-deck-stage ${deckFilterClass} relative w-full max-w-[560px] aspect-[4/3] mx-auto select-none overflow-hidden rounded-sm">
        <!-- LAYER 1: Exact Persona 5 Royal Illustrated Turntable Artwork (1024x768) -->
        <img
          src="/assets/decks/phantom_deck_art.png?v=4"
          alt="Phantom Vinyl Deck"
          draggable="false"
          class="deck-art-base w-full h-full object-contain block pointer-events-none"
        />

        <!-- LAYER 2: Pixel-Aligned Spinning Comic-Ink Vinyl Disc (center 41.99%, 49.74%, radius 238px -> 46.48% x 61.98%) -->
        <div
          class="absolute z-10 pointer-events-none"
          style="left: 41.99%; top: 49.74%; width: 46.5%; height: 62.0%; transform: translate(-50%, -50%);"
        >
          <div id="vinyl2dDisc" class="vinyl-2d-disc ${vinylColorClass} relative w-full h-full rounded-full flex items-center justify-center overflow-hidden">
            <!-- Full Picture Disc Cover Layer -->
            <div id="vinyl2dPicLayer" class="absolute inset-0 rounded-full overflow-hidden"></div>

            <!-- Comic-Ink Hand-Drawn Vinyl Grooves & Bold Anime Speed-Glare Wedges (matching exact artwork!) -->
            <svg viewBox="0 0 400 400" class="vinyl-comic-overlay absolute inset-0 w-full h-full">
              <!-- Outer black rim -->
              <circle cx="200" cy="200" r="196" fill="none" stroke="#050507" stroke-width="8" />
              <!-- Bold white comic glare wedge (top-left 9:30-11:30) -->
              <path d="M 200 200 L 38 145 A 178 178 0 0 1 142 32 Z" fill="#ffffff" opacity="0.92" />
              <!-- Bold white comic glare wedge (bottom-right 4:00-5:30) -->
              <path d="M 200 200 L 348 278 A 178 178 0 0 1 250 368 Z" fill="#ffffff" opacity="0.92" />
              <!-- Crimson comic reflection wedges (matching artwork's red highlights at 2 o'clock & 8 o'clock) -->
              <path d="M 200 200 L 340 112 A 176 176 0 0 1 366 172 Z" fill="#dc1428" opacity="0.48" />
              <path d="M 200 200 L 58 286 A 176 176 0 0 1 36 226 Z" fill="#dc1428" opacity="0.48" />
              <!-- Crisp concentric comic-ink vinyl groove rings -->
              <g fill="none" stroke="#050507" stroke-width="2.6" opacity="0.88">
                <circle cx="200" cy="200" r="184" />
                <circle cx="200" cy="200" r="172" />
                <circle cx="200" cy="200" r="160" />
                <circle cx="200" cy="200" r="148" />
                <circle cx="200" cy="200" r="136" />
                <circle cx="200" cy="200" r="124" />
                <circle cx="200" cy="200" r="112" />
                <circle cx="200" cy="200" r="100" />
              </g>
              <g fill="none" stroke="#ffffff" stroke-width="1.2" opacity="0.28">
                <circle cx="200" cy="200" r="178" />
                <circle cx="200" cy="200" r="154" />
                <circle cx="200" cy="200" r="130" />
                <circle cx="200" cy="200" r="106" />
              </g>
            </svg>

            <!-- Center Album Art Label framed in Persona 5 Red-Gold-Black Star Ring -->
            <div id="vinyl2dCenterLabel" class="relative z-10 w-[37.5%] h-[37.5%] rounded-full overflow-hidden flex items-center justify-center shadow-[0_0_0_5px_#050507,0_0_0_9px_#dc1428,0_0_0_12px_#050507]">
              <div id="vinyl2dLabelImg" class="absolute inset-0"></div>
              <!-- Subtle gold inner ring + brushed center spindle -->
              <div class="absolute inset-1 rounded-full border-2 border-[#e8c66d]/80 pointer-events-none"></div>
              <div class="relative z-20 w-3.5 h-3.5 rounded-full bg-gradient-to-br from-white via-zinc-300 to-zinc-600 shadow-[0_0_0_2.5px_#050507]"></div>
            </div>
          </div>
        </div>

        <!-- LAYER 3: 1:1 Coordinate-Aligned Comic-Ink S-Tonearm + Counterweight Overlay (sits ABOVE spinning vinyl!) -->
        <svg viewBox="0 0 1024 768" class="absolute inset-0 w-full h-full z-20 pointer-events-none">
          <g id="tonearm2dPivot" class="tonearm-2d-svg-pivot" style="transform-origin: 756px 224px;">
            <!-- Metallic Comic-Ink Counterweight extending up-right from gimbal (rotates in unison!) -->
            <g transform="translate(756, 224) rotate(28)">
              <rect x="-11" y="-82" width="22" height="58" rx="4" fill="#a1a1aa" stroke="#050507" stroke-width="5" />
              <rect x="-20" y="-122" width="40" height="46" rx="6" fill="#d4d4d8" stroke="#050507" stroke-width="5.5" />
              <rect x="-16" y="-116" width="14" height="36" fill="#ffffff" />
              <rect x="-20" y="-96" width="40" height="7" fill="#050507" />
              <rect x="-13" y="-134" width="26" height="14" rx="3" fill="#e4e4e7" stroke="#050507" stroke-width="5" />
            </g>

            <!-- S-Curved Metallic Comic-Ink Arm Tube -->
            <path d="M 756 224 C 736 286, 718 355, 696 416 C 678 462, 646 492, 608 518" fill="none" stroke="#050507" stroke-width="26" stroke-linecap="round" />
            <path d="M 756 224 C 736 286, 718 355, 696 416 C 678 462, 646 492, 608 518" fill="none" stroke="#a1a1aa" stroke-width="15" stroke-linecap="round" />
            <path d="M 754 224 C 734 286, 716 355, 694 416 C 676 462, 644 492, 606 518" fill="none" stroke="#ffffff" stroke-width="5.5" stroke-linecap="round" />

            <!-- 3-Hole Comic Headshell + Red Cartridge + Finger Lift (traced 1:1 inline with S-tube!) -->
            <g transform="translate(578, 536) rotate(-36)">
              <!-- Finger lift bar -->
              <path d="M 16 6 L 38 42" stroke="#050507" stroke-width="9" stroke-linecap="round" />
              <path d="M 16 6 L 38 42" stroke="#d4d4d8" stroke-width="3.5" stroke-linecap="round" />
              <!-- Red cartridge body underneath -->
              <polygon points="-28,-10 26,-10 34,14 -34,14" fill="#dc1428" stroke="#050507" stroke-width="5" />
              <!-- Metallic 3-hole headshell top -->
              <polygon points="-44,-22 36,-22 44,4 -36,4" fill="#e4e4e7" stroke="#050507" stroke-width="5.5" />
              <polygon points="-40,-18 32,-18 34,-10 -38,-10" fill="#ffffff" />
              <!-- 3 signature headshell holes -->
              <circle cx="-18" cy="-9" r="5" fill="#050507" />
              <circle cx="0" cy="-9" r="5" fill="#050507" />
              <circle cx="18" cy="-9" r="5" fill="#050507" />
            </g>

            <!-- Gimbal Cap Hub (clean anchor over pivot) -->
            <circle cx="756" cy="224" r="22" fill="#d4d4d8" stroke="#050507" stroke-width="5" />
            <circle cx="756" cy="224" r="9" fill="#050507" />
          </g>
        </svg>

        <!-- LAYER 4: Clickable Hotspot directly over the artwork's ▶/❚❚ Play/Pause Button -->
        <button
          id="deck2dStartBtn"
          title="Play / Pause"
          class="absolute z-30 cursor-pointer rounded-xs hover:bg-white/20 active:scale-95 transition"
          style="left: 16.2%; top: 80.5%; width: 7.8%; height: 8.6%;"
        ></button>
      </div>
    `;

    mountEl.querySelector('#deck2dStartBtn')?.addEventListener('click', () => togglePlayPause());
    stage = mountEl.querySelector('.p5-art-deck-stage');
  }

  // Update deck color skin without tearing down spinning DOM
  stage.classList.remove('deck-art-phantom', 'deck-art-sees', 'deck-art-velvet');
  stage.classList.add(deckFilterClass);

  const discEl = mountEl.querySelector('#vinyl2dDisc');
  discEl.classList.remove('vinyl-2d-black', 'vinyl-2d-crimson', 'vinyl-2d-cyan', 'vinyl-2d-picture', 'vinyl-2d-drop');
  discEl.classList.add(vinylColorClass);
  discEl.classList.toggle('is-spinning', isPlaying);

  const picLayer = mountEl.querySelector('#vinyl2dPicLayer');
  const centerLabel = mountEl.querySelector('#vinyl2dCenterLabel');
  const labelImg = mountEl.querySelector('#vinyl2dLabelImg');

  const artSig = `${coverSrc}|${discStyle}|${album?.id || ''}`;
  if (discEl.dataset.artSig !== artSig) {
    discEl.dataset.artSig = artSig;
    const imgMarkup = coverSrc
      ? `<img src="${escapeHtml(coverSrc)}" alt="" class="w-full h-full object-cover" onerror="this.remove()" />`
      : '';

    if (discStyle === 'picture') {
      picLayer.style.display = 'block';
      picLayer.style.background = fallbackBg;
      picLayer.innerHTML = imgMarkup;
      centerLabel.style.background = 'rgba(10,10,14,0.55)';
      labelImg.innerHTML = '';
    } else {
      picLayer.style.display = 'none';
      picLayer.innerHTML = '';
      centerLabel.style.background = fallbackBg;
      labelImg.innerHTML = imgMarkup;
    }
  }

  const armEl = mountEl.querySelector('#tonearm2dPivot');
  if (armEl) {
    armEl.style.transform = `rotate(${armDeg}deg)`;
  }
}
