import {
  playerState,
  libraryState,
  getActiveTrack,
  addOrSelectAlbumOnShelf,
} from './store.js';
import { triggerMountAlbum } from './radialShelf.js';
import { createKasumiRig2D } from './kasumiRig2d.js';

const MOODS = {
  hyped: {
    tag: 'MOOD: HYPED 🔥',
    lines: [
      (t) => t ? `"Senpai! Nhịp bài <b>${t.title}</b> cháy quá đi mất! Đứng dậy quẩy thôi nào!"` : `"Chọn một đĩa vinyl trên kệ đi Senpai! Mình sẵn sàng quẩy rồi nè!"`,
      (t, a) => t ? `"Đoạn drop của <b>${t.title}</b> nghe trên đĩa than đã tai thật sự! Bật thêm album <b>${a?.title || 'này'}</b> nữa đi Senpai!"` : `"Không khí hôm nay sung quá! Rút một đĩa rock hay acid jazz nhé?"`,
      (t) => t ? `"Hết sảy con bà bảy! <b>${t.title}</b> làm mình muốn nhảy như Phantom Thieves luôn á ★"` : `"Năng lượng tràn đầy rồi Senpai ơi!"`,
      (t) => t ? `"Bật max volume bài <b>${t.title}</b> đi Senpai! Nhịp bass rung cả kim đĩa luôn kìa!"` : `"Mâm xoay sẵn sàng rồi, lên nhạc thôi!"`,
      (t) => t ? `"Bài <b>${t.title}</b> này mà nghe lúc chạy deadline hay chơi game thì bao tỉnh ngủ!"` : `"Tìm thử bài tủ của Senpai trên YouTube Music xem sao!"`,
    ],
  },
  chill: {
    tag: 'MOOD: CHILL ☕',
    lines: [
      (t) => t ? `"Giai điệu <b>${t.title}</b> êm thật đấy... như ngồi quán Leblanc nhâm nhi cà phê ngày mưa vậy."` : `"Không khí thật thư giãn... Senpai muốn nghe một đĩa jazz không?"`,
      (t) => t ? `"Nghe <b>${t.title}</b> thấy nhẹ đầu hẳn ra luôn... Senpai nghỉ ngơi một lát nhé ☕"` : `"Thả lỏng vai một chút rồi xoay đĩa nghe nhạc chill thôi nào."`,
      (t) => t ? `"Tiếng nhạc <b>${t.title}</b> xoay đều đều nghe bình yên ghê, đúng chuẩn chiều thứ bảy."` : `"Mình thích mấy bản lo-fi dịu nhẹ trên kệ lắm đó!"`,
      (t, a) => t ? `"Album <b>${a?.title || 'này'}</b> có bài <b>${t.title}</b> chill hết nấc, để nghe nền học bài/làm việc là chuẩn bài!"` : `"Nghe chút nhạc êm dịu cho đỡ căng thẳng nhé Senpai."`,
      (t) => t ? `"Nhắm mắt lại nghe hết đoạn solo trong <b>${t.title}</b> đi Senpai... thư thái cực kỳ ♫"` : `"Chậm lại một nhịp cùng đĩa than nhé!"`,
    ],
  },
  emotional: {
    tag: 'MOOD: DEEP 🌙',
    lines: [
      (t) => t ? `"Đoạn này trong <b>${t.title}</b> sâu lắng quá Senpai ơi... tim mình cứ rưng rưng theo luôn."` : `"Đêm nay thật hợp để nghe những bản ballad trên đĩa than..."`,
      (t, a) => t ? `"<b>${t.title}</b> nghe hoài niệm thật... Senpai nhớ lưu album <b>${a?.title || 'này'}</b> vào Kệ để dành nghe lại nhé!"` : `"Có những giai điệu chỉ nghe lúc yên tĩnh mới thấm hết được..."`,
      (t) => t ? `"Lời ca trong <b>${t.title}</b> chạm đúng tâm trạng quá... Senpai có đang nhớ ai không đấy? 🌙"` : `"Mình sẽ ngồi đây nghe cùng Senpai tới khuya luôn."`,
      (t) => t ? `"Nghe <b>${t.title}</b> vào lúc trời tối làm mọi thứ chậm lại hẳn... sâu sắc quá đi."` : `"Một bản nhạc buồn nhưng đẹp thật sự..."`,
      (t) => t ? `"Đừng tua qua <b>${t.title}</b> nha Senpai, nghe trọn vẹn đoạn kết mới thấy hết cái hồn của bài hát!"` : `"Âm thanh đĩa than làm mấy bài ballad càng thêm da diết."`,
    ],
  },
  vibing: {
    tag: 'MOOD: IN THE ZONE 🎧',
    lines: [
      (t) => t ? `"Đeo tai nghe vào rồi nè! Nhịp groove của <b>${t.title}</b> cuốn cực kỳ luôn Senpai 🎧"` : `"Nhịp này vừa khéo để lắc lư theo điệu nhạc đó!"`,
      (t) => t ? `"<b>${t.title}</b> bắt tai ghê, Sumi đang bắt nhịp chuẩn từng phách luôn đây~"` : `"In the zone rồi Senpai ơi!"`,
    ],
  },
  sleepy: {
    tag: 'MOOD: ON HOLD ⏸️',
    lines: [
      (t) => t ? `"Ngáp... <b>${t.title}</b> đang tạm dừng rồi, Senpai đi pha nước hả? zZz..."` : `"Đợi Senpai bấm phát lại mà mắt Sumi muốn díp lại luôn nè... zZz"`,
      () => `"Tạm nghỉ một chút cũng tốt đó Senpai... khi nào muốn nghe tiếp thì gọi mình nha ⏸️"`,
    ],
  },
  loved: {
    tag: 'MOOD: FAVORITED 💖',
    lines: [
      (t) => t ? `"Á! Senpai thích bài <b>${t.title}</b> hả? Lưu vào kệ là chuẩn gu rồi đó! 💖"` : `"Đã thả tim cất giữ cẩn thận vào bộ sưu tập cho Senpai rồi nha! 💖"`,
      () => `"Yayy! Thêm một đĩa xịn vào gia tài Phantom Vinyl của Senpai nè! ♥"`,
    ],
  },
  dizzy: {
    tag: 'MOOD: SCRATCHING 💿',
    lines: [
      () => `"Oái oái!! Senpai chà đĩa nhanh quá Sumi chóng mặt luôn rồi nè @ @ 💿"`,
      () => `"Woa woa~ Đĩa xoay vù vù như DJ chuyên nghiệp luôn á Senpai! @"`,
    ],
  },
  confused: {
    tag: 'MOOD: GLITCH ⚠️',
    lines: [
      () => `"Ủa? Bài này bị YouTube chặn nhúng hoặc chưa tìm thấy rồi Senpai ơi... thử bài khác nhé! ?"`,
      () => `"Hả? Tín hiệu hơi trục trặc xíu, Senpai kiểm tra lại tên bài hoặc thử lại nha ⚠️"`,
    ],
  },
  buffering: {
    tag: 'MOOD: LOADING ⏳',
    lines: [
      (t) => t ? `"Suỵt... đang dò tín hiệu stream cho <b>${t.title}</b> nè, chờ xíu nha Senpai ⏳"` : `"Đang kéo luồng nhạc về mâm xoay, sắp xong rồi..."`,
    ],
  },
  searching: {
    tag: 'MOOD: SEARCHING 🔍',
    lines: [
      () => `"Đợi xíu nhé Senpai! Sumi đang lục tung YouTube Music để tìm đúng Album Vinyl có bài đó..."`,
      () => `"Đang dò tìm đĩa gốc chứa bài hát Senpai cần nè, chờ một nhịp nha!"`,
    ],
  },
  idle: {
    tag: 'MOOD: READY ★',
    lines: [
      () => getTimeGreeting(),
      () => `"Xoay kệ đĩa phía trên bằng chuột hoặc phím ← → rồi bấm <b>RÚT ĐĨA</b> để nghe nhé Senpai!"`,
      () => `"Senpai có thể bấm <b>ÉP ĐĨA RIÊNG</b> để tự gom các bài yêu thích thành 1 chiếc đĩa vinyl độc quyền đó!"`,
      () => `"Muốn nghe lại playlist trên YouTube Music của Senpai? Bấm <b>+ LƯU YT MUSIC</b> để kéo bộ sưu tập về kệ nha!"`,
      () => `"Mình dõi theo con trỏ chuột của Senpai suốt đấy... thử chọc nhẹ vào mình xem nào! ★"`,
    ],
  },
};

