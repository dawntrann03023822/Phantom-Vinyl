// Persistent YouTube IFrame Player API Audio Engine
import { playerState, getActiveTrack, nextTrack, updatePlaybackProgress } from './store.js';
import { setMascotBuffering, triggerMascotReaction } from './kasumiMascot.js';

let ytPlayer = null;
let playerReady = false;
let loadedVideoId = '';
let apiPromise = null;
let pollTimer = null;
let isScratchingAudio = false;
let bufferTimer = null;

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
        syncAudioSettings();
        syncAudioWithState();
      },
      onStateChange: (event) => {
        if (bufferTimer) {
          clearTimeout(bufferTimer);
          bufferTimer = null;
        }
        if (event.data === YT.PlayerState.BUFFERING) {
          bufferTimer = setTimeout(() => {
            if (playerState.isPlaying) setMascotBuffering(true);
          }, 650);
        } else {
          setMascotBuffering(false);
        }
        if (event.data === YT.PlayerState.ENDED) {
          nextTrack();
        }
      },
      onError: () => {
        setMascotBuffering(false);
        triggerMascotReaction('confused', 3200);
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
      if (!playerReady || !ytPlayer || !playerState.activeAlbum || isScratchingAudio) return;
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

export function syncAudioSettings() {
  if (!playerReady || !ytPlayer) return;
  try {
    if (playerState.isMuted) {
      ytPlayer.mute?.();
    } else {
      ytPlayer.unMute?.();
      ytPlayer.setVolume?.(playerState.volume);
    }
    const rate = playerState.playbackRate || 1.0;
    const avail = ytPlayer.getAvailablePlaybackRates?.();
    if (Array.isArray(avail) && avail.length > 0) {
      let best = avail[0];
      let bestDiff = Math.abs(avail[0] - rate);
      for (const r of avail) {
        const d = Math.abs(r - rate);
        if (d < bestDiff) {
          best = r;
          bestDiff = d;
        }
      }
      ytPlayer.setPlaybackRate?.(best);
    } else {
      ytPlayer.setPlaybackRate?.(rate);
    }
  } catch {
    // ignore transient settings errors
  }
}

export function syncAudioWithState() {
  if (!playerReady || !ytPlayer) return;
  syncAudioSettings();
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

export function seekAudio(seconds, allowSeekAhead = true) {
  if (!playerReady || !ytPlayer) return;
  try {
    const dur = playerState.duration || ytPlayer.getDuration?.() || 0;
    const clamped = dur > 0 ? Math.max(0, Math.min(dur, seconds)) : Math.max(0, seconds);
    ytPlayer.seekTo(clamped, allowSeekAhead);
    updatePlaybackProgress(clamped, dur);
  } catch {
    // ignore
  }
}

export function setScratchPause(paused) {
  isScratchingAudio = Boolean(paused);
  if (!playerReady || !ytPlayer) return;
  try {
    if (paused) {
      ytPlayer.pauseVideo?.();
    } else if (playerState.isPlaying) {
      ytPlayer.playVideo?.();
    }
  } catch {
    // ignore
  }
}
