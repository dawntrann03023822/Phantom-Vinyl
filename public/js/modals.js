import {
  libraryState,
  playerState,
  authState,
  removeDraftTrack,
  createCustomVinylAlbum,
  toggleSaveAlbum,
  addOrSelectAlbumOnShelf,
  setAuthSession,
  logoutAuthSession,
} from './store.js';
import { triggerMountAlbum } from './radialShelf.js';

const YT_TOKEN_STORAGE = 'phantom_yt_oauth_token';

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function openCustomVinylModal(modalsRoot, onDone) {
  if (!modalsRoot) return;
  let selectedColor = 'translucent-crimson';

  // Build quick-add pool from existing albums if draft is empty
  const poolTracks = [];
  for (const alb of libraryState.albums.slice(0, 4)) {
    for (const t of alb.tracks.slice(0, 3)) {
      poolTracks.push({ ...t, coverUrl: t.coverUrl || alb.coverUrl });
    }
  }

  function render() {
    const draft = libraryState.customDraftTracks;

    modalsRoot.innerHTML = `
      <div class="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
        <div class="bg-[var(--bg-panel)]/95 max-w-2xl w-full p-5 sm:p-6 p5-hard-shadow max-h-[90vh] overflow-y-auto">
          <div class="flex items-center justify-between pb-3 border-b border-white/15">
            <div>
              <h2 class="font-display-p5 text-2xl italic text-[var(--accent)]">💿 ÉP ĐĨA VINYL CÁ NHÂN (CUSTOM PRESS)</h2>
              <p class="text-xs text-[var(--ink-muted)]">Gom các bài đơn lẻ yêu thích thành 1 Album Vinyl riêng, chọn màu đĩa và lưu lên YouTube Music.</p>
            </div>
            <button id="closeCustomModal" class="text-lg font-black text-[var(--ink-muted)] hover:text-white px-2">✕</button>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
            <div class="space-y-3">
              <div>
                <label class="block text-xs font-black uppercase text-[var(--ink-muted)] mb-1">Tên Album Vinyl</label>
                <input id="cvTitle" type="text" value="Phantom Late Night Mix" class="w-full bg-black/75 border border-white/25 px-3 py-2 text-xs text-white focus:border-[var(--accent)] focus:outline-none" />
              </div>
              <div>
                <label class="block text-xs font-black uppercase text-[var(--ink-muted)] mb-1">Nghệ sĩ / Nhãn đĩa</label>
                <input id="cvArtist" type="text" value="My Custom Pressing" class="w-full bg-black/75 border border-white/25 px-3 py-2 text-xs text-white focus:border-[var(--accent)] focus:outline-none" />
              </div>
              <div>
                <label class="block text-xs font-black uppercase text-[var(--ink-muted)] mb-1.5">Màu phôi đĩa Vinyl 3D</label>
                <div class="grid grid-cols-3 gap-2 text-xs font-black">
                  <button type="button" data-color="classic-black" class="cv-color-btn py-2 px-2 border-2 ${selectedColor === 'classic-black' ? 'border-[var(--accent)] bg-zinc-900' : 'border-white/20 bg-black/60'}">
                    ⚫ Đen Classic
                  </button>
                  <button type="button" data-color="translucent-crimson" class="cv-color-btn py-2 px-2 border-2 ${selectedColor === 'translucent-crimson' ? 'border-[var(--accent)] bg-red-950/70' : 'border-white/20 bg-black/60'}">
                    🔴 Đỏ Trong
                  </button>
                  <button type="button" data-color="neon-cyan" class="cv-color-btn py-2 px-2 border-2 ${selectedColor === 'neon-cyan' ? 'border-[var(--accent)] bg-cyan-950/70' : 'border-white/20 bg-black/60'}">
                    🔵 Cyan Neon
                  </button>
                </div>
              </div>
            </div>

            <!-- Selected Tracks List -->
            <div class="bg-black/55 border border-white/15 p-3 flex flex-col justify-between">
              <div>
                <div class="text-xs font-black uppercase text-[var(--accent)] mb-2">
                  BÀI HÁT TRONG ĐĨA (${draft.length} bài)
                </div>
                <div class="space-y-1.5 max-h-40 overflow-y-auto">
                  ${
                    draft.length === 0
                      ? '<div class="text-xs text-[var(--ink-muted)] italic">Chưa chọn bài nào. Chọn nhanh ở bên dưới hoặc từ thanh Tìm kiếm (+ Ép đĩa)!</div>'
                      : draft
                          .map(
                            (t) => `
                            <div class="flex items-center justify-between gap-2 bg-white/5 px-2 py-1 text-xs">
                              <span class="truncate">♫ ${escapeHtml(t.title)}</span>
                              <button type="button" data-rm-draft="${escapeHtml(t.videoId)}" class="text-red-400 font-black hover:text-red-300">✕</button>
                            </div>
                          `
                          )
                          .join('')
                  }
                </div>
              </div>
            </div>
          </div>

          <!-- Quick Add Pool -->
          <div class="mt-4 pt-3 border-t border-white/15">
            <div class="text-xs font-black uppercase text-[var(--ink-muted)] mb-2">
              + THÊM NHANH BÀI TỪ KỆ ĐĨA HIỆN CÓ
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-32 overflow-y-auto">
              ${poolTracks
                .map((t, i) => {
                  const already = draft.some((d) => d.videoId === t.videoId);
                  return `
                    <button type="button" data-add-pool="${i}" class="text-left px-2.5 py-1.5 text-xs border ${already ? 'border-[var(--accent)] bg-[var(--accent)]/15' : 'border-white/15 bg-black/50 hover:border-[var(--accent)]'} flex items-center justify-between gap-2">
                      <span class="truncate">${escapeHtml(t.title)} — <span class="opacity-65">${escapeHtml(t.artist)}</span></span>
                      <span class="font-black text-[var(--accent)] shrink-0">${already ? '✓' : '+'}</span>
                    </button>
                  `;
                })
                .join('')}
            </div>
          </div>

          <div class="mt-5 flex flex-wrap items-center justify-end gap-3">
            <button id="btnPressAndPlay" class="p5-cut-btn bg-[var(--accent)] text-black font-display-p5 text-base px-6 py-2 hover:brightness-110 transition">
              💿 ÉP ĐĨA &amp; PHÁT NGAY
            </button>
          </div>
        </div>
      </div>
    `;

    modalsRoot.querySelector('#closeCustomModal').onclick = () => (modalsRoot.innerHTML = '');

    modalsRoot.querySelectorAll('.cv-color-btn').forEach((b) => {
      b.onclick = () => {
        selectedColor = b.getAttribute('data-color');
        render();
      };
    });

    modalsRoot.querySelectorAll('[data-rm-draft]').forEach((b) => {
      b.onclick = () => {
        removeDraftTrack(b.getAttribute('data-rm-draft'));
        render();
      };
    });

    modalsRoot.querySelectorAll('[data-add-pool]').forEach((b) => {
      b.onclick = () => {
        const t = poolTracks[Number(b.getAttribute('data-add-pool'))];
        if (t && !libraryState.customDraftTracks.some((d) => d.videoId === t.videoId)) {
          libraryState.customDraftTracks.push(t);
          render();
        }
      };
    });

    modalsRoot.querySelector('#btnPressAndPlay').onclick = () => {
      if (libraryState.customDraftTracks.length === 0) {
        alert('Hãy thêm ít nhất 1 bài hát vào đĩa Custom Vinyl nhé!');
        return;
      }
      const title = modalsRoot.querySelector('#cvTitle').value;
      const artist = modalsRoot.querySelector('#cvArtist').value;
      const created = createCustomVinylAlbum({
        title,
        artist,
        vinylColor: selectedColor,
        tracks: libraryState.customDraftTracks,
      });
      modalsRoot.innerHTML = '';
      triggerMountAlbum(created, 0);
      onDone?.(`Đã ép xong đĩa "${created.title}" và gắn lên máy phát!`);
    };
  }

  render();
}