const POKE_LINES = [
  `"Á! Nhột quá Senpai ơi~ Đừng chọc vào má Sumi nữa mà! >.<"`,
  `"Hì hì, Senpai gọi Sumi có chuyện gì thế? Muốn đổi bài khác à?"`,
  `"Này này~ Mình là mascot xịn chứ không phải thú bông để bóp đâu nha (dù trông hơi giống thật)!"`,
  `"Senpai bấm nút <b>Nghe đề xuất</b> đi, Sumi tìm cho một bài cực hợp gu nè!"`,
  `"Chào Senpai! Hôm nay tâm trạng của Senpai hợp nghe nhạc gì nào? ★"`,
];

function getTimeGreeting() {
  const h = new Date().getHours();
  if (h >= 5 && h < 11) return `"Chào buổi sáng Senpai! Làm một tách cà phê và mở đĩa vinyl khởi động ngày mới nhé! ☀️"`;
  if (h >= 11 && h < 14) return `"Buổi trưa rồi Senpai ơi! Nghỉ tay chút rồi nghe vài bài chill cho tỉnh táo nha ☕"`;
  if (h >= 14 && h < 18) return `"Chiều rồi nè Senpai! Ánh hoàng hôn này mà nghe City Pop hay Jazz trên đĩa than là hết ý!"`;
  if (h >= 18 && h < 23) return `"Buổi tối vui vẻ Senpai! Đã đến giờ Phantom Thieves lên nhạc rồi đó ★"`;
  return `"Khuya rồi mà Senpai vẫn còn thức à? Để Sumi mở nhạc êm êm nghe cùng Senpai nha 🌙"`;
}

