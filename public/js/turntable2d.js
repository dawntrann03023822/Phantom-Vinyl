import {
  themeState,
  playerState,
  getActiveTrack,
  togglePlayPause,
  setVolume,
  toggleMute,
  setPlaybackRate,
} from './store.js';
import { seekAudio, setScratchPause, syncAudioWithState } from './ytAudio.js';
import { playNeedleDropSfx, playScratchTickSfx } from './needleSfx.js';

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

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function normalizeDeg(deg) {
  let d = deg;
  while (d > 180) d -= 360;
  while (d < -180) d += 360;
  return d;
}

function formatClock(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

const ARM_REST_DEG = -16;
const ARM_OUTER_DEG = 0;
const ARM_INNER_DEG = 18;
const SCRATCH_SEC_PER_REV = 4.0;
const PITCH_MIN = 0.75;
const PITCH_MAX = 1.25;
const PITCH_TRAVEL_PX = 72; // +/- 72 SVG units from center (1.0x)

let discAngleDeg = 0;
let lastRafTs = 0;
let rafId = 0;
let isScratching = false;
let isDraggingArm = false;
let dragArmDeg = ARM_REST_DEG;
let hudTimer = null;
let lastMountRef = null;

function showDeckHud(mountEl, text) {
  const hud = mountEl?.querySelector('#deck2dHud');
  if (!hud) return;
  hud.textContent = text;
  hud.style.opacity = '1';
  hud.style.transform = 'translate(-50%, 0) skewX(-10deg)';
  if (hudTimer) clearTimeout(hudTimer);
  hudTimer = setTimeout(() => {
    hud.style.opacity = '0';
    hud.style.transform = 'translate(-50%, -6px) skewX(-10deg)';
  }, 1100);
}

function computeAutoArmDeg() {
  const album = playerState.activeAlbum;
  const isPlaying = playerState.isPlaying && Boolean(album);
  if (!album || !isPlaying) return ARM_REST_DEG;
  const dur = playerState.duration || 0;
  const frac = dur > 0 ? clamp((playerState.currentTime || 0) / dur, 0, 1) : 0;
  return ARM_OUTER_DEG + frac * (ARM_INNER_DEG - ARM_OUTER_DEG);
}

function applyControlsVisuals(mountEl) {
  if (!mountEl) return;

  // 1. Tonearm angle
  const armEl = mountEl.querySelector('#tonearm2dPivot');
  if (armEl && !isDraggingArm) {
    armEl.style.transform = `rotate(${computeAutoArmDeg().toFixed(2)}deg)`;
  }

  // 2. Star Volume Knob indicator (-135deg = 0%, +135deg = 100%)
  const volPivot = mountEl.querySelector('#vol2dKnobPivot');
  const volMuteSlash = mountEl.querySelector('#vol2dMuteSlash');
  if (volPivot) {
    const vol = clamp(playerState.volume ?? 85, 0, 100);
    const deg = -135 + (vol / 100) * 270;
    volPivot.style.transform = `rotate(${deg.toFixed(1)}deg)`;
  }
  if (volMuteSlash) {
    volMuteSlash.style.opacity = playerState.isMuted || playerState.volume === 0 ? '1' : '0';
  }

  // 3. Pitch Fader cap position (top -72 = 1.25x, center 0 = 1.0x, bottom +72 = 0.75x)
  const pitchCap = mountEl.querySelector('#pitch2dCap');
  if (pitchCap) {
    const rate = clamp(playerState.playbackRate ?? 1.0, PITCH_MIN, PITCH_MAX);
    const norm = (1.0 - rate) / (PITCH_MAX - 1.0); // +1 at 0.75x (bottom), -1 at 1.25x (top)
    const yOffset = norm * PITCH_TRAVEL_PX;
    pitchCap.setAttribute('transform', `translate(0, ${yOffset.toFixed(1)})`);
  }
}

function startSpinLoop(mountEl) {
  lastMountRef = mountEl;
  if (rafId) return;

  const tick = (ts) => {
    if (!lastMountRef || !document.body.contains(lastMountRef)) {
      rafId = 0;
      return;
    }
    const discEl = lastMountRef.querySelector('#vinyl2dDisc');
    if (discEl) {
      if (lastRafTs > 0 && playerState.isPlaying && playerState.activeAlbum && !isScratching) {
        const dt = Math.min(0.1, (ts - lastRafTs) / 1000);
        const rate = playerState.playbackRate || 1.0;
        discAngleDeg = (discAngleDeg + dt * 100 * rate) % 360;
      }
      discEl.style.transform = `rotate(${discAngleDeg.toFixed(2)}deg)`;
    }
    lastRafTs = ts;
    rafId = requestAnimationFrame(tick);
  };

  lastRafTs = performance.now();
  rafId = requestAnimationFrame(tick);
}

function wireDeckInteractions(mountEl) {
  const svgEl = mountEl.querySelector('#deck2dOverlaySvg');
  const discEl = mountEl.querySelector('#vinyl2dDisc');
  const armEl = mountEl.querySelector('#tonearm2dPivot');
  const volHit = mountEl.querySelector('#vol2dHit');
  const pitchHit = mountEl.querySelector('#pitch2dHit');

  // --- A. Play / Pause Button ---
  mountEl.querySelector('#deck2dStartBtn')?.addEventListener('click', () => togglePlayPause());

  // --- B. Star Volume Knob (Rotate to adjust 0-100%, Tap center to Mute/Unmute, Wheel supported) ---
  if (volHit) {
    let draggingVol = false;
    let lastAngle = 0;
    let totalMove = 0;
    let floatVol = playerState.volume ?? 85;

    volHit.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      draggingVol = true;
      totalMove = 0;
      floatVol = playerState.volume ?? 85;
      const rect = volHit.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      lastAngle = Math.atan2(e.clientY - cy, e.clientX - cx) * (180 / Math.PI);
      volHit.setPointerCapture(e.pointerId);
      showDeckHud(mountEl, playerState.isMuted ? 'MUTED' : `VOL ${Math.round(floatVol)}%`);
    });

    volHit.addEventListener('pointermove', (e) => {
      if (!draggingVol) return;
      const rect = volHit.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      const dist = Math.hypot(dx, dy);

      totalMove += Math.abs(e.movementX || 0) + Math.abs(e.movementY || 0);

      let deltaVol = 0;
      if (dist > 10) {
        const curAngle = Math.atan2(dy, dx) * (180 / Math.PI);
        const dAng = normalizeDeg(curAngle - lastAngle);
        lastAngle = curAngle;
        deltaVol = (dAng / 270) * 100;
      } else {
        deltaVol = (-(e.movementY || 0) + (e.movementX || 0)) * 0.6;
      }

      if (Math.abs(deltaVol) > 0.01) {
        floatVol = clamp(floatVol + deltaVol, 0, 100);
        setVolume(floatVol);
        applyControlsVisuals(mountEl);
        showDeckHud(mountEl, playerState.isMuted ? 'MUTED' : `VOL ${Math.round(floatVol)}%`);
      }
    });

    const endVol = (e) => {
      if (!draggingVol) return;
      draggingVol = false;
      try {
        volHit.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      if (totalMove < 5) {
        toggleMute();
        applyControlsVisuals(mountEl);
        showDeckHud(mountEl, playerState.isMuted ? 'MUTED' : `VOL ${playerState.volume}%`);
      }
    };
    volHit.addEventListener('pointerup', endVol);
    volHit.addEventListener('pointercancel', endVol);

    volHit.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const step = e.deltaY < 0 ? 5 : -5;
        setVolume((playerState.volume ?? 85) + step);
        applyControlsVisuals(mountEl);
        showDeckHud(mountEl, playerState.isMuted ? 'MUTED' : `VOL ${playerState.volume}%`);
      },
      { passive: false }
    );
  }

  // --- C. Direct Platter Scrubbing & Scratching ---
  if (discEl) {
    let lastPtrAngle = 0;
    let scrubTimeSec = 0;
    let lastSeekDispatch = 0;

    discEl.addEventListener('pointerdown', (e) => {
      if (!playerState.activeAlbum) return;
      e.preventDefault();
      isScratching = true;
      discEl.classList.add('is-scratching');
      setScratchPause(true);

      const rect = discEl.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      lastPtrAngle = Math.atan2(e.clientY - cy, e.clientX - cx) * (180 / Math.PI);
      scrubTimeSec = playerState.currentTime || 0;
      discEl.setPointerCapture(e.pointerId);
      showDeckHud(mountEl, `SCRUB ${formatClock(scrubTimeSec)}`);
    });

    discEl.addEventListener('pointermove', (e) => {
      if (!isScratching) return;
      const rect = discEl.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const curAngle = Math.atan2(e.clientY - cy, e.clientX - cx) * (180 / Math.PI);
      const deltaDeg = normalizeDeg(curAngle - lastPtrAngle);
      lastPtrAngle = curAngle;

      discAngleDeg = (discAngleDeg + deltaDeg) % 360;
      const dur = playerState.duration || 0;
      const deltaSec = (deltaDeg / 360) * SCRATCH_SEC_PER_REV;
      scrubTimeSec = dur > 0 ? clamp(scrubTimeSec + deltaSec, 0, dur) : Math.max(0, scrubTimeSec + deltaSec);

      if (themeState.needleSfxEnabled && Math.abs(deltaDeg) > 2.4) {
        playScratchTickSfx(deltaDeg);
      }

      const now = performance.now();
      if (now - lastSeekDispatch > 95) {
        lastSeekDispatch = now;
        seekAudio(scrubTimeSec, false);
      }
      showDeckHud(mountEl, `SCRUB ${formatClock(scrubTimeSec)}`);
    });

    const endScratch = (e) => {
      if (!isScratching) return;
      isScratching = false;
      discEl.classList.remove('is-scratching');
      try {
        discEl.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      seekAudio(scrubTimeSec, true);
      setScratchPause(false);
    };
    discEl.addEventListener('pointerup', endScratch);
    discEl.addEventListener('pointercancel', endScratch);
  }

  // --- D. Draggable Tonearm (Coarse Seeking 0% Outer -> 100% Inner) ---
  if (armEl && svgEl) {
    // Base vector from pivot (756, 224) to headshell (578, 536) at rotate(0deg)
    const baseAngleDeg = Math.atan2(536 - 224, 578 - 756) * (180 / Math.PI);

    armEl.addEventListener('pointerdown', (e) => {
      if (!playerState.activeAlbum) return;
      e.preventDefault();
      e.stopPropagation();
      isDraggingArm = true;
      armEl.classList.add('tonearm-dragging');
      dragArmDeg = computeAutoArmDeg();
      if (dragArmDeg < ARM_OUTER_DEG) dragArmDeg = ARM_OUTER_DEG;
      armEl.setPointerCapture(e.pointerId);
    });

    armEl.addEventListener('pointermove', (e) => {
      if (!isDraggingArm) return;
      const rect = svgEl.getBoundingClientRect();
      const pivotX = rect.left + (756 / 1024) * rect.width;
      const pivotY = rect.top + (224 / 768) * rect.height;
      const ptrAngle = Math.atan2(e.clientY - pivotY, e.clientX - pivotX) * (180 / Math.PI);
      const rawDeg = normalizeDeg(ptrAngle - baseAngleDeg);
      dragArmDeg = clamp(rawDeg, ARM_OUTER_DEG, ARM_INNER_DEG);
      armEl.style.transform = `rotate(${dragArmDeg.toFixed(2)}deg)`;

      const frac = (dragArmDeg - ARM_OUTER_DEG) / (ARM_INNER_DEG - ARM_OUTER_DEG);
      const dur = playerState.duration || 0;
      const targetSec = frac * dur;
      showDeckHud(
        mountEl,
        dur > 0 ? `SEEK ${formatClock(targetSec)} (${Math.round(frac * 100)}%)` : `GROOVE ${Math.round(frac * 100)}%`
      );
    });

    const endArm = (e) => {
      if (!isDraggingArm) return;
      isDraggingArm = false;
      armEl.classList.remove('tonearm-dragging');
      try {
        armEl.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }

      const frac = clamp((dragArmDeg - ARM_OUTER_DEG) / (ARM_INNER_DEG - ARM_OUTER_DEG), 0, 1);
      const dur = playerState.duration || 0;
      if (themeState.needleSfxEnabled) {
        playNeedleDropSfx();
      }
      if (playerState.activeAlbum) {
        if (!playerState.isPlaying) {
          playerState.isPlaying = true;
          syncAudioWithState();
        }
        if (dur > 0) {
          seekAudio(frac * dur, true);
        }
      }
      applyControlsVisuals(mountEl);
    };
    armEl.addEventListener('pointerup', endArm);
    armEl.addEventListener('pointercancel', endArm);
  }

  // --- E. Right Vertical Pitch Fader (0.75x -> 1.25x with 1.0x Center Snap) ---
  if (pitchHit && svgEl) {
    let draggingPitch = false;

    const updatePitchFromClientY = (clientY) => {
      const rect = svgEl.getBoundingClientRect();
      // Fader center is y=500 in 768, travel is +/-72 in 768
      const centerY = rect.top + (500 / 768) * rect.height;
      const travelPx = (PITCH_TRAVEL_PX / 768) * rect.height;
      const norm = clamp((centerY - clientY) / travelPx, -1, 1); // +1 top (1.25x), -1 bottom (0.75x)
      let rate = 1.0 + norm * (PITCH_MAX - 1.0);
      // Gentle magnetic snap/detent around 1.0x
      if (Math.abs(rate - 1.0) <= 0.028) {
        rate = 1.0;
      }
      setPlaybackRate(rate);
      applyControlsVisuals(mountEl);
      showDeckHud(mountEl, `PITCH ${(playerState.playbackRate || 1).toFixed(2)}x`);
    };

    pitchHit.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      draggingPitch = true;
      pitchHit.setPointerCapture(e.pointerId);
      updatePitchFromClientY(e.clientY);
    });

    pitchHit.addEventListener('pointermove', (e) => {
      if (!draggingPitch) return;
      updatePitchFromClientY(e.clientY);
    });

    const endPitch = (e) => {
      if (!draggingPitch) return;
      draggingPitch = false;
      try {
        pitchHit.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    };
    pitchHit.addEventListener('pointerup', endPitch);
    pitchHit.addEventListener('pointercancel', endPitch);

    pitchHit.addEventListener('dblclick', (e) => {
      e.preventDefault();
      setPlaybackRate(1.0);
      applyControlsVisuals(mountEl);
      showDeckHud(mountEl, 'PITCH 1.00x');
    });
  }
}

