// Persistent YouTube IFrame Player API Audio Engine
import { playerState, getActiveTrack, nextTrack, updatePlaybackProgress } from './store.js';

let ytPlayer = null;
let playerReady = false;
let loadedVideoId = '';
let apiPromise = null;
let pollTimer = null;

function loadYouTubeIframeAPI() {
  if (apiPromise) return apiPromise;
  apiPromise = new Promise((resolve) => {
    if (window.YT && window.YT.Player) {
      resolve(window.YT);
      return;
    }
    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof prevReady === 'function') prevReady();
      resolve(window.YT);
    };
    const tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    document.head.appendChild(tag);
  });
  return apiPromise;
}

export async function initYouTubeAudio() {
  const YT = await loadYouTubeIframeAPI();
  if (ytPlayer) return;

  ytPlayer = new YT.Player('yt-player-frame', {
    height: '120',
    width: '120',
    videoId: '',
    playerVars: {
      autoplay: 0,
      controls: 0,
      disablekb: 1,
      fs: 0,
      modestbranding: 1,
      playsinline: 1,
      rel: 0,
    },
    events: {
      onReady: () => {
        playerReady = true;
        ytPlayer.setVolume(playerState.volume);
        syncAudioWithState();
      },
      onStateChange: (event) => {
        if (event.data === YT.PlayerState.ENDED) {
          nextTrack();
        }
      },
      onError: () => {
        // If a specific YouTube embed is blocked by owner, try advancing gracefully after 1.5s
        if (playerState.isPlaying && playerState.activeAlbum?.tracks?.length > 1) {
          setTimeout(() => {
            if (playerState.isPlaying) nextTrack();
          }, 1500);
        }
      },
    },
  });

  if (!pollTimer) {
    pollTimer = setInterval(() => {
      if (!playerReady || !ytPlayer || !playerState.activeAlbum) return;
      try {
        const cur = ytPlayer.getCurrentTime?.() || 0;
        const dur = ytPlayer.getDuration?.() || 0;
        updatePlaybackProgress(cur, dur);
      } catch {
        // ignore player not ready
      }
    }, 200);
  }
}

export function syncAudioWithState() {
  if (!playerReady || !ytPlayer) return;
  const track = getActiveTrack();
  if (!track?.videoId) return;

  if (loadedVideoId !== track.videoId) {
    loadedVideoId = track.videoId;
    if (playerState.isPlaying) {
      ytPlayer.loadVideoById(track.videoId);
    } else {
      ytPlayer.cueVideoById(track.videoId);
    }
    return;
  }

  try {
    const state = ytPlayer.getPlayerState?.();
    if (playerState.isPlaying && state !== window.YT?.PlayerState?.PLAYING && state !== window.YT?.PlayerState?.BUFFERING) {
      ytPlayer.playVideo();
    } else if (!playerState.isPlaying && state === window.YT?.PlayerState?.PLAYING) {
      ytPlayer.pauseVideo();
    }
  } catch {
    // ignore transient state errors
  }
}

export function unlockYouTubeForMobile(videoId) {
  if (!playerReady || !ytPlayer || !videoId) return;
  try {
    if (loadedVideoId !== videoId) {
      loadedVideoId = videoId;
      ytPlayer.loadVideoById(videoId);
    } else {
      ytPlayer.playVideo();
    }
  } catch {
    // ignore transient mobile gesture errors
  }
}

export function seekAudio(seconds) {
  if (!playerReady || !ytPlayer) return;
  try {
    ytPlayer.seekTo(seconds, true);
    updatePlaybackProgress(seconds, playerState.duration);
  } catch {
    // ignore
  }
}
