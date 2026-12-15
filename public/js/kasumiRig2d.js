// Real-time 60fps Cut-out 2D Plushie Rig for Sumi-chan (built from real transparent PNG layers)
// Features: squishy plushie breathing & beat bounce, articulated head bob/tilt following mouse,
// spring-physics ponytail, natural eye blinking, chill happy eyes, lip-sync mouth, & interactive poke squish!

export function createKasumiRig2D(containerEl) {
  containerEl.innerHTML = `
    <div id="plushRigStage" class="relative w-[86px] sm:w-[106px] aspect-[320/440] select-none overflow-visible drop-shadow-[0_10px_18px_rgba(0,0,0,0.85)]">
      <!-- ROOT PLUSHIE WRAPPER (breathing + squishy beat bounce + poke squash-and-stretch) -->
      <div id="plushRoot" class="absolute inset-0" style="transform-origin: 50% 92%;">
        <!-- LAYER 1: Spring-Physics Crimson Ponytail (behind head & body) -->
        <img
          id="plushPonytail"
          src="/assets/mascot/plush/ponytail.png?v=2"
          alt=""
          draggable="false"
          class="absolute inset-0 w-full h-full object-contain pointer-events-none"
          style="transform-origin: 41% 56%;"
        />

        <!-- LAYER 2: Sitting Shujin Blazer + Plaid Skirt + Plush Feet -->
        <img
          id="plushBody"
          src="/assets/mascot/plush/body.png?v=2"
          alt=""
          draggable="false"
          class="absolute inset-0 w-full h-full object-contain pointer-events-none"
          style="transform-origin: 50% 88%;"
        />

        <!-- LAYER 3: Articulated Head Group (real plushie head PNG + 1:1 synced Live2D face overlays!) -->
        <div id="plushHeadGroup" class="absolute inset-0 pointer-events-none" style="transform-origin: 50% 60%;">
          <img
            src="/assets/mascot/plush/head.png?v=2"
            alt="Sumi-chan Plushie"
            draggable="false"
            class="absolute inset-0 w-full h-full object-contain"
          />

          <!-- 1:1 Coordinate-Synced Live2D Expression Overlay (viewBox matches 320x440 PNGs!) -->
          <svg viewBox="0 0 320 440" class="absolute inset-0 w-full h-full overflow-visible">
            <!-- 1. Natural Eye Blink & CHILL Happy Closed Eyes (◡ ◡) -->
            <g id="plushEyelids" opacity="0">
              <ellipse cx="114" cy="202" rx="26" ry="27" fill="#f7e8dd" />
              <path d="M 94 202 Q 114 186 134 202" fill="none" stroke="#241515" stroke-width="6" stroke-linecap="round" />
              <ellipse cx="206" cy="202" rx="26" ry="27" fill="#f7e8dd" />
              <path d="M 186 202 Q 206 186 226 202" fill="none" stroke="#241515" stroke-width="6" stroke-linecap="round" />
            </g>

            <!-- 2. HYPED Golden Persona Star Eyes (★ ★) + Rosy Cheeks -->
            <g id="plushHypedFace" opacity="0">
              <polygon points="114,185 119,197 132,199 121,207 124,220 114,212 104,220 107,207 96,199 109,197" fill="#fde047" stroke="#241515" stroke-width="2.5" />
              <polygon points="206,185 211,197 224,199 213,207 216,220 206,212 196,220 199,207 188,199 201,197" fill="#fde047" stroke="#241515" stroke-width="2.5" />
              <ellipse cx="86" cy="232" rx="16" ry="9" fill="#fb7185" opacity="0.55" />
              <ellipse cx="234" cy="232" rx="16" ry="9" fill="#fb7185" opacity="0.55" />
            </g>

            <!-- 3. EMOTIONAL / DEEP Tender Eyebrows + Glistening Tear Drops + Wistful Mouth -->
            <g id="plushDeepFace" opacity="0">
              <!-- Tender tilted brows -->
              <path d="M 92 170 Q 108 166 126 158" fill="none" stroke="#450a0f" stroke-width="5" stroke-linecap="round" />
              <path d="M 228 170 Q 212 166 194 158" fill="none" stroke="#450a0f" stroke-width="5" stroke-linecap="round" />
              <!-- Glistening glossy tear highlights at outer lower eyes -->
              <ellipse cx="96" cy="218" rx="6" ry="8" fill="#bae6fd" opacity="0.92" />
              <ellipse cx="224" cy="218" rx="6" ry="8" fill="#bae6fd" opacity="0.92" />
              <circle cx="122" cy="214" r="3.5" fill="#ffffff" />
              <circle cx="198" cy="214" r="3.5" fill="#ffffff" />
              <!-- Deep blush -->
              <ellipse cx="86" cy="232" rx="17" ry="10" fill="#f43f5e" opacity="0.45" />
              <ellipse cx="234" cy="232" rx="17" ry="10" fill="#f43f5e" opacity="0.45" />
              <!-- Soft wistful tiny mouth -->
              <ellipse cx="160" cy="245" rx="15" ry="9" fill="#f7e8dd" />
              <ellipse cx="160" cy="245" rx="6.5" ry="5" fill="#be123c" stroke="#241515" stroke-width="2.6" />
            </g>

            <!-- 4. CHILL Floating Musical Notes (♪ ♫) -->
            <g id="plushChillNotes" opacity="0" fill="#fafafa" stroke="#09090b" stroke-width="1.5">
              <text x="24" y="128" font-size="34" font-weight="900">♪</text>
              <text x="262" y="106" font-size="30" font-weight="900" fill="#ff2a3c">♫</text>
            </g>

            <!-- 5. VIBING / IN THE ZONE: Persona Headphones (separate from blink!) + Confident Half-Lids & Smirk -->
            <g id="plushVibingHeadphones" opacity="0">
              <path d="M 44 196 C 34 48, 286 48, 276 196" fill="none" stroke="#09090b" stroke-width="14" stroke-linecap="round" />
              <path d="M 44 196 C 34 48, 286 48, 276 196" fill="none" stroke="#dc1428" stroke-width="7" stroke-linecap="round" />
              <rect x="30" y="176" width="22" height="48" rx="9" fill="#18181b" stroke="#09090b" stroke-width="4" />
              <rect x="34" y="184" width="8" height="32" rx="4" fill="#dc1428" />
              <rect x="268" y="176" width="22" height="48" rx="9" fill="#18181b" stroke="#09090b" stroke-width="4" />
              <rect x="278" y="184" width="8" height="32" rx="4" fill="#dc1428" />
            </g>
            <g id="plushVibingFace" opacity="0">
              <!-- Confident half-lids -->
              <path d="M 88 182 Q 114 188 138 184 L 138 172 L 88 172 Z" fill="#f7e8dd" />
              <path d="M 88 185 Q 114 190 138 186" fill="none" stroke="#241515" stroke-width="5" stroke-linecap="round" />
              <path d="M 182 184 Q 206 188 232 182 L 232 172 L 182 172 Z" fill="#f7e8dd" />
              <path d="M 182 186 Q 206 190 232 185" fill="none" stroke="#241515" stroke-width="5" stroke-linecap="round" />
              <!-- Cool smirk -->
              <ellipse cx="160" cy="244" rx="16" ry="8" fill="#f7e8dd" />
              <path d="M 148 244 Q 162 250 173 240" fill="none" stroke="#241515" stroke-width="3.5" stroke-linecap="round" />
            </g>

            <!-- 6. SLEEPY / ON HOLD: Drowsy (- -) Eyes, Yawn & Floating zZz -->
            <g id="plushSleepyFace" opacity="0">
              <ellipse cx="114" cy="202" rx="26" ry="27" fill="#f7e8dd" />
              <line x1="94" y1="204" x2="134" y2="204" stroke="#241515" stroke-width="6" stroke-linecap="round" />
              <ellipse cx="206" cy="202" rx="26" ry="27" fill="#f7e8dd" />
              <line x1="186" y1="204" x2="226" y2="204" stroke="#241515" stroke-width="6" stroke-linecap="round" />
              <!-- Little yawn mouth -->
              <ellipse cx="160" cy="245" rx="15" ry="9" fill="#f7e8dd" />
              <ellipse cx="160" cy="246" rx="7" ry="8" fill="#be123c" stroke="#241515" stroke-width="2.8" />
            </g>
            <g id="plushSleepyZzz" opacity="0" fill="#fafafa" stroke="#09090b" stroke-width="2">
              <text x="242" y="138" font-size="22" font-weight="900">z</text>
              <text x="262" y="114" font-size="28" font-weight="900" fill="#fbbf24">Z</text>
              <text x="284" y="88" font-size="20" font-weight="900">z</text>
            </g>

            <!-- 7. LOVED / FAVORITED: Heart Eyes (♥ ♥) + Floating Hearts -->
            <g id="plushLovedFace" opacity="0">
              <path d="M 114 218 C 94 205, 92 184, 106 184 C 112 184, 114 190, 114 190 C 114 190, 116 184, 122 184 C 136 184, 134 205, 114 218 Z" fill="#f43f5e" stroke="#241515" stroke-width="2.6" />
              <path d="M 206 218 C 186 205, 184 184, 198 184 C 204 184, 206 190, 206 190 C 206 190, 208 184, 214 184 C 228 184, 226 205, 206 218 Z" fill="#f43f5e" stroke="#241515" stroke-width="2.6" />
              <ellipse cx="86" cy="232" rx="18" ry="10" fill="#fb7185" opacity="0.65" />
              <ellipse cx="234" cy="232" rx="18" ry="10" fill="#fb7185" opacity="0.65" />
            </g>
            <g id="plushLovedHearts" opacity="0" fill="#f43f5e" stroke="#fafafa" stroke-width="2">
              <text x="26" y="122" font-size="28">♥</text>
              <text x="266" y="102" font-size="32">♥</text>
            </g>

            <!-- 8. DIZZY / SCRATCHING: Spiral Eyes (@ @) -->
            <g id="plushDizzyFace" opacity="0">
              <ellipse cx="114" cy="202" rx="25" ry="26" fill="#fafafa" stroke="#241515" stroke-width="3" />
              <path id="plushSpiralL" d="M 114 202 m -2 0 a 4 4 0 1 1 8 0 a 8 8 0 1 1 -16 0 a 13 13 0 1 1 26 0" fill="none" stroke="#241515" stroke-width="3.5" stroke-linecap="round" style="transform-origin: 114px 202px;" />
              <ellipse cx="206" cy="202" rx="25" ry="26" fill="#fafafa" stroke="#241515" stroke-width="3" />
              <path id="plushSpiralR" d="M 206 202 m -2 0 a 4 4 0 1 1 8 0 a 8 8 0 1 1 -16 0 a 13 13 0 1 1 26 0" fill="none" stroke="#241515" stroke-width="3.5" stroke-linecap="round" style="transform-origin: 206px 202px;" />
              <ellipse cx="160" cy="246" rx="15" ry="9" fill="#f7e8dd" />
              <path d="M 148 246 Q 154 240 160 246 Q 166 252 172 246" fill="none" stroke="#241515" stroke-width="3.2" stroke-linecap="round" />
            </g>

            <!-- 9. CONFUSED / GLITCH: Anime Sweat Drop + Question Mark (?) -->
            <g id="plushConfusedFace" opacity="0">
              <!-- Sweat drop -->
              <path d="M 248 158 C 254 172, 260 180, 260 187 A 12 12 0 1 1 236 187 C 236 180, 242 172, 248 158 Z" fill="#7dd3fc" stroke="#09090b" stroke-width="3" />
              <!-- Question mark -->
              <text x="268" y="128" font-size="42" font-weight="900" fill="#facc15" stroke="#09090b" stroke-width="2.5">?</text>
              <!-- Puzzled mouth -->
              <ellipse cx="160" cy="245" rx="14" ry="8" fill="#f7e8dd" />
              <circle cx="160" cy="246" r="5" fill="#be123c" stroke="#241515" stroke-width="2.5" />
            </g>

            <!-- 10. BUFFERING / LOADING: One-Eye Squint + Signal Arc -->
            <g id="plushBufferingFace" opacity="0">
              <ellipse cx="114" cy="202" rx="25" ry="26" fill="#f7e8dd" />
              <path d="M 96 196 L 128 204 L 96 212" fill="none" stroke="#241515" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round" />
              <g id="plushBufferSpin" style="transform-origin: 274px 104px;">
                <circle cx="274" cy="104" r="16" fill="none" stroke="#27272a" stroke-width="5" />
                <path d="M 274 88 A 16 16 0 0 1 290 104" fill="none" stroke="#e60012" stroke-width="5" stroke-linecap="round" />
              </g>
            </g>

            <!-- Subtle Eye-Tracking Glint Sparkles (follow mouse inside her clover eyes!) -->
            <g id="plushEyeGlints">
              <circle id="plushGlintL" cx="112" cy="192" r="4.5" fill="#ffffff" opacity="0.92" />
              <circle id="plushGlintR" cx="206" cy="192" r="4.5" fill="#ffffff" opacity="0.92" />
            </g>

            <!-- Real-Time Lip-Sync / Hyped Open Plush Smile -->
            <g id="plushMouthOpen" opacity="0">
              <ellipse cx="160" cy="244" rx="16" ry="9" fill="#f7e8dd" />
              <path d="M 146 240 Q 160 262 174 240 Q 160 243 146 240 Z" fill="#e11d48" stroke="#241515" stroke-width="3.2" />
            </g>

            <!-- Floating Persona Sparkles (on poke / hyped music) -->
            <g id="plushSparkles" opacity="0">
              <polygon points="44,82 50,96 64,98 50,104 44,118 38,104 24,98 38,96" fill="#facc15" stroke="#09090b" stroke-width="3" />
              <polygon points="274,64 279,75 290,77 279,82 274,93 269,82 258,77 269,75" fill="#e60012" stroke="#fafafa" stroke-width="2.5" />
              <circle cx="286" cy="128" r="6" fill="#fafafa" />
            </g>
          </svg>
        </div>
      </div>
    </div>
  `;

  const stage = containerEl.querySelector('#plushRigStage');
  const elRoot = stage.querySelector('#plushRoot');
  const elHead = stage.querySelector('#plushHeadGroup');
  const elPony = stage.querySelector('#plushPonytail');
  const elEyelids = stage.querySelector('#plushEyelids');
  const elHypedFace = stage.querySelector('#plushHypedFace');
  const elDeepFace = stage.querySelector('#plushDeepFace');
  const elChillNotes = stage.querySelector('#plushChillNotes');
  const elVibingHeadphones = stage.querySelector('#plushVibingHeadphones');
  const elVibingFace = stage.querySelector('#plushVibingFace');
  const elSleepyFace = stage.querySelector('#plushSleepyFace');
  const elSleepyZzz = stage.querySelector('#plushSleepyZzz');
  const elLovedFace = stage.querySelector('#plushLovedFace');
  const elLovedHearts = stage.querySelector('#plushLovedHearts');
  const elDizzyFace = stage.querySelector('#plushDizzyFace');
  const elSpiralL = stage.querySelector('#plushSpiralL');
  const elSpiralR = stage.querySelector('#plushSpiralR');
  const elConfusedFace = stage.querySelector('#plushConfusedFace');
  const elBufferingFace = stage.querySelector('#plushBufferingFace');
  const elBufferSpin = stage.querySelector('#plushBufferSpin');
  const elGlintL = stage.querySelector('#plushGlintL');
  const elGlintR = stage.querySelector('#plushGlintR');
  const elMouthOpen = stage.querySelector('#plushMouthOpen');
  const elSparkles = stage.querySelector('#plushSparkles');

  const state = {
    mood: 'idle',
    isPlaying: false,
    mouseX: window.innerWidth * 0.5,
    mouseY: window.innerHeight * 0.5,
    lookX: 0,
    lookY: 0,
    blinkTimer: 2.4,
    blinkProgress: 0,
    talkTimeLeft: 0,
    pokeTimeLeft: 0,
    ponyAngle: 0,
    ponyVel: 0,
    prevHeadRot: 0,
  };

  function onPointerMove(e) {
    state.mouseX = e.clientX;
    state.mouseY = e.clientY;
  }
  window.addEventListener('pointermove', onPointerMove, { passive: true });

  let rafId = 0;
  let lastTs = performance.now();

  function tick(now) {
    rafId = requestAnimationFrame(tick);
    const dt = Math.min((now - lastTs) / 1000, 0.05);
    lastTs = now;
    const t = now / 1000;

    // 1. Beat rhythm by mood
    const bpm =
      state.mood === 'hyped'
        ? 122
        : state.mood === 'vibing'
        ? 104
        : state.mood === 'chill'
        ? 84
        : state.mood === 'emotional'
        ? 70
        : state.mood === 'sleepy'
        ? 44
        : 62;
    const beatRad = (bpm / 60) * Math.PI * 2;
    const beatWave = state.isPlaying ? Math.sin(t * beatRad * 0.5) : Math.sin(t * 2.0) * 0.25;
    const beatHop = state.isPlaying ? Math.abs(Math.sin(t * beatRad * 0.5)) : 0;

    // 2. Squishy Plushie Poke Reaction (squash & stretch!)
    let pokeScaleX = 1;
    let pokeScaleY = 1;
    let pokeJumpY = 0;
    if (state.pokeTimeLeft > 0) {
      state.pokeTimeLeft = Math.max(0, state.pokeTimeLeft - dt);
      const p = 1 - state.pokeTimeLeft / 0.65;
      const damp = Math.exp(-p * 4.5);
      const squish = Math.sin(p * Math.PI * 3) * damp;
      pokeScaleX = 1 + squish * 0.14;
      pokeScaleY = 1 - squish * 0.14;
      pokeJumpY = -Math.sin(Math.min(1, p * 1.4) * Math.PI) * 14;
    }

    // 3. Plushie Breathing + Beat Squish
    const breath = Math.sin(t * 2.4) * 0.018;
    const beatSquish = beatHop * (state.mood === 'hyped' ? 0.045 : 0.02);
    const rootSX = (1 + breath + beatSquish * 0.6) * pokeScaleX;
    const rootSY = (1 - breath - beatSquish * 0.5) * pokeScaleY;
    const rootY = -beatHop * (state.mood === 'hyped' ? 6 : 2.5) + pokeJumpY;
    elRoot.style.transform = `translateY(${rootY.toFixed(2)}px) scale(${rootSX.toFixed(3)}, ${rootSY.toFixed(3)})`;

    // 4. Mouse Tracking for Head Tilt & Eye Glint
    const rect = stage.getBoundingClientRect();
    let targetX = 0;
    let targetY = 0;
    if (rect.width > 0) {
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.45;
      targetX = Math.max(-1, Math.min(1, (state.mouseX - cx) / 380));
      targetY = Math.max(-1, Math.min(1, (state.mouseY - cy) / 320));
    }
    state.lookX += (targetX - state.lookX) * Math.min(1, dt * 8);
    state.lookY += (targetY - state.lookY) * Math.min(1, dt * 8);

    // 5. Head Bob & Tilt
    const headRot =
      beatWave * (state.mood === 'hyped' ? 7.5 : state.mood === 'vibing' ? 6.2 : state.mood === 'chill' ? 5.0 : 3.0) +
      state.lookX * 5.5 +
      (state.mood === 'searching' ? -8 : state.mood === 'confused' ? 13 : state.mood === 'sleepy' ? -4 : 0) +
      (state.mood === 'dizzy' ? Math.sin(t * 22) * 8 : 0);
    const headNodY =
      beatHop * (state.mood === 'hyped' ? 4.0 : state.mood === 'vibing' ? 4.5 : 1.8) +
      state.lookY * 3.0 +
      (state.mood === 'buffering' ? -3 : 0);
    elHead.style.transform = `translate(${(state.lookX * 2.5).toFixed(2)}px, ${headNodY.toFixed(2)}px) rotate(${headRot.toFixed(2)}deg)`;

    // 6. Spring-Physics Ponytail wagging behind head
    const headVel = (headRot - state.prevHeadRot) / Math.max(dt, 0.008);
    state.prevHeadRot = headRot;
    const force = -state.ponyAngle * 26 - headVel * 0.14 - state.ponyVel * 4.5;
    state.ponyVel += force * dt;
    state.ponyAngle = Math.max(-16, Math.min(20, state.ponyAngle + state.ponyVel * dt));
    elPony.style.transform = `rotate(${(state.ponyAngle + beatWave * 3).toFixed(2)}deg)`;

    // 7. Eye Glint Mouse Tracking
    elGlintL.setAttribute('cx', (112 + state.lookX * 5).toFixed(1));
    elGlintL.setAttribute('cy', (192 + state.lookY * 4).toFixed(1));
    elGlintR.setAttribute('cx', (206 + state.lookX * 5).toFixed(1));
    elGlintR.setAttribute('cy', (192 + state.lookY * 4).toFixed(1));

    // 8. Automatic Eye Blinking & Distinct Mood Facial Expressions!
    state.blinkTimer -= dt;
    if (state.blinkTimer <= 0) {
      state.blinkProgress = 0.15;
      state.blinkTimer = 2.6 + Math.random() * 3.2;
    }
    if (state.blinkProgress > 0) {
      state.blinkProgress = Math.max(0, state.blinkProgress - dt);
    }
    const isChill = state.mood === 'chill' && state.pokeTimeLeft <= 0;
    const isDeep = state.mood === 'emotional' && state.pokeTimeLeft <= 0;
    const isVibing = state.mood === 'vibing' && state.pokeTimeLeft <= 0;
    const isSleepy = state.mood === 'sleepy' && state.pokeTimeLeft <= 0;
    const isLoved = state.mood === 'loved';
    const isDizzy = state.mood === 'dizzy';
    const isConfused = state.mood === 'confused';
    const isBuffering = state.mood === 'buffering';
    const isHyped = ((state.mood === 'hyped' && state.isPlaying) || state.pokeTimeLeft > 0) && !isLoved && !isDizzy;
    const eyesClosed = (state.blinkProgress > 0 || isChill) && !isDizzy && !isLoved && !isSleepy;

    elEyelids.setAttribute('opacity', eyesClosed ? '1' : '0');
    elHypedFace.setAttribute('opacity', !eyesClosed && isHyped ? '1' : '0');
    elDeepFace.setAttribute('opacity', !eyesClosed && isDeep ? '1' : '0');
    elVibingHeadphones.setAttribute('opacity', isVibing ? '1' : '0');
    elVibingFace.setAttribute('opacity', !eyesClosed && isVibing ? '1' : '0');
    elSleepyFace.setAttribute('opacity', isSleepy ? '1' : '0');
    elSleepyZzz.setAttribute('opacity', isSleepy ? (0.55 + 0.4 * Math.sin(t * 2.2)).toFixed(2) : '0');
    if (isSleepy) {
      elSleepyZzz.setAttribute('transform', `translate(0, ${(-Math.abs(Math.sin(t * 1.4)) * 9).toFixed(1)})`);
    }
    elLovedFace.setAttribute('opacity', isLoved ? '1' : '0');
    elLovedHearts.setAttribute('opacity', isLoved ? (0.7 + 0.3 * Math.sin(t * 7)).toFixed(2) : '0');
    if (isLoved) {
      elLovedHearts.setAttribute('transform', `translate(0, ${(-Math.abs(Math.sin(t * 5)) * 10).toFixed(1)})`);
    }
    elDizzyFace.setAttribute('opacity', isDizzy ? '1' : '0');
    if (isDizzy) {
      const spin = ((t * 540) % 360).toFixed(1);
      elSpiralL.style.transform = `rotate(${spin}deg)`;
      elSpiralR.style.transform = `rotate(${-spin}deg)`;
    }
    elConfusedFace.setAttribute('opacity', isConfused ? '1' : '0');
    elBufferingFace.setAttribute('opacity', isBuffering ? '1' : '0');
    if (isBuffering) {
      elBufferSpin.style.transform = `rotate(${((t * 360) % 360).toFixed(1)}deg)`;
    }
    elChillNotes.setAttribute('opacity', isChill ? (0.65 + 0.35 * Math.sin(t * 4)).toFixed(2) : '0');
    if (isChill) {
      elChillNotes.setAttribute('transform', `translate(0, ${(Math.sin(t * 3.5) * 6).toFixed(1)})`);
    }

    // 9. Real-Time Lip-Sync & Mood Mouth
    if (state.talkTimeLeft > 0) {
      state.talkTimeLeft = Math.max(0, state.talkTimeLeft - dt);
      const open = Math.sin(t * 24) > -0.1;
      elMouthOpen.setAttribute('opacity', open ? '1' : '0');
    } else if (isHyped) {
      elMouthOpen.setAttribute('opacity', '1');
    } else {
      elMouthOpen.setAttribute('opacity', '0');
    }

    // 10. Floating Persona Sparkles
    const sparkAlpha =
      state.pokeTimeLeft > 0
        ? Math.min(1, state.pokeTimeLeft * 2.5)
        : state.mood === 'hyped' && state.isPlaying
        ? 0.4 + 0.45 * Math.sin(t * 7)
        : 0;
    elSparkles.setAttribute('opacity', sparkAlpha.toFixed(2));
  }

  rafId = requestAnimationFrame(tick);

  return {
    update({ mood, isPlaying }) {
      state.mood = mood || 'idle';
      state.isPlaying = Boolean(isPlaying);
    },
    triggerTalk(durationSec = 1.6) {
      state.talkTimeLeft = Math.max(state.talkTimeLeft, durationSec);
    },
    triggerPoke() {
      state.pokeTimeLeft = 0.65;
      state.talkTimeLeft = Math.max(state.talkTimeLeft, 1.1);
      state.ponyVel += 110;
    },
    destroy() {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
    },
  };
}