export function updateTurntableProgress() {
  if (!lastMountRef || isDraggingArm) return;
  const armEl = lastMountRef.querySelector('#tonearm2dPivot');
  if (armEl) {
    armEl.style.transform = `rotate(${computeAutoArmDeg().toFixed(2)}deg)`;
  }
}

export function renderTurntable2D(mountEl) {
  if (!mountEl) return;

  const album = playerState.activeAlbum;
  const track = getActiveTrack();
  const deckModel = themeState.deckModel || 'phantom';
  const discStyle = themeState.discStyle || 'classic';
  const vinylColor = album?.vinylColor || 'classic-black';

  const coverUrl = track?.coverUrl || album?.coverUrl || '';
  const coverSrc = coverProxy(coverUrl);
  const fallbackBg = album?.accentGradient || 'linear-gradient(135deg, #e60012 0%, #111114 70%)';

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
        <!-- Transient Persona 5 HUD Badge (shown only while interacting with controls) -->
        <div
          id="deck2dHud"
          class="absolute left-1/2 top-3 z-40 px-3 py-1 bg-black/90 text-white font-display-p5 text-xs tracking-wider uppercase pointer-events-none transition-all duration-200 border-l-4 border-[var(--accent)] shadow-lg"
          style="opacity: 0; transform: translate(-50%, -6px) skewX(-10deg);"
        ></div>

        <!-- LAYER 1: Exact Persona 5 Royal Illustrated Turntable Artwork -->
        <img
          src="/assets/decks/phantom_deck_art.png?v=4"
          alt="Phantom Vinyl Deck"
          draggable="false"
          class="deck-art-base w-full h-full object-contain block pointer-events-none"
        />

        <!-- LAYER 2: Pixel-Aligned Interactive Spinning Comic-Ink Vinyl Disc -->
        <div
          class="absolute z-10"
          style="left: 41.99%; top: 49.74%; width: 46.5%; height: 62.0%; transform: translate(-50%, -50%);"
        >
          <div id="vinyl2dDisc" title="Giữ & xoay để chà/tua đĩa" class="vinyl-2d-disc ${vinylColorClass} relative w-full h-full rounded-full flex items-center justify-center overflow-hidden">
            <div id="vinyl2dPicLayer" class="absolute inset-0 rounded-full overflow-hidden pointer-events-none"></div>

            <svg viewBox="0 0 400 400" class="vinyl-comic-overlay absolute inset-0 w-full h-full pointer-events-none">
              <circle cx="200" cy="200" r="196" fill="none" stroke="#050507" stroke-width="8" />
              <path d="M 200 200 L 38 145 A 178 178 0 0 1 142 32 Z" fill="#ffffff" opacity="0.92" />
              <path d="M 200 200 L 348 278 A 178 178 0 0 1 250 368 Z" fill="#ffffff" opacity="0.92" />
              <path d="M 200 200 L 340 112 A 176 176 0 0 1 366 172 Z" fill="#dc1428" opacity="0.48" />
              <path d="M 200 200 L 58 286 A 176 176 0 0 1 36 226 Z" fill="#dc1428" opacity="0.48" />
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

            <div id="vinyl2dCenterLabel" class="relative z-10 w-[37.5%] h-[37.5%] rounded-full overflow-hidden flex items-center justify-center pointer-events-none shadow-[0_0_0_5px_#050507,0_0_0_9px_#dc1428,0_0_0_12px_#050507]">
              <div id="vinyl2dLabelImg" class="absolute inset-0"></div>
              <div class="absolute inset-1 rounded-full border-2 border-[#e8c66d]/80 pointer-events-none"></div>
              <div class="relative z-20 w-3.5 h-3.5 rounded-full bg-gradient-to-br from-white via-zinc-300 to-zinc-600 shadow-[0_0_0_2.5px_#050507]"></div>
            </div>
          </div>
        </div>

        <!-- LAYER 3: 1:1 Coordinate-Aligned Interactive SVG (Tonearm + Star Volume Knob + Pitch Fader) -->
        <svg id="deck2dOverlaySvg" viewBox="0 0 1024 768" class="absolute inset-0 w-full h-full z-20 pointer-events-none">
          <!-- 3A. Movable Right Vertical Pitch Fader (aligned 1:1 over artwork's right fader track: center 833, 500, angle -2.6deg) -->
          <defs>
            <linearGradient id="p5FaderSlotGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stop-color="#8f0915" />
              <stop offset="30%" stop-color="#d61326" />
              <stop offset="75%" stop-color="#dc1428" />
              <stop offset="100%" stop-color="#9b0b18" />
            </linearGradient>
            <linearGradient id="p5FaderCapGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#ffffff" />
              <stop offset="45%" stop-color="#d4d4d8" />
              <stop offset="100%" stop-color="#71717a" />
            </linearGradient>
          </defs>
          <g id="pitch2dHit" transform="translate(833, 500) rotate(-2.6)" style="pointer-events: auto; cursor: ns-resize; touch-action: none;">
            <title>Kéo lên/xuống để chỉnh tốc độ (0.75x - 1.25x, double-click = 1.0x)</title>
            <!-- Invisible wider hit target for easy dragging -->
            <rect x="-26" y="-96" width="52" height="192" fill="transparent" />
            <!-- Shaded crimson inner slot matching artwork's red fader track (hides baked cap cleanly) -->
            <rect x="-11" y="-86" width="22" height="172" rx="2" fill="url(#p5FaderSlotGrad)" />
            <!-- Recessed dark center groove with subtle highlight edge -->
            <rect x="-3.5" y="-79" width="7" height="158" rx="3" fill="#050507" />
            <line x1="3.5" y1="-76" x2="3.5" y2="76" stroke="#ff5c6c" stroke-width="1" opacity="0.45" />
            <!-- 1.0x center detent ticks -->
            <line x1="-10" y1="0" x2="-5" y2="0" stroke="#ffffff" stroke-width="2" opacity="0.85" />
            <line x1="5" y1="0" x2="10" y2="0" stroke="#ffffff" stroke-width="2" opacity="0.85" />
            <!-- Persona 5 Royal 3D Comic-Ink Metallic Slider Cap -->
            <g id="pitch2dCap" transform="translate(0, 0)">
              <!-- Drop shadow below cap -->
              <polygon points="-16,13 18,13 15,19 -19,19" fill="#050507" opacity="0.55" />
              <!-- Beveled metallic cap body -->
              <polygon points="-17,-11 17,-11 19,11 -15,11" fill="url(#p5FaderCapGrad)" stroke="#050507" stroke-width="3.5" stroke-linejoin="round" />
              <!-- Crisp anime specular highlight -->
              <polygon points="-14,-8 14,-8 14,-3 -13,-3" fill="#ffffff" />
              <!-- Center tactile grip groove -->
              <line x1="-14" y1="0" x2="16" y2="0" stroke="#050507" stroke-width="3" />
            </g>
          </g>

          <!-- 3B. Star Volume Knob Indicator Overlay (centered at 707, 583) -->
          <g id="vol2dHit" transform="translate(707, 583)" style="pointer-events: auto; cursor: grab; touch-action: none;">
            <title>Xoay để chỉnh âm lượng (0-100%), bấm vào giữa để Mute/Unmute</title>
            <circle cx="0" cy="0" r="36" fill="transparent" />
            <g id="vol2dKnobPivot" style="transform: rotate(94.5deg); transform-origin: 0px 0px;">
              <line x1="0" y1="-8" x2="0" y2="-21" stroke="#050507" stroke-width="6" stroke-linecap="round" />
              <line x1="0" y1="-9" x2="0" y2="-20" stroke="#ffffff" stroke-width="2.8" stroke-linecap="round" />
            </g>
            <!-- Subtle Mute X indicator when muted -->
            <g id="vol2dMuteSlash" style="opacity: 0; transition: opacity 0.15s ease;">
              <line x1="-12" y1="-12" x2="12" y2="12" stroke="#050507" stroke-width="6" stroke-linecap="round" />
              <line x1="-12" y1="-12" x2="12" y2="12" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" />
            </g>
          </g>

          <!-- 3C. Draggable S-Tonearm + Counterweight -->
          <g
            id="tonearm2dPivot"
            class="tonearm-2d-svg-pivot"
            style="transform-origin: 756px 224px; pointer-events: auto; cursor: grab; touch-action: none;"
          >
            <title>Kéo cần đọc để tua nhanh đến vị trí bất kỳ trên đĩa</title>
            <!-- Generous invisible grab hit-path along the arm -->
            <path d="M 756 224 C 736 286, 718 355, 696 416 C 678 462, 646 492, 578 536" fill="none" stroke="transparent" stroke-width="56" stroke-linecap="round" />

            <!-- Counterweight -->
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

            <!-- 3-Hole Comic Headshell + Red Cartridge + Finger Lift -->
            <g transform="translate(578, 536) rotate(-36)">
              <path d="M 16 6 L 38 42" stroke="#050507" stroke-width="9" stroke-linecap="round" />
              <path d="M 16 6 L 38 42" stroke="#d4d4d8" stroke-width="3.5" stroke-linecap="round" />
              <polygon points="-28,-10 26,-10 34,14 -34,14" fill="#dc1428" stroke="#050507" stroke-width="5" />
              <polygon points="-44,-22 36,-22 44,4 -36,4" fill="#e4e4e7" stroke="#050507" stroke-width="5.5" />
              <polygon points="-40,-18 32,-18 34,-10 -38,-10" fill="#ffffff" />
              <circle cx="-18" cy="-9" r="5" fill="#050507" />
              <circle cx="0" cy="-9" r="5" fill="#050507" />
              <circle cx="18" cy="-9" r="5" fill="#050507" />
            </g>

            <!-- Gimbal Cap Hub -->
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

    wireDeckInteractions(mountEl);
    stage = mountEl.querySelector('.p5-art-deck-stage');
  }

  startSpinLoop(mountEl);

  // Update deck color skin without tearing down spinning DOM
  stage.classList.remove('deck-art-phantom', 'deck-art-sees', 'deck-art-velvet');
  stage.classList.add(deckFilterClass);

  const discEl = mountEl.querySelector('#vinyl2dDisc');
  discEl.classList.remove('vinyl-2d-black', 'vinyl-2d-crimson', 'vinyl-2d-cyan', 'vinyl-2d-picture');
  discEl.classList.add(vinylColorClass);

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

  applyControlsVisuals(mountEl);
}