let overrideMood = null;
let reactionMood = null;
let reactionTimer = null;
let customToast = '';
let isSearchingFlag = false;
let isBufferingFlag = false;
let isSleepyPaused = false;
let pauseSleepyTimer = null;
let wasPausedState = false;
let bubbleMinimized = typeof window !== 'undefined' && window.innerWidth < 768;
let rigInstance = null;
let lastSpeechText = '';
let lastTrackVideoId = '';
let lastLineIdx = -1;
let mascotRootRef = null;
const MASCOT_POS_KEY = 'phantom_mascot_pos_v1';

function pickLine(moodKey, track, album) {
  const pool = MOODS[moodKey]?.lines || MOODS.idle.lines;
  let idx = Math.floor(Math.random() * pool.length);
  if (pool.length > 1 && idx === lastLineIdx) {
    idx = (idx + 1) % pool.length;
  }
  lastLineIdx = idx;
  return pool[idx](track, album);
}

function inferTrackMood(track) {
  if (!track) return 'idle';
  const text = `${track.title || ''} ${track.artist || ''}`.toLowerCase();
  // Emotional / ballad / wistful keywords (EN + VI)
  if (/(nothing without|die for you|tears|goodbye|sad|believe|cry|heart|soul|wish|love|lonely|alone|broken|hurt|buồn|nhớ|khóc|đau|chia tay|mưa|xa nhau|memories|secret|true colors|ordinary|attention)/.test(text)) {
    return 'emotional';
  }
  // Chill / smooth / night / lofi / R&B keywords (EN + VI)
  if (/(rain|night|mask|chill|lofi|moon|blue|dream|feather|horizon|quiet|slow|coffee|breeze|alley|midnight|sidewalks|all i know|stargirl|reminder|chill|êm|đêm|chiều|mơ|jazz|piano|acoustic)/.test(text)) {
    return 'chill';
  }
  // Groove / vibing R&B / Pop / Funk / City Pop keywords
  if (/(groove|funk|pop|soul|r&b|rnb|disco|city|vibe|feel|love|kiss|sunday|magic|neon|electric|ride|smooth|baby|touch|take on me|blinding)/.test(text)) {
    return 'vibing';
  }
  // High-energy / hyped keywords
  if (/(starboy|party|monster|false alarm|rockin|take over|wake up|colors|surprise|rivers|idol|lucky|full moon|mass destruction|going down|dance|fire|run|burn|remix|beat)/.test(text)) {
    return 'hyped';
  }
  if (track.mood && ['hyped', 'vibing', 'chill', 'emotional'].includes(track.mood)) {
    return track.mood;
  }
  // Deterministic fallback variety from title hash so tracks in any album have distinct moods
  let hash = 0;
  for (let i = 0; i < text.length; i++) hash = (hash * 31 + text.charCodeAt(i)) | 0;
  const pool = ['hyped', 'vibing', 'chill', 'emotional'];
  return pool[Math.abs(hash) % pool.length];
}

