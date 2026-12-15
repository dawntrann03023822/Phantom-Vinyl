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

  function renderModal(feedbackHtml = '') {
    modalsRoot.innerHTML = `
      <div class="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
        <div class="bg-[var(--bg-panel)]/95 max-w-xl w-full p-5 sm:p-6 p5-hard-shadow max-h-[90vh] overflow-y-auto">
          <div class="flex items-center justify-between pb-3">
            <h2 class="font-display-p5 text-2xl italic text-[var(--accent)]">ĐỒNG BỘ YOUTUBE MUSIC (2 CHIỀU)</h2>
            <button id="closeSaveModal" class="text-lg font-black text-[var(--ink-muted)] hover:text-white px-2">✕</button>
          </div>

          <!-- Tabs: Export to YT Music vs Import from YT Music -->
          <div class="grid grid-cols-2 gap-2 mb-4">
            <button id="tabYtExport" class="py-2 text-xs font-black uppercase p5-cut-btn transition ${activeTab === 'export' ? 'bg-[var(--accent)] text-white' : 'bg-black/60 text-zinc-400 hover:text-white'}">
              ▲ Lưu Album lên YT Music
            </button>
            <button id="tabYtImport" class="py-2 text-xs font-black uppercase p5-cut-btn transition ${activeTab === 'import' ? 'bg-[var(--accent)] text-white' : 'bg-black/60 text-zinc-400 hover:text-white'}">
              ▼ Lấy Album từ YT Music
            </button>
          </div>

          <!-- Logged-in Gmail Banner or 1-Click Google Login (5A) -->
          <div class="bg-black/65 p-3.5 text-xs space-y-2.5 mb-4">
            ${
              authState.user
                ? `
                  <div class="flex items-center justify-between gap-2">
                    <div class="flex items-center gap-2.5 min-w-0">
                      ${authState.user.picture ? `<img src="${escapeHtml(authState.user.picture)}" class="w-8 h-8 rounded-full shrink-0" />` : '<span class="text-lg">👤</span>'}
                      <div class="min-w-0">
                        <div class="font-black text-white truncate">${escapeHtml(authState.user.name || 'YouTube Music User')}</div>
                        <div class="text-[11px] font-mono text-[var(--accent)] truncate">${escapeHtml(authState.user.email)} · Kệ đĩa riêng</div>
                      </div>
                    </div>
                    <button id="btnLogoutGmail" type="button" class="px-2.5 py-1 bg-white/10 text-zinc-300 hover:bg-red-600 hover:text-white font-bold text-[11px]">
                      Đăng xuất / Đổi Gmail
                    </button>
                  </div>
                `
                : `
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div class="font-black text-white">🔐 Đăng nhập Gmail (Kệ đĩa &amp; YT Music riêng từng người)</div>
                      <div class="text-[11px] text-zinc-400">Mỗi tài khoản Gmail có Kệ Đĩa Vinyl và Playlist YouTube Music tách biệt hoàn toàn.</div>
                    </div>
                    ${
                      statusInfo.oauthConfigured && statusInfo.authUrl
                        ? `<button id="btnConnectGoogle" type="button" class="p5-cut-btn px-3.5 py-2 bg-white text-black font-black text-xs hover:bg-[var(--accent)] hover:text-white transition">▶ Kết nối Google 1-Click</button>`
                        : `<span class="text-[11px] font-mono text-amber-400">Chưa điền YOUTUBE_CLIENT_ID trong .env</span>`
                    }
                  </div>
                `
            }

            <details class="text-[11px] text-zinc-400 leading-relaxed pt-1 border-t border-white/10" ${!statusInfo.oauthConfigured && !savedToken ? 'open' : ''}>
              <summary class="cursor-pointer text-zinc-300 font-bold">⚙️ Cấu hình Google OAuth (.env) hoặc dán Token thủ công</summary>
              <div class="mt-2 space-y-2">
                <div class="text-zinc-300">
                  <b>Cách 5A (Khuyên dùng — ai vào cũng bấm Kết nối Google 1-Click):</b> Mở file <code class="bg-black px-1 text-white">.env</code> trong thư mục dự án, điền <code class="bg-black px-1">YOUTUBE_CLIENT_ID</code> &amp; <code class="bg-black px-1">YOUTUBE_CLIENT_SECRET</code> (Redirect URI: <code class="bg-black px-1">http://localhost:3001/api/yt-sync/callback</code>) rồi khởi động lại server.
                </div>
                <div class="flex gap-2">
                  <input id="ytAccessToken" type="password" placeholder="Hoặc dán OAuth Access Token tại đây..." value="${escapeHtml(savedToken)}" class="flex-1 bg-black px-2.5 py-1.5 text-xs text-white focus:outline-none" />
                  <button id="btnSaveToken" type="button" class="px-3 py-1.5 bg-white/10 text-white font-bold text-[11px] hover:bg-[var(--accent)]">Lưu Token</button>
                </div>
              </div>
            </details>
          </div>

          ${
            activeTab === 'export'
              ? `
                <div class="space-y-3">
                  <!-- Destination Mode: Create New vs Append to Existing Playlist -->
                  <div class="grid grid-cols-2 gap-2">
                    <button id="btnModeNewPl" type="button" class="py-1.5 px-2 text-[11px] font-black uppercase transition ${exportTargetMode === 'new' ? 'bg-white text-black' : 'bg-black/60 text-zinc-400 hover:text-white'}">
                      + Tạo Album Mới
                    </button>
                    <button id="btnModeExistingPl" type="button" class="py-1.5 px-2 text-[11px] font-black uppercase transition ${exportTargetMode === 'existing' ? 'bg-white text-black' : 'bg-black/60 text-zinc-400 hover:text-white'}">
                      📂 Thêm vào Album Cũ
                    </button>
                  </div>

                  ${
                    exportTargetMode === 'new'
                      ? `
                        <div>
                          <label class="block text-xs font-black uppercase text-zinc-400 mb-1">Tên Album / Playlist mới sẽ tạo</label>
                          <input id="ytAlbumTitle" type="text" value="${escapeHtml(targetAlbum?.title || 'Phantom Vinyl Mix')}" class="w-full bg-black/80 px-3 py-2 text-xs text-white focus:outline-none" />
                        </div>
                      `
                      : `
                        <div class="space-y-1.5">
                          <div class="flex items-center justify-between">
                            <label class="block text-xs font-black uppercase text-zinc-400">Chọn Album / Playlist có sẵn trên YT Music</label>
                            <button id="btnRefreshExportPls" type="button" class="text-[11px] font-bold text-[var(--accent)] hover:underline">
                              🔄 Tải lại danh sách
                            </button>
                          </div>
                          ${
                            loadedPlaylists.length > 0
                              ? `
                                <select id="ytExistingPlaylistSelect" class="w-full bg-black/85 px-3 py-2 text-xs text-white focus:outline-none">
                                  ${loadedPlaylists
                                    .map(
                                      (pl) =>
                                        `<option value="${escapeHtml(pl.playlistId)}" ${pl.playlistId === selectedPlaylistId ? 'selected' : ''}>${escapeHtml(pl.title)} (${pl.itemCount} bài · ${escapeHtml(pl.privacyStatus)})</option>`
                                    )
                                    .join('')}
                                </select>
                              `
                              : `
                                <div class="bg-black/60 px-3 py-2 text-[11px] text-amber-400 leading-relaxed">
                                  ${
                                    savedToken
                                      ? 'YouTube trả về <b>0 playlist</b> cho kênh hiện tại (thường do Gmail của bạn có <b>Brand Account / 2 kênh YouTube</b> và lúc đăng nhập đã chọn nhầm kênh phụ). Bạn hãy bấm <b>Đăng xuất / Đổi Gmail</b> rồi chọn đúng kênh YouTube Music có playlist, <b>hoặc dán trực tiếp link playlist vào ô dưới</b>:'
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
                            class="w-full bg-black/80 px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none"
                          />
                        </div>
                      `
                  }

                  <!-- Track Selection List (save all or just a few selected tracks) -->
                  <div class="bg-black/55 p-2.5 space-y-1.5">
                    <div class="flex items-center justify-between text-[11px]">
                      <span class="font-black uppercase text-zinc-300">
                        Chọn bài muốn lưu (${selectedTrackIds.size}/${allTracks.length} bài)
                      </span>
                      <button id="btnToggleAllExportTracks" type="button" class="font-bold text-[var(--accent)] hover:underline">
                        ${selectedTrackIds.size === allTracks.length ? 'Bỏ chọn tất cả' : 'Chọn tất cả'}
                      </button>
                    </div>
                    <div class="max-h-36 overflow-y-auto space-y-1 pr-1">
                      ${allTracks
                        .map(
                          (t, idx) => `
                            <label class="flex items-center gap-2 px-2 py-1 bg-white/5 hover:bg-white/10 cursor-pointer text-xs">
                              <input type="checkbox" data-export-track="${escapeHtml(t.videoId)}" ${selectedTrackIds.has(t.videoId) ? 'checked' : ''} class="accent-[#e60012]" />
                              <span class="font-mono text-[10px] text-zinc-500 w-4">${idx + 1}.</span>
                              <span class="truncate flex-1 text-white">${escapeHtml(t.title)}</span>
                              <span class="text-[10px] text-zinc-400 truncate max-w-[110px]">${escapeHtml(t.artist || '')}</span>
                            </label>
                          `
                        )
                        .join('')}
                    </div>
                  </div>

                  <div id="ytSyncFeedback" class="text-xs font-mono text-zinc-300">${feedbackHtml}</div>
                  <div class="flex flex-wrap gap-2 pt-1">
                    <button id="btnSyncYT" class="flex-1 p5-cut-btn bg-[var(--accent)] text-white font-black text-xs py-2.5 hover:brightness-110 transition">
                      ${exportTargetMode === 'existing' ? '▶ THÊM VÀO ALBUM CŨ TRÊN YT MUSIC' : '▶ TẠO ALBUM MỚI TRÊN YT MUSIC'}
                    </button>
                    <button id="btnSaveLocalOnly" class="flex-1 bg-white/10 text-white font-black text-xs py-2.5 hover:bg-white hover:text-black transition">
                      💾 LƯU KỆ LOCAL
                    </button>
                  </div>
                </div>
              `
              : `
                <div class="space-y-3">
                  <button id="btnLoadMyPlaylists" class="w-full p5-cut-btn bg-[var(--accent)] text-white font-black text-xs py-2.5 hover:brightness-110 transition">
                    🔄 TẢI BỘ SƯU TẬP / PLAYLIST TỪ YOUTUBE MUSIC CỦA TÔI
                  </button>
                  <div id="ytSyncFeedback" class="text-xs font-mono text-zinc-300">${feedbackHtml}</div>
                  <div id="ytImportList" class="space-y-2 max-h-64 overflow-y-auto pr-1">
                    ${
                      loadedPlaylists.length === 0
                        ? '<div class="text-xs text-zinc-400 italic py-2">Dán Access Token ở trên rồi bấm nút Tải bộ sưu tập để xem các album/playlist bạn đã lưu trên YouTube Music.</div>'
                        : loadedPlaylists
                            .map(
                              (pl, i) => `
                                <div class="flex items-center justify-between gap-3 bg-black/60 p-2.5">
                                  <div class="flex items-center gap-2.5 min-w-0">
                                    <div class="w-11 h-11 shrink-0 bg-zinc-900 overflow-hidden flex items-center justify-center font-black text-[10px]">
                                      ${pl.coverUrl ? `<img src="/api/img-proxy?url=${encodeURIComponent(pl.coverUrl)}" class="w-full h-full object-cover" onerror="this.remove()" />` : 'YT'}
                                    </div>
                                    <div class="min-w-0">
                                      <div class="text-xs font-black text-white truncate">${escapeHtml(pl.title)}</div>
                                      <div class="text-[11px] text-zinc-400 font-mono">${pl.itemCount} bài · ${escapeHtml(pl.privacyStatus)}</div>
                                    </div>
                                  </div>
                                  <button data-import-pl="${i}" class="shrink-0 p5-cut-btn bg-white text-black font-black text-[11px] px-3 py-1.5 hover:bg-[var(--accent)] hover:text-white transition">
                                    💿 ĐƯA LÊN KỆ
                                  </button>
                                </div>
                              `
                            )
                            .join('')
                    }
                  </div>
                </div>
              `
          }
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
          modalsRoot.querySelector('#ytSyncFeedback').innerHTML =
            '<span class="text-amber-400">⚠ Vui lòng đăng nhập Gmail hoặc dán Token trước nhé.</span>';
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
          feedback.innerHTML = '<span class="text-amber-400">⚠ Hãy tích chọn ít nhất 1 bài hát để lưu nhé!</span>';
          return;
        }
        const targetPl = manualPlaylistInput.trim() || selectedPlaylistId;
        if (exportTargetMode === 'existing' && !targetPl) {
          feedback.innerHTML = '<span class="text-amber-400">⚠ Vui lòng chọn 1 album/playlist có sẵn hoặc dán link playlist vào ô trống.</span>';
          return;
        }

        feedback.textContent =
          exportTargetMode === 'existing'
            ? `Đang thêm ${pickedIds.length} bài hát vào album cũ trên YouTube Music...`
            : 'Đang tạo playlist mới & thêm từng bài hát lên YouTube Music...';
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
            feedback.innerHTML = `<span class="text-green-400 font-bold">✓ Đã thêm ${data.addedCount}/${data.totalCount} bài${skipNote}!</span>${failNote} <a href="${escapeHtml(data.ytMusicUrl)}" target="_blank" class="underline text-[var(--accent)] ml-1">Mở trên YouTube Music ↗</a>`;
            onDone?.(
              exportTargetMode === 'existing'
                ? `Đã thêm ${data.addedCount} bài vào playlist trên YouTube Music!`
                : `Đã lưu album "${title}" lên YouTube Music!`
            );
          } else {
            feedback.innerHTML = `<span class="text-amber-400">⚠ ${escapeHtml(data.message || data.error || 'Chưa có OAuth token hợp lệ.')}</span>`;
          }
        } catch (err) {
          feedback.innerHTML = `<span class="text-red-400">Lỗi kết nối: ${escapeHtml(err.message)}</span>`;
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