export async function openSaveYouTubeModal(modalsRoot, onDone) {
  if (!modalsRoot) return;
  const targetAlbum =
    playerState.activeAlbum || libraryState.albums[libraryState.shelfCenterIdx] || libraryState.albums[0];

  let statusInfo = { oauthConfigured: false, authUrl: null };
  try {
    const r = await fetch('/api/yt-sync/status');
    statusInfo = await r.json();
  } catch {
    // ignore
  }

  let activeTab = 'import'; // 'export' | 'import' (default to showing import or export cleanly)
  if (targetAlbum && playerState.viewMode === 'player') activeTab = 'export';
  let loadedPlaylists = [];
  let connectedChannel = null;
  let exportTargetMode = 'new'; // 'new' | 'existing'
  let selectedPlaylistId = '';
  let manualPlaylistInput = '';
  const allTracks = targetAlbum?.tracks || [];
  const selectedTrackIds = new Set(allTracks.map((t) => t.videoId).filter(Boolean));
  let savedToken = localStorage.getItem(YT_TOKEN_STORAGE) || '';
  let playlistsLoading = false;

  async function fetchUserPlaylistsQuiet() {
    if (!savedToken || playlistsLoading) return;
    playlistsLoading = true;
    try {
      const res = await fetch('/api/yt-sync/playlists', {
        headers: { Authorization: `Bearer ${savedToken}` },
      });
      const data = await res.json();
      if (data.ok && Array.isArray(data.playlists)) {
        loadedPlaylists = data.playlists;
        connectedChannel = data.channel || null;
        if (!selectedPlaylistId && loadedPlaylists.length > 0) {
          selectedPlaylistId = loadedPlaylists[0].playlistId;
        }
      }
    } catch {
      // ignore
    } finally {
      playlistsLoading = false;
    }
  }

  function p5HeaderSvg() {
    // 1:1 Persona 5 Royal Comic Cutout Header matching the reference:
    // Heavy upright white letters with thick black outline + select white cutout cards (NG, T, B, M, S, CH)
    // + diagonal crimson/white/black slash ribbons + double-outlined starbursts!
    const tokens = [
      { t: 'ĐỒ', x: 54, y: 66, card: false, rot: -4, size: 31 },
      { t: 'NG', x: 109, y: 63, card: true, w: 45, h: 35, rot: 4, size: 28 },
      { t: 'BỘ', x: 168, y: 62, card: false, rot: -3, size: 32 },
      { t: 'YOU', x: 238, y: 58, card: false, rot: -2, size: 30 },
      { t: 'T', x: 289, y: 55, card: true, w: 24, h: 34, rot: 5, size: 28 },
      { t: 'U', x: 314, y: 56, card: false, rot: -4, size: 30 },
      { t: 'B', x: 339, y: 54, card: true, w: 25, h: 34, rot: -3, size: 28 },
      { t: 'E', x: 363, y: 55, card: false, rot: 3, size: 30 },
      { t: 'M', x: 404, y: 51, card: true, w: 30, h: 36, rot: -5, size: 29 },
      { t: 'U', x: 432, y: 52, card: false, rot: 2, size: 30 },
      { t: 'S', x: 456, y: 50, card: true, w: 24, h: 34, rot: 4, size: 28 },
      { t: 'IC', x: 486, y: 50, card: false, rot: -3, size: 30 },
      { t: '(2', x: 526, y: 47, card: false, rot: -2, size: 29 },
      { t: 'CH', x: 565, y: 45, card: true, w: 43, h: 35, rot: 4, size: 27 },
      { t: 'IỀU)', x: 618, y: 44, card: false, rot: -2, size: 29 },
    ];

    const lettersSvg = tokens
      .map((tk) => {
        if (tk.card) {
          return `
            <g transform="translate(${tk.x}, ${tk.y}) rotate(${tk.rot})">
              <rect x="${-tk.w / 2}" y="${-tk.h + 7}" width="${tk.w}" height="${tk.h}" fill="#ffffff" stroke="#050507" stroke-width="4.5" stroke-linejoin="round" />
              <text x="0" y="0" text-anchor="middle" font-family="'Be Vietnam Pro','Montserrat','Arial Black',sans-serif" font-weight="900" font-size="${tk.size}" fill="#050507">${tk.t}</text>
            </g>
          `;
        }
        return `
          <g transform="translate(${tk.x}, ${tk.y}) rotate(${tk.rot})">
            <text x="0" y="0" text-anchor="middle" font-family="'Be Vietnam Pro','Montserrat','Arial Black',sans-serif" font-weight="900" font-size="${tk.size}" fill="#ffffff" stroke="#050507" stroke-width="9" stroke-linejoin="round" paint-order="stroke fill">${tk.t}</text>
          </g>
        `;
      })
      .join('');

    return `
      <svg viewBox="0 0 676 102" class="w-full h-auto overflow-visible select-none drop-shadow-[4px_5px_0_#000]">
        <!-- Diagonal Crimson, Black & White Persona 5 Slash Ribbons -->
        <polygon points="0,78 655,2 670,22 6,96" fill="#e60012" />
        <polygon points="10,88 662,14 674,40 16,100" fill="#050507" />
        <polygon points="18,84 656,16 660,28 22,94" fill="#ffffff" />

        <!-- Left Big Double-Outlined Starburst -->
        <g transform="translate(34, 62) rotate(-14)">
          <polygon points="0,-34 9,-11 33,-10 14,5 21,29 0,15 -21,29 -14,5 -33,-10 -9,-11" fill="#050507" stroke="#ffffff" stroke-width="4.5" stroke-linejoin="round" />
          <polygon points="0,-21 5,-7 20,-6 9,3 13,17 0,9 -13,17 -9,3 -20,-6 -5,-7" fill="none" stroke="#ffffff" stroke-width="2" />
        </g>
        <!-- Small Top-Left Accent Star -->
        <g transform="translate(122, 22) rotate(12)">
          <polygon points="0,-16 4,-5 16,-5 7,2 10,14 0,7 -10,14 -7,2 -16,-5 -4,-5" fill="#050507" stroke="#ffffff" stroke-width="3" stroke-linejoin="round" />
        </g>
        <!-- Right Double-Outlined Starburst -->
        <g transform="translate(648, 36) rotate(16)">
          <polygon points="0,-28 8,-9 28,-8 12,4 18,24 0,12 -18,24 -12,4 -28,-8 -8,-9" fill="#050507" stroke="#ffffff" stroke-width="4" stroke-linejoin="round" />
          <polygon points="0,-16 4,-5 16,-5 7,2 10,14 0,7 -10,14 -7,2 -16,-5 -4,-5" fill="none" stroke="#ffffff" stroke-width="2" />
        </g>

        <!-- Cutout Letters -->
        ${lettersSvg}
      </svg>
    `;
  }

  function renderModal(feedbackHtml = '') {
    modalsRoot.innerHTML = `
      <div class="fixed inset-0 z-50 p5-yt-modal-backdrop flex items-center justify-center p-2.5 sm:p-5">
        <div class="p5-modal-scroll relative max-w-2xl w-full max-h-[92vh] overflow-y-auto overflow-x-hidden py-4 px-2 sm:px-4">
          <!-- Top-Right Starburst CLOSE Button -->
          <button
            id="closeSaveModal"
            title="Đóng"
            class="p5-close-star-btn absolute top-1 right-1 z-30 flex flex-col items-center focus:outline-none cursor-pointer"
          >
            <svg viewBox="0 0 84 84" class="w-14 h-14 sm:w-16 sm:h-16 drop-shadow-[4px_4px_0_#000]">
              <polygon points="42,3 53,27 79,25 59,43 70,69 44,55 21,72 28,46 5,30 31,28" fill="#09090b" stroke="#ffffff" stroke-width="5" stroke-linejoin="round" />
              <line x1="31" y1="31" x2="53" y2="53" stroke="#ffffff" stroke-width="6" stroke-linecap="round" />
              <line x1="53" y1="31" x2="31" y2="53" stroke="#ffffff" stroke-width="6" stroke-linecap="round" />
            </svg>
            <span class="-mt-4 ml-5 bg-[#09090b] text-white font-display-p5 text-[11px] tracking-widest px-1.5 py-0.5 border-2 border-white rotate-[-10deg] shadow-[2px_2px_0_#000]">CLOSE</span>
          </button>

          <div class="p5-yt-modal-stage p-2 sm:p-4 pt-3 sm:pt-4">
            <!-- 1:1 Persona 5 Royal Cutout Comic SVG Header -->
            <div class="pr-14 mb-2">
              ${p5HeaderSvg()}
            </div>

            <!-- Main Skewed Tabs -->
            <div class="grid grid-cols-2 gap-2.5 mb-3.5">
              <button id="tabYtExport" class="py-2 px-2 text-[11px] sm:text-xs font-black uppercase p5-cut-btn border-b-2 border-white transition shadow-[4px_4px_0_#000] ${activeTab === 'export' ? 'p5-halftone-red text-white' : 'bg-[#09090b] text-zinc-200 hover:text-white'}">
                ▲ LƯU ALBUM LÊN YT MUSIC
              </button>
              <button id="tabYtImport" class="py-2 px-2 text-[11px] sm:text-xs font-black uppercase p5-cut-btn border-b-2 border-white transition shadow-[4px_4px_0_#000] ${activeTab === 'import' ? 'p5-halftone-red text-white' : 'bg-[#09090b] text-zinc-200 hover:text-white'}">
                ▼ LẤY ALBUM TỪ YT MUSIC
              </button>
            </div>

            <!-- Gmail / OAuth Skewed Card -->
            <div class="p5-skew-card p-3 sm:p-3.5 text-xs space-y-2 mb-4">
              ${
                authState.user
                  ? `
                    <div class="flex items-center justify-between gap-2">
                      <div class="flex items-center gap-2.5 min-w-0">
                        <div class="relative shrink-0">
                          ${authState.user.picture ? `<img src="${escapeHtml(authState.user.picture)}" class="w-9 h-9 rounded-full border-2 border-white shadow-[0_0_0_2px_#000]" />` : '<span class="text-lg">👤</span>'}
                          <span class="absolute -top-2 -left-2 text-xs text-white drop-shadow-[1px_1px_0_#e60012]">★</span>
                        </div>
                        <div class="min-w-0">
                          <div class="font-black text-white text-sm truncate">${escapeHtml(authState.user.name || 'YouTube Music User')}</div>
                          <div class="text-[11px] font-mono text-[#ff3b4e] truncate">${escapeHtml(authState.user.email)} · Kệ đĩa riêng</div>
                        </div>
                      </div>
                      <button id="btnLogoutGmail" type="button" class="p5-cut-btn shrink-0 px-3 py-1.5 bg-white text-black hover:bg-[#e60012] hover:text-white font-black text-[11px] transition shadow-[2px_2px_0_#000]">
                        Đăng xuất / Đổi Gmail
                      </button>
                    </div>
                  `
                  : `
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div class="font-black text-white">🔐 Đăng nhập Gmail (Kệ đĩa &amp; YT Music riêng)</div>
                        <div class="text-[11px] text-zinc-400">Mỗi Gmail có Kệ Đĩa Vinyl &amp; Playlist tách biệt.</div>
                      </div>
                      ${
                        statusInfo.oauthConfigured && statusInfo.authUrl
                          ? `<button id="btnConnectGoogle" type="button" class="p5-cut-btn px-3.5 py-2 bg-white text-black font-black text-xs hover:bg-[#e60012] hover:text-white transition shadow-[3px_3px_0_#000]">▶ Kết nối Google 1-Click</button>`
                          : `<span class="text-[11px] font-mono text-amber-400">Chưa điền YOUTUBE_CLIENT_ID trong .env</span>`
                      }
                    </div>
                  `
              }

              <details class="p5-diag-stripes text-[11px] text-zinc-300 leading-relaxed px-2.5 py-1.5" ${!statusInfo.oauthConfigured && !savedToken ? 'open' : ''}>
                <summary class="cursor-pointer font-bold">⚙️ Cấu hình Google OAuth (.env) hoặc dán Token thủ công</summary>
                <div class="mt-2 space-y-2">
                  <div class="text-zinc-300">
                    Điền <code class="bg-black px-1 text-white">YOUTUBE_CLIENT_ID</code> &amp; <code class="bg-black px-1">YOUTUBE_CLIENT_SECRET</code> trong <code class="bg-black px-1 text-white">.env</code> (hoặc dán Token thủ công bên dưới).
                  </div>
                  <div class="flex gap-2">
                    <input id="ytAccessToken" type="password" placeholder="Dán OAuth Access Token tại đây..." value="${escapeHtml(savedToken)}" class="flex-1 bg-black px-2.5 py-1.5 text-xs text-white focus:outline-none" />
                    <button id="btnSaveToken" type="button" class="px-3 py-1.5 bg-white text-black font-black text-[11px] hover:bg-[#e60012] hover:text-white">Lưu Token</button>
                  </div>
                </div>
              </details>
            </div>

            ${
              activeTab === 'export'
                ? `
                  <div class="space-y-3">
                    <!-- Destination Mode: Create New vs Append to Existing Playlist -->
                    <div class="grid grid-cols-2 gap-2.5 -rotate-1">
                      <button id="btnModeNewPl" type="button" class="p5-cut-btn py-2 px-2 text-xs font-black uppercase transition shadow-[4px_4px_0_#000] ${exportTargetMode === 'new' ? 'p5-halftone-red text-white' : 'bg-[#09090b] text-zinc-300 hover:text-white'}">
                        + TẠO ALBUM MỚI
                      </button>
                      <button id="btnModeExistingPl" type="button" class="p5-cut-btn py-2 px-2 text-xs font-black uppercase transition shadow-[4px_4px_0_#000] ${exportTargetMode === 'existing' ? 'p5-halftone-red text-white' : 'bg-[#09090b] text-zinc-300 hover:text-white'}">
                        📂 THÊM VÀO ALBUM CŨ
                      </button>
                    </div>

                    ${
                      exportTargetMode === 'new'
                        ? `
                          <div class="space-y-1.5 -rotate-1">
                            <label class="inline-block bg-[#09090b] text-white text-[11px] font-black uppercase px-2.5 py-1">Tên Album / Playlist mới sẽ tạo</label>
                            <input id="ytAlbumTitle" type="text" value="${escapeHtml(targetAlbum?.title || 'Phantom Vinyl Mix')}" class="p5-white-strip w-full px-3.5 py-2.5 text-xs font-black text-black focus:outline-none" />
                          </div>
                        `
                        : `
                          <div class="space-y-2 -rotate-1">
                            <div class="flex items-center justify-between gap-2">
                              <span class="bg-[#09090b] text-white text-[11px] font-black uppercase px-2.5 py-1 shadow-[2px_2px_0_#e60012]">
                                ★ CHỌN ALBUM / PLAYLIST CÓ SẴN TRÊN YT MUSIC
                              </span>
                              <button id="btnRefreshExportPls" type="button" class="p5-cut-btn bg-[#e60012] text-white text-[11px] font-black px-2.5 py-1 hover:brightness-110 shadow-[2px_2px_0_#000]">
                                🔄 Tải lại danh sách
                              </button>
                            </div>
                            ${
                              loadedPlaylists.length > 0
                                ? `
                                  <select id="ytExistingPlaylistSelect" class="p5-white-strip w-full px-3.5 py-2.5 text-xs sm:text-sm font-black text-black focus:outline-none cursor-pointer">
                                    ${loadedPlaylists
                                      .map(
                                        (pl) =>
                                          `<option value="${escapeHtml(pl.playlistId)}" ${pl.playlistId === selectedPlaylistId ? 'selected' : ''}>${escapeHtml(pl.title)} (${pl.itemCount} bài · ${escapeHtml(pl.privacyStatus)})</option>`
                                      )
                                      .join('')}
                                  </select>
                                `
                                : `
                                  <div class="p5-white-strip px-3 py-2 text-[11px] font-bold text-black leading-relaxed">
                                    ${
                                      savedToken
                                        ? 'Chưa thấy playlist — bấm <b>🔄 Tải lại danh sách</b> hoặc dán trực tiếp link playlist vào ô bên dưới.'
                                        : 'Hãy đăng nhập Gmail hoặc dán Access Token ở trên để tải các album có sẵn.'
                                    }
                                  </div>
                                `
                            }
                            <input
                              id="ytManualPlaylistInput"
                              type="text"
                              value="${escapeHtml(manualPlaylistInput)}"
                              placeholder="Hoặc dán link / ID playlist YT Music (vd: ...?list=PLxxxx)"
                              class="p5-halftone-dark w-full px-3.5 py-2 text-xs text-white placeholder:text-zinc-400 focus:outline-none shadow-[3px_3px_0_#000]"
                            />
                          </div>
                        `
                    }

                    <!-- Track Selection List with Persona Star Checkboxes -->
                    <div class="space-y-1.5 pt-1 -rotate-1">
                      <div class="flex items-center justify-between gap-2">
                        <span class="p5-cut-btn bg-[#e60012] text-white text-[11px] font-black uppercase px-3 py-1 shadow-[3px_3px_0_#000]">
                          CHỌN BÀI MUỐN LƯU (${selectedTrackIds.size}/${allTracks.length} BÀI)
                        </span>
                        <button id="btnToggleAllExportTracks" type="button" class="p5-cut-btn bg-white text-black text-[11px] font-black px-3 py-1 hover:bg-[#e60012] hover:text-white transition shadow-[2px_2px_0_#000]">
                          ${selectedTrackIds.size === allTracks.length ? 'Bỏ chọn tất cả' : 'Chọn tất cả'}
                        </button>
                      </div>
                      <div class="flex items-stretch gap-2">
                        <div id="ytExportTrackScroll" class="p5-modal-scroll flex-1 max-h-44 overflow-y-auto space-y-1.5 py-1 pr-1">
                          ${allTracks
                            .map((t, idx) => {
                              const checked = selectedTrackIds.has(t.videoId);
                              return `
                                <label class="p5-track-row-white flex items-center gap-2.5 px-3 py-1.5 cursor-pointer text-xs">
                                  <input type="checkbox" data-export-track="${escapeHtml(t.videoId)}" ${checked ? 'checked' : ''} class="sr-only" />
                                  <span class="shrink-0 w-5 h-5 flex items-center justify-center">
                                    ${
                                      checked
                                        ? `<svg viewBox="0 0 24 24" class="w-5 h-5 drop-shadow-[1px_1px_0_#000]"><polygon points="12,1 15,8.5 23,9.2 17,14.5 18.8,22.5 12,18.2 5.2,22.5 7,14.5 1,9.2 9,8.5" fill="#e60012" stroke="#09090b" stroke-width="1.6" /></svg>`
                                        : `<span class="w-4 h-4 rounded-[3px] border-2 border-[#09090b] bg-white inline-block"></span>`
                                    }
                                  </span>
                                  <span class="font-mono text-[11px] font-black text-zinc-500 w-5">${idx + 1}.</span>
                                  <span class="truncate flex-1 font-black text-black">${escapeHtml(t.title)}</span>
                                  <span class="text-[11px] font-bold text-zinc-600 truncate max-w-[110px]">${escapeHtml(t.artist || '')}</span>
                                </label>
                              `;
                            })
                            .join('')}
                        </div>
                        <!-- Real Interactive Slanted Persona 5 Star-Capped Scrollbar -->
                        <div
                          data-p5-scrollbar-for="ytExportTrackScroll"
                          class="w-7 shrink-0 flex flex-col items-center justify-between py-0.5 select-none"
                          style="transform: skewX(-6deg);"
                        >
                          <button type="button" data-p5-sb-up title="Cuộn lên" class="cursor-pointer hover:scale-115 active:scale-95 transition">
                            <svg viewBox="0 0 24 24" class="w-5 h-5 drop-shadow-[2px_2px_0_#000]"><polygon points="12,1 15,8.5 23,9.2 17,14.5 18.8,22.5 12,18.2 5.2,22.5 7,14.5 1,9.2 9,8.5" fill="#09090b" stroke="#ffffff" stroke-width="2" /></svg>
                          </button>
                          <div data-p5-sb-track class="relative flex-1 w-3 my-1 cursor-pointer flex justify-center" style="touch-action: none;">
                            <div class="w-[5px] h-full bg-[#09090b] border border-white rounded-full shadow-[2px_2px_0_#000]"></div>
                            <div data-p5-sb-thumb class="absolute left-1/2 -translate-x-1/2 top-0 w-3 min-h-[26px] bg-[#e60012] border-2 border-white rounded-xs shadow-[2px_2px_0_#000] cursor-grab active:cursor-grabbing"></div>
                          </div>
                          <button type="button" data-p5-sb-down title="Cuộn xuống" class="cursor-pointer hover:scale-115 active:scale-95 transition">
                            <svg viewBox="0 0 24 24" class="w-5 h-5 drop-shadow-[2px_2px_0_#000]"><polygon points="12,1 15,8.5 23,9.2 17,14.5 18.8,22.5 12,18.2 5.2,22.5 7,14.5 1,9.2 9,8.5" fill="#09090b" stroke="#ffffff" stroke-width="2" /></svg>
                          </button>
                        </div>
                      </div>
                    </div>

                    <!-- Hazard-Stripe Feedback Ribbon -->
                    <div id="ytSyncFeedbackWrap" class="${feedbackHtml ? '' : 'hidden'} p5-hazard-ribbon">
                      <div id="ytSyncFeedback" class="p5-hazard-ribbon-inner text-xs font-black text-center">${feedbackHtml}</div>
                    </div>

                    <!-- Bottom Action Bar -->
                    <div class="flex flex-wrap items-center gap-2.5 pt-1 -rotate-1">
                      <button id="btnSyncYT" class="flex-1 p5-cut-btn p5-halftone-red text-white font-display-p5 tracking-wider text-sm sm:text-base py-2.5 px-4 hover:brightness-110 active:scale-95 transition shadow-[5px_5px_0_#000]">
                        ${exportTargetMode === 'existing' ? '▶ THÊM VÀO ALBUM CŨ TRÊN YT MUSIC ★' : '▶ TẠO ALBUM MỚI TRÊN YT MUSIC ★'}
                      </button>
                      <button id="btnSaveLocalOnly" class="p5-cut-btn p5-halftone-dark text-white font-black text-xs py-2.5 px-4 hover:bg-white hover:text-black transition shadow-[4px_4px_0_#000]">
                        💾 LƯU KỆ LOCAL
                      </button>
                    </div>
                  </div>
                `
                : `
                  <div class="space-y-3 -rotate-1">
                    <button id="btnLoadMyPlaylists" class="w-full p5-cut-btn p5-halftone-red text-white font-display-p5 tracking-wider text-sm sm:text-base py-2.5 hover:brightness-110 transition shadow-[4px_4px_0_#000]">
                      🔄 TẢI BỘ SƯU TẬP / PLAYLIST TỪ YOUTUBE MUSIC CỦA TÔI ★
                    </button>
                    <div id="ytSyncFeedbackWrap" class="${feedbackHtml ? '' : 'hidden'} p5-hazard-ribbon">
                      <div id="ytSyncFeedback" class="p5-hazard-ribbon-inner text-xs font-black text-center">${feedbackHtml}</div>
                    </div>
                    <div class="flex items-stretch gap-2">
                      <div id="ytImportList" class="p5-modal-scroll flex-1 space-y-2 max-h-64 overflow-y-auto pr-1">
                        ${
                          loadedPlaylists.length === 0
                            ? '<div class="p5-white-strip px-3 py-2.5 text-xs font-bold text-black">Bấm nút đỏ ở trên để tải toàn bộ album/playlist bạn đã lưu trên YouTube Music.</div>'
                            : loadedPlaylists
                                .map(
                                  (pl, i) => `
                                    <div class="p5-track-row-white flex items-center justify-between gap-3 p-2">
                                      <div class="flex items-center gap-2.5 min-w-0">
                                        <div class="w-11 h-11 shrink-0 bg-zinc-900 overflow-hidden flex items-center justify-center font-black text-[10px] text-white">
                                          ${pl.coverUrl ? `<img src="/api/img-proxy?url=${encodeURIComponent(pl.coverUrl)}" class="w-full h-full object-cover" onerror="this.remove()" />` : 'YT'}
                                        </div>
                                        <div class="min-w-0">
                                          <div class="text-xs font-black text-black truncate">${escapeHtml(pl.title)}</div>
                                          <div class="text-[11px] text-zinc-600 font-bold">${pl.itemCount} bài · ${escapeHtml(pl.privacyStatus)}</div>
                                        </div>
                                      </div>
                                      <button data-import-pl="${i}" class="shrink-0 p5-cut-btn bg-[#09090b] text-white font-black text-[11px] px-3 py-1.5 hover:bg-[#e60012] transition shadow-[2px_2px_0_#000]">
                                        💿 ĐƯA LÊN KỆ
                                      </button>
                                    </div>
                                  `
                                )
                                .join('')
                        }
                      </div>
                      ${
                        loadedPlaylists.length > 0
                          ? `
                            <div
                              data-p5-scrollbar-for="ytImportList"
                              class="w-7 shrink-0 flex flex-col items-center justify-between py-0.5 select-none"
                              style="transform: skewX(-6deg);"
                            >
                              <button type="button" data-p5-sb-up title="Cuộn lên" class="cursor-pointer hover:scale-115 active:scale-95 transition">
                                <svg viewBox="0 0 24 24" class="w-5 h-5 drop-shadow-[2px_2px_0_#000]"><polygon points="12,1 15,8.5 23,9.2 17,14.5 18.8,22.5 12,18.2 5.2,22.5 7,14.5 1,9.2 9,8.5" fill="#09090b" stroke="#ffffff" stroke-width="2" /></svg>
                              </button>
                              <div data-p5-sb-track class="relative flex-1 w-3 my-1 cursor-pointer flex justify-center" style="touch-action: none;">
                                <div class="w-[5px] h-full bg-[#09090b] border border-white rounded-full shadow-[2px_2px_0_#000]"></div>
                                <div data-p5-sb-thumb class="absolute left-1/2 -translate-x-1/2 top-0 w-3 min-h-[26px] bg-[#e60012] border-2 border-white rounded-xs shadow-[2px_2px_0_#000] cursor-grab active:cursor-grabbing"></div>
                              </div>
                              <button type="button" data-p5-sb-down title="Cuộn xuống" class="cursor-pointer hover:scale-115 active:scale-95 transition">
                                <svg viewBox="0 0 24 24" class="w-5 h-5 drop-shadow-[2px_2px_0_#000]"><polygon points="12,1 15,8.5 23,9.2 17,14.5 18.8,22.5 12,18.2 5.2,22.5 7,14.5 1,9.2 9,8.5" fill="#09090b" stroke="#ffffff" stroke-width="2" /></svg>
                              </button>
                            </div>
                          `
                          : ''
                      }
                    </div>
                  </div>
                `
            }
          </div>
        </div>
      </div>
    `;

    modalsRoot.querySelector('#closeSaveModal').onclick = () => (modalsRoot.innerHTML = '');
    modalsRoot.querySelector('#tabYtExport').onclick = () => {
      activeTab = 'export';
      renderModal();
    };
    modalsRoot.querySelector('#tabYtImport').onclick = () => {
      activeTab = 'import';
      renderModal();
    };

    function setFeedback(html) {
      const wrap = modalsRoot.querySelector('#ytSyncFeedbackWrap');
      const box = modalsRoot.querySelector('#ytSyncFeedback');
      if (box) box.innerHTML = html;
      if (wrap) wrap.classList.toggle('hidden', !html);
    }

    // Wire real interactive star-capped Persona 5 scrollbars
    modalsRoot.querySelectorAll('[data-p5-scrollbar-for]').forEach((sb) => {
      const listId = sb.getAttribute('data-p5-scrollbar-for');
      const listEl = modalsRoot.querySelector(`#${listId}`);
      const trackEl = sb.querySelector('[data-p5-sb-track]');
      const thumbEl = sb.querySelector('[data-p5-sb-thumb]');
      const upBtn = sb.querySelector('[data-p5-sb-up]');
      const downBtn = sb.querySelector('[data-p5-sb-down]');
      if (!listEl || !trackEl || !thumbEl) return;

      const syncThumb = () => {
        const maxScroll = Math.max(0, listEl.scrollHeight - listEl.clientHeight);
        const trackH = trackEl.clientHeight || 100;
        if (maxScroll <= 1) {
          thumbEl.style.height = `${trackH}px`;
          thumbEl.style.top = '0px';
          return;
        }
        const ratio = listEl.clientHeight / listEl.scrollHeight;
        const thumbH = Math.max(26, Math.round(trackH * ratio));
        const maxTop = Math.max(1, trackH - thumbH);
        const top = (listEl.scrollTop / maxScroll) * maxTop;
        thumbEl.style.height = `${thumbH}px`;
        thumbEl.style.top = `${top.toFixed(1)}px`;
      };

      listEl.addEventListener('scroll', syncThumb, { passive: true });
      requestAnimationFrame(syncThumb);

      const scrollToClientY = (clientY) => {
        const rect = trackEl.getBoundingClientRect();
        const thumbH = thumbEl.offsetHeight || 28;
        const usable = Math.max(1, rect.height - thumbH);
        const frac = Math.max(0, Math.min(1, (clientY - rect.top - thumbH / 2) / usable));
        const maxScroll = Math.max(0, listEl.scrollHeight - listEl.clientHeight);
        listEl.scrollTop = frac * maxScroll;
      };

      let draggingSb = false;
      trackEl.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        draggingSb = true;
        trackEl.setPointerCapture(e.pointerId);
        scrollToClientY(e.clientY);
      });
      trackEl.addEventListener('pointermove', (e) => {
        if (!draggingSb) return;
        scrollToClientY(e.clientY);
      });
      const endSb = (e) => {
        if (!draggingSb) return;
        draggingSb = false;
        try {
          trackEl.releasePointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      };
      trackEl.addEventListener('pointerup', endSb);
      trackEl.addEventListener('pointercancel', endSb);

      upBtn?.addEventListener('click', () => listEl.scrollBy({ top: -72, behavior: 'smooth' }));
      downBtn?.addEventListener('click', () => listEl.scrollBy({ top: 72, behavior: 'smooth' }));
    });

    const tokenInput = modalsRoot.querySelector('#ytAccessToken');
    modalsRoot.querySelector('#btnSaveToken')?.addEventListener('click', async () => {
      savedToken = tokenInput?.value.trim() || '';
      localStorage.setItem(YT_TOKEN_STORAGE, savedToken);
      if (savedToken) {
        try {
          const r = await fetch('/api/yt-sync/me', { headers: { Authorization: `Bearer ${savedToken}` } });
          const d = await r.json();
          if (d.ok && d.user) {
            setAuthSession({ accessToken: savedToken, user: d.user });
            renderModal(`<span class="text-green-400">✓ Đã đăng nhập ${escapeHtml(d.user.email)}!</span>`);
            return;
          }
        } catch {
          // ignore
        }
      }
      modalsRoot.querySelector('#ytSyncFeedback').innerHTML = '<span class="text-green-400">✓ Đã lưu Token vào trình duyệt.</span>';
    });

    modalsRoot.querySelector('#btnLogoutGmail')?.addEventListener('click', () => {
      savedToken = '';
      logoutAuthSession();
      renderModal('<span class="text-zinc-300">Đã đăng xuất khỏi tài khoản Gmail.</span>');
    });

    modalsRoot.querySelector('#btnConnectGoogle')?.addEventListener('click', () => {
      window.open(statusInfo.authUrl, 'yt_oauth', 'width=520,height=640');
    });

    if (activeTab === 'export') {
      modalsRoot.querySelector('#btnModeNewPl')?.addEventListener('click', () => {
        exportTargetMode = 'new';
        renderModal();
      });

      modalsRoot.querySelector('#btnModeExistingPl')?.addEventListener('click', async () => {
        exportTargetMode = 'existing';
        if (savedToken && loadedPlaylists.length === 0) {
          renderModal('<span class="text-zinc-300">Đang tải các album/playlist có sẵn trên YouTube Music...</span>');
          await fetchUserPlaylistsQuiet();
        }
        renderModal();
      });

      modalsRoot.querySelector('#btnRefreshExportPls')?.addEventListener('click', async () => {
        savedToken = tokenInput?.value.trim() || savedToken;
        if (!savedToken) {
          setFeedback('<span class="text-red-700">⚠ Vui lòng đăng nhập Gmail hoặc dán Token trước nhé.</span>');
          return;
        }
        await fetchUserPlaylistsQuiet();
        const chNote = connectedChannel?.title ? ` · Kênh: ${escapeHtml(connectedChannel.title)}` : '';
        renderModal(`<span class="text-green-400">✓ Đã tải ${loadedPlaylists.length} playlist/album${chNote}.</span>`);
      });

      modalsRoot.querySelector('#ytExistingPlaylistSelect')?.addEventListener('change', (e) => {
        selectedPlaylistId = e.target.value;
      });

      modalsRoot.querySelector('#ytManualPlaylistInput')?.addEventListener('input', (e) => {
        manualPlaylistInput = e.target.value;
      });

      modalsRoot.querySelectorAll('[data-export-track]').forEach((cb) => {
        cb.addEventListener('change', (e) => {
          const vid = e.target.getAttribute('data-export-track');
          if (e.target.checked) selectedTrackIds.add(vid);
          else selectedTrackIds.delete(vid);
          renderModal();
        });
      });

      modalsRoot.querySelector('#btnToggleAllExportTracks')?.addEventListener('click', () => {
        if (selectedTrackIds.size === allTracks.length) {
          selectedTrackIds.clear();
        } else {
          allTracks.forEach((t) => t.videoId && selectedTrackIds.add(t.videoId));
        }
        renderModal();
      });

      modalsRoot.querySelector('#btnSaveLocalOnly').onclick = () => {
        if (targetAlbum && !libraryState.savedIds.includes(targetAlbum.id)) {
          toggleSaveAlbum(targetAlbum.id);
        }
        modalsRoot.innerHTML = '';
        onDone?.(`Đã lưu "${targetAlbum?.title}" vào Kệ Local!`);
      };

      modalsRoot.querySelector('#btnSyncYT').onclick = async () => {
        const title = modalsRoot.querySelector('#ytAlbumTitle')?.value.trim() || targetAlbum?.title || 'Phantom Vinyl Mix';
        const token = tokenInput.value.trim();
        savedToken = token;
        if (token) localStorage.setItem(YT_TOKEN_STORAGE, token);
        const feedback = modalsRoot.querySelector('#ytSyncFeedback');

        const pickedIds = allTracks.map((t) => t.videoId).filter((id) => id && selectedTrackIds.has(id));
        if (pickedIds.length === 0) {
          setFeedback('<span class="text-red-700">⚠ Hãy tích chọn ít nhất 1 bài hát để lưu nhé!</span>');
          return;
        }
        const targetPl = manualPlaylistInput.trim() || selectedPlaylistId;
        if (exportTargetMode === 'existing' && !targetPl) {
          setFeedback('<span class="text-red-700">⚠ Vui lòng chọn 1 album/playlist có sẵn hoặc dán link playlist vào ô trống.</span>');
          return;
        }

        setFeedback(
          exportTargetMode === 'existing'
            ? `Đang thêm ${pickedIds.length} bài hát vào album cũ trên YouTube Music...`
            : 'Đang tạo playlist mới & thêm từng bài hát lên YouTube Music...'
        );
        try {
          const res = await fetch('/api/yt-sync/save-album', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              accessToken: token,
              title,
              privacyStatus: 'private',
              playlistId: exportTargetMode === 'existing' ? targetPl : '',
              videoIds: pickedIds,
            }),
          });
          const data = await res.json();
          if (data.ok) {
            if (targetAlbum && !libraryState.savedIds.includes(targetAlbum.id)) {
              toggleSaveAlbum(targetAlbum.id);
            }
            const skipNote = data.skippedCount > 0 ? ` (bỏ qua ${data.skippedCount} bài đã có sẵn)` : '';
            const failNote =
              data.failedCount > 0
                ? ` <span class="text-amber-400">(${data.failedCount} bài lỗi: ${escapeHtml(data.failedItems?.[0]?.error || 'YouTube từ chối')})</span>`
                : '';
            setFeedback(
              `<span class="text-emerald-700 font-black">✓ Đã thêm ${data.addedCount}/${data.totalCount} bài${skipNote}!</span>${failNote} <a href="${escapeHtml(data.ytMusicUrl)}" target="_blank" class="underline text-[#e60012] ml-1">Mở trên YouTube Music ↗</a>`
            );
            onDone?.(
              exportTargetMode === 'existing'
                ? `Đã thêm ${data.addedCount} bài vào playlist trên YouTube Music!`
                : `Đã lưu album "${title}" lên YouTube Music!`
            );
          } else {
            setFeedback(`<span class="text-red-700">⚠ ${escapeHtml(data.message || data.error || 'Chưa có OAuth token hợp lệ.')}</span>`);
          }
        } catch (err) {
          setFeedback(`<span class="text-red-700">Lỗi kết nối: ${escapeHtml(err.message)}</span>`);
        }
      };
    } else {
      modalsRoot.querySelector('#btnLoadMyPlaylists').onclick = async () => {
        const token = tokenInput.value.trim();
        savedToken = token;
        if (token) localStorage.setItem(YT_TOKEN_STORAGE, token);
        const feedback = modalsRoot.querySelector('#ytSyncFeedback');
        if (!token) {
          feedback.innerHTML = '<span class="text-amber-400">⚠ Vui lòng dán Google OAuth Access Token trước nhé.</span>';
          return;
        }
        feedback.textContent = 'Đang tải danh sách bộ sưu tập từ YouTube Music...';
        try {
          const res = await fetch('/api/yt-sync/playlists', {
            headers: { Authorization: `Bearer ${token}` },
          });
          const data = await res.json();
          if (data.ok) {
            loadedPlaylists = data.playlists || [];
            connectedChannel = data.channel || null;
            const chNote = connectedChannel?.title ? ` (Kênh: ${escapeHtml(connectedChannel.title)})` : '';
            renderModal(`<span class="text-green-400">✓ Tìm thấy ${loadedPlaylists.length} playlist/album${chNote}!</span>`);
          } else {
            feedback.innerHTML = `<span class="text-red-400">⚠ ${escapeHtml(data.error || 'Token không hợp lệ hoặc đã hết hạn.')}</span>`;
          }
        } catch (err) {
          feedback.innerHTML = `<span class="text-red-400">Lỗi kết nối: ${escapeHtml(err.message)}</span>`;
        }
      };

      modalsRoot.querySelectorAll('[data-import-pl]').forEach((btn) => {
        btn.onclick = async () => {
          const pl = loadedPlaylists[Number(btn.getAttribute('data-import-pl'))];
          if (!pl) return;
          btn.textContent = 'Đang kéo...';
          try {
            const res = await fetch('/api/yt-sync/import-playlist', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                accessToken: savedToken,
                playlistId: pl.playlistId,
                title: pl.title,
                coverUrl: pl.coverUrl,
              }),
            });
            const data = await res.json();
            if (data.ok && data.album?.tracks?.length) {
              const added = addOrSelectAlbumOnShelf(data.album);
              if (!libraryState.savedIds.includes(added.id)) toggleSaveAlbum(added.id);
              modalsRoot.innerHTML = '';
              triggerMountAlbum(added, 0);
              onDone?.(`Đã kéo "${added.title}" (${added.tracks.length} bài) từ YouTube Music lên Kệ Vinyl!`);
            } else {
              modalsRoot.querySelector('#ytSyncFeedback').innerHTML = `<span class="text-amber-400">⚠ Playlist này trống hoặc không có bài hợp lệ.</span>`;
              btn.textContent = '💿 ĐƯA LÊN KỆ';
            }
          } catch (err) {
            modalsRoot.querySelector('#ytSyncFeedback').innerHTML = `<span class="text-red-400">Lỗi: ${escapeHtml(err.message)}</span>`;
            btn.textContent = '💿 ĐƯA LÊN KỆ';
          }
        };
      });
    }
  }

  window.addEventListener(
    'message',
    (ev) => {
      if (ev.data?.type === 'YT_OAUTH_TOKEN' && ev.data.accessToken) {
        savedToken = ev.data.accessToken;
        renderModal('<span class="text-green-400">✓ Đăng nhập Gmail thành công!</span>');
      }
    },
    { once: true }
  );

  renderModal();
}