export function setMascotSearching(val) {
  isSearchingFlag = Boolean(val);
}

export function setMascotBuffering(val) {
  if (isBufferingFlag === Boolean(val)) return;
  isBufferingFlag = Boolean(val);
  if (mascotRootRef) renderKasumiMascot(mascotRootRef);
}

export function setMascotMessage(msg) {
  customToast = msg;
}

export function triggerMascotReaction(moodKey, durationMs = 2400, toastHtml = '') {
  reactionMood = moodKey;
  if (toastHtml) customToast = toastHtml;
  if (reactionTimer) clearTimeout(reactionTimer);
  reactionTimer = setTimeout(() => {
    reactionMood = null;
    if (toastHtml && customToast === toastHtml) customToast = '';
    if (mascotRootRef) renderKasumiMascot(mascotRootRef);
  }, durationMs);
  if (mascotRootRef) renderKasumiMascot(mascotRootRef);
}

function cycleMood() {
  customToast = '';
  reactionMood = null;
  const keys = ['hyped', 'vibing', 'chill', 'emotional', 'idle'];
  const idx = keys.indexOf(overrideMood || 'hyped');
  overrideMood = keys[(idx + 1) % keys.length];
}

function applyMascotPosition(rootEl, x, y) {
  const rect = rootEl.getBoundingClientRect();
  const w = rect.width || 120;
  const h = rect.height || 150;
  const clampedX = Math.max(8, Math.min(window.innerWidth - w - 8, x));
  const clampedY = Math.max(8, Math.min(window.innerHeight - h - 8, y));
  rootEl.style.left = `${Math.round(clampedX)}px`;
  rootEl.style.top = `${Math.round(clampedY)}px`;
  rootEl.style.right = 'auto';
  rootEl.style.bottom = 'auto';

  // Flip speech bubble side if Sumi is on the left half of screen
  const shell = rootEl.querySelector('#sumiMascotShell');
  if (shell) {
    const onLeft = clampedX + w / 2 < window.innerWidth * 0.45;
    shell.classList.toggle('flex-row-reverse', onLeft);
  }
  return { x: clampedX, y: clampedY };
}

function enableMascotDragging(rootEl) {
  try {
    const saved = JSON.parse(localStorage.getItem(MASCOT_POS_KEY) || 'null');
    if (saved && typeof saved.x === 'number' && typeof saved.y === 'number') {
      requestAnimationFrame(() => applyMascotPosition(rootEl, saved.x, saved.y));
    }
  } catch {
    // ignore
  }

  window.addEventListener('resize', () => {
    if (rootEl.style.left && rootEl.style.top) {
      applyMascotPosition(rootEl, parseFloat(rootEl.style.left), parseFloat(rootEl.style.top));
    }
  });

  const dragTarget = rootEl.querySelector('#btnMascotAvatar');
  if (!dragTarget) return;
  dragTarget.style.touchAction = 'none';
  dragTarget.style.cursor = 'grab';

  let dragging = false;
  let moved = false;
  let startX = 0;
  let startY = 0;
  let originLeft = 0;
  let originTop = 0;

  dragTarget.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    dragging = true;
    moved = false;
    startX = e.clientX;
    startY = e.clientY;
    const rect = rootEl.getBoundingClientRect();
    originLeft = rect.left;
    originTop = rect.top;
    dragTarget.style.cursor = 'grabbing';
    dragTarget.setPointerCapture(e.pointerId);
  });

  dragTarget.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (!moved && Math.hypot(dx, dy) >= 6) {
      moved = true;
    }
    if (moved) {
      applyMascotPosition(rootEl, originLeft + dx, originTop + dy);
    }
  });

  const endDrag = (e) => {
    if (!dragging) return;
    dragging = false;
    dragTarget.style.cursor = 'grab';
    try {
      dragTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    if (moved) {
      rootEl.dataset.justDragged = '1';
      setTimeout(() => {
        delete rootEl.dataset.justDragged;
      }, 60);
      const pos = applyMascotPosition(rootEl, parseFloat(rootEl.style.left), parseFloat(rootEl.style.top));
      try {
        localStorage.setItem(MASCOT_POS_KEY, JSON.stringify(pos));
      } catch {
        // ignore
      }
    }
  };
  dragTarget.addEventListener('pointerup', endDrag);
  dragTarget.addEventListener('pointercancel', endDrag);
}

export function renderKasumiMascot(rootEl) {
  if (!rootEl) return;
  mascotRootRef = rootEl;

  const track = getActiveTrack();
  const album = playerState.activeAlbum;

  // Pause -> Sleepy after 15 seconds on hold; wake up immediately when playing
  const isPausedWithAlbum = Boolean(album) && !playerState.isPlaying;
  if (isPausedWithAlbum && !wasPausedState) {
    wasPausedState = true;
    if (pauseSleepyTimer) clearTimeout(pauseSleepyTimer);
    pauseSleepyTimer = setTimeout(() => {
      if (playerState.activeAlbum && !playerState.isPlaying) {
        isSleepyPaused = true;
        renderKasumiMascot(rootEl);
      }
    }, 15000);
  } else if (!isPausedWithAlbum) {
    wasPausedState = false;
    isSleepyPaused = false;
    if (pauseSleepyTimer) {
      clearTimeout(pauseSleepyTimer);
      pauseSleepyTimer = null;
    }
  }

  // Reset manual mood override automatically whenever user switches to a different song!
  const curVid = track?.videoId || '';
  if (curVid && curVid !== lastTrackVideoId) {
    lastTrackVideoId = curVid;
    overrideMood = null;
    customToast = '';
  }

  const autoMood = track ? inferTrackMood(track) : album ? 'chill' : 'idle';
  const moodKey = isSearchingFlag
    ? 'searching'
    : reactionMood ||
      (isBufferingFlag && playerState.isPlaying
        ? 'buffering'
        : isSleepyPaused
        ? 'sleepy'
        : overrideMood || (track && playerState.isPlaying ? autoMood : album ? 'chill' : 'idle'));
  const mood = MOODS[moodKey] || MOODS.idle;
  const speechHtml = customToast || pickLine(moodKey, track, album);

  // Build wrapper & mount 60fps Live2D rig ONCE so physics & animations never reset on state updates!
  if (!rootEl.querySelector('#sumiMascotShell')) {
    rootEl.innerHTML = `
      <div id="sumiMascotShell" class="flex items-end gap-2 sm:gap-3 max-w-[400px]">
        <!-- Persona Speech Bubble -->
        <div id="sumiSpeechBubble" class="bg-black/88 backdrop-blur-md p-3.5 text-xs relative shadow-2xl mb-2 rounded-sm" style="box-shadow: inset 4px 0 0 var(--accent), 0 18px 40px rgba(0,0,0,0.72);">
          <div class="flex items-center justify-between gap-2 mb-1.5">
            <span class="font-display-p5 text-sm text-[var(--accent)] tracking-wider">★ SUMI-CHAN</span>
            <div class="flex items-center gap-1.5">
              <span id="sumiMoodTag" class="font-mono text-[10px] bg-white/10 px-2 py-0.5 rounded-xs"></span>
              <button id="btnMinimizeMascot" class="text-[11px] font-black text-zinc-400 hover:text-white px-1">_</button>
            </div>
          </div>

          <p id="sumiSpeechText" class="text-white leading-snug text-xs"></p>

          <div class="mt-2.5 flex items-center gap-2 flex-wrap">
            <button id="btnMascotRecommend" class="p5-cut-btn bg-[var(--accent)] text-white font-black px-2.5 py-1 text-[11px] hover:brightness-110 transition">
              ▶ Nghe đề xuất
            </button>
            <button id="btnMascotCycleMood" class="bg-white/10 px-2.5 py-1 text-[11px] text-zinc-300 hover:text-white transition">
              Đổi cảm xúc
            </button>
          </div>
        </div>

        <!-- Real-Time 60fps Interactive 2D Rig Mount -->
        <button id="btnMascotAvatar" title="Click để tương tác với Sumi-chan (Live 2D)" class="shrink-0 relative focus:outline-none cursor-pointer"></button>
      </div>
    `;

    const avatarHost = rootEl.querySelector('#btnMascotAvatar');
    rigInstance = createKasumiRig2D(avatarHost);

    rootEl.querySelector('#btnMinimizeMascot')?.addEventListener('click', () => {
      bubbleMinimized = true;
      renderKasumiMascot(rootEl);
    });

    avatarHost?.addEventListener('click', () => {
      if (rootEl.dataset.justDragged) return;
      rigInstance?.triggerPoke();
      if (bubbleMinimized) {
        bubbleMinimized = false;
      } else {
        customToast = POKE_LINES[Math.floor(Math.random() * POKE_LINES.length)];
      }
      renderKasumiMascot(rootEl);
    });

    enableMascotDragging(rootEl);

    rootEl.querySelector('#btnMascotCycleMood')?.addEventListener('click', () => {
      rigInstance?.triggerPoke();
      cycleMood();
      renderKasumiMascot(rootEl);
    });

    rootEl.querySelector('#btnMascotRecommend')?.addEventListener('click', async () => {
      customToast = '';
      rigInstance?.triggerTalk(1.8);
      const activeTrack = getActiveTrack();
      if (activeTrack?.videoId) {
        try {
          const res = await fetch(`/api/related/${encodeURIComponent(activeTrack.videoId)}`);
          const data = await res.json();
          const picks = data.tracks || [];
          if (picks.length > 0) {
            const pick = picks[Math.floor(Math.random() * Math.min(4, picks.length))];
            if (pick.albumBrowseId) {
              const albRes = await fetch(`/api/album/${encodeURIComponent(pick.albumBrowseId)}`);
              const fullAlb = await albRes.json();
              if (fullAlb?.tracks?.length) {
                const added = addOrSelectAlbumOnShelf(fullAlb);
                const tIdx = Math.max(0, added.tracks.findIndex((t) => t.videoId === pick.videoId));
                customToast = `"Đây rồi! Đĩa <b>${added.title}</b> có bài <b>${pick.title}</b> hợp gu Senpai cực kỳ luôn!"`;
                triggerMountAlbum(added, tIdx);
                return;
              }
            }
            const recAlbum = {
              id: `rec-${pick.videoId}`,
              title: pick.albumTitle || `${pick.title} (Sumi's Pick)`,
              artist: pick.artist,
              year: 'REC',
              genre: 'SUMI RECOMMENDATION',
              coverUrl: pick.coverUrl,
              accentGradient: 'linear-gradient(135deg, #e60012 0%, #111114 70%)',
              vinylColor: 'classic-black',
              isCustom: false,
              tracks: picks.slice(0, 4),
            };
            const added = addOrSelectAlbumOnShelf(recAlbum);
            customToast = `"Mình vừa tìm được đĩa <b>${added.title}</b> trên YouTube Music cho Senpai nè! ★"`;
            triggerMountAlbum(added, 0);
            return;
          }
        } catch {
          // Fallback to picking another album on shelf
        }
      }

      const list = libraryState.albums;
      if (list.length > 0) {
        const curIdx = list.findIndex((a) => a.id === playerState.activeAlbum?.id);
        const nextAlb = list[(curIdx + 1) % list.length];
        customToast = `"Thử đổi gió sang đĩa <b>${nextAlb.title}</b> trên kệ nhé Senpai!"`;
        triggerMountAlbum(nextAlb, 0);
      }
    });
  }

  // Patch live text & rig state without recreating DOM!
  const bubble = rootEl.querySelector('#sumiSpeechBubble');
  const tagEl = rootEl.querySelector('#sumiMoodTag');
  const textEl = rootEl.querySelector('#sumiSpeechText');

  if (bubble) bubble.classList.toggle('hidden', bubbleMinimized);
  if (tagEl) tagEl.textContent = mood.tag;
  if (textEl && lastSpeechText !== speechHtml) {
    lastSpeechText = speechHtml;
    textEl.innerHTML = speechHtml;
    rigInstance?.triggerTalk(1.5);
  }

  rigInstance?.update({
    mood: moodKey,
    isPlaying: playerState.isPlaying,
  });
}
