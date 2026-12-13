import { playAdhanChime } from "@/lib/adhan-audio";

export type PlaybackRate = 0.85 | 1.0;

export interface RecitationRequest {
  surahNumber?: number;
  audioUrls?: string[];
  isChimeOnly?: boolean;
  durationSec: number;
  rate: PlaybackRate;
  onProgress?: (percent: number) => void;
  onEnd: () => void;
}

export interface ActiveRecitationController {
  pause: () => void;
  resume: () => void;
  replay: () => void;
  stop: () => void;
  setRate: (rate: PlaybackRate) => void;
}

const HISN_AUDIO_BASE =
  "https://raw.githubusercontent.com/YousefAsalya/Islamic-Pro-azkar-API/main/audio";

export const HISN_SALAH_AUDIO = {
  sana: [`${HISN_AUDIO_BASE}/28.mp3`],
  ruku: [`${HISN_AUDIO_BASE}/33.mp3`],
  qaumah: [`${HISN_AUDIO_BASE}/38.mp3`, `${HISN_AUDIO_BASE}/39.mp3`],
  sujoodAndJalsa: [`${HISN_AUDIO_BASE}/41.mp3`, `${HISN_AUDIO_BASE}/48.mp3`],
  tashahhud: [`${HISN_AUDIO_BASE}/52.mp3`],
  duroodAndDua: [`${HISN_AUDIO_BASE}/53.mp3`, `${HISN_AUDIO_BASE}/57.mp3`],
} as const;

export function getAlQuranCdnUrl(surahNumber: number): string {
  return `https://cdn.islamic.network/quran/audio-surah/128/ar.alafasy/${surahNumber}.mp3`;
}

function applyAudioPitchAndRate(
  audio: HTMLAudioElement,
  rate: PlaybackRate
): void {
  audio.playbackRate = rate;
  audio.preservesPitch = true;
  const legacyAudio = audio as HTMLAudioElement & {
    mozPreservesPitch?: boolean;
    webkitPreservesPitch?: boolean;
  };
  legacyAudio.mozPreservesPitch = true;
  legacyAudio.webkitPreservesPitch = true;
}

/**
 * Streams real human Qari MP3 recordings:
 * - Quran Surahs (Al-Fatihah, Al-Ikhlas, Al-Kawthar, Al-Asr) via AlQuran Cloud (Mishary Alafasy)
 * - Salah adhkar via Hisn Al-Muslim (Sheikh Hamad Al-Durayhim)
 * - Tasleem (Salam) via gentle studio chime indicator (never robotic browser TTS)
 */
export function startSalahRecitation(
  req: RecitationRequest
): ActiveRecitationController {
  let stopped = false;
  let paused = false;
  let currentRate: PlaybackRate = req.rate;
  let audioEl: HTMLAudioElement | null = null;
  let chimeTimer: number | null = null;
  let chimeProgressTimer: number | null = null;

  const urls =
    typeof req.surahNumber === "number"
      ? [getAlQuranCdnUrl(req.surahNumber)]
      : req.audioUrls && req.audioUrls.length > 0
      ? req.audioUrls
      : [];

  const clearChimeTimers = () => {
    if (chimeTimer !== null) {
      window.clearTimeout(chimeTimer);
      chimeTimer = null;
    }
    if (chimeProgressTimer !== null) {
      window.clearInterval(chimeProgressTimer);
      chimeProgressTimer = null;
    }
  };

  const cleanupAudio = () => {
    if (audioEl) {
      audioEl.onended = null;
      audioEl.onerror = null;
      audioEl.ontimeupdate = null;
      try {
        audioEl.pause();
        audioEl.src = "";
      } catch {
        // ignore
      }
      audioEl = null;
    }
  };

  const stopAll = () => {
    stopped = true;
    clearChimeTimers();
    cleanupAudio();
  };

  const playChimeIndicator = () => {
    if (stopped) return;
    clearChimeTimers();
    playAdhanChime();
    const durationMs = 2800;
    const startedAt = Date.now();
    chimeProgressTimer = window.setInterval(() => {
      if (stopped || paused) return;
      const pct = Math.min(
        98,
        Math.round(((Date.now() - startedAt) / durationMs) * 100)
      );
      req.onProgress?.(pct);
    }, 150);
    chimeTimer = window.setTimeout(() => {
      if (stopped) return;
      clearChimeTimers();
      req.onProgress?.(100);
      req.onEnd();
    }, durationMs);
  };

  const playUrlAtIndex = (idx: number) => {
    if (stopped) return;
    if (idx >= urls.length) {
      req.onProgress?.(100);
      req.onEnd();
      return;
    }

    if (typeof Audio === "undefined") {
      playChimeIndicator();
      return;
    }

    cleanupAudio();
    const audio = new Audio(urls[idx]);
    applyAudioPitchAndRate(audio, currentRate);
    audioEl = audio;

    audio.ontimeupdate = () => {
      if (stopped || !audio.duration || !Number.isFinite(audio.duration)) return;
      const segmentShare = 100 / urls.length;
      const basePct = idx * segmentShare;
      const segmentPct = (audio.currentTime / audio.duration) * segmentShare;
      req.onProgress?.(Math.min(100, Math.round(basePct + segmentPct)));
    };

    audio.onended = () => {
      if (stopped) return;
      playUrlAtIndex(idx + 1);
    };

    audio.onerror = () => {
      if (stopped) return;
      // If a clip fails (e.g. offline), advance cleanly instead of falling back to robotic TTS
      cleanupAudio();
      if (idx + 1 < urls.length) {
        playUrlAtIndex(idx + 1);
      } else {
        req.onProgress?.(100);
        req.onEnd();
      }
    };

    audio.play().catch(() => {
      if (stopped) return;
      cleanupAudio();
      playChimeIndicator();
    });
  };

  if (req.isChimeOnly || urls.length === 0) {
    playChimeIndicator();
  } else {
    playUrlAtIndex(0);
  }

  return {
    pause: () => {
      paused = true;
      if (audioEl) {
        audioEl.pause();
      }
    },
    resume: () => {
      paused = false;
      if (audioEl) {
        applyAudioPitchAndRate(audioEl, currentRate);
        audioEl.play().catch(() => playChimeIndicator());
      }
    },
    replay: () => {
      paused = false;
      req.onProgress?.(0);
      if (req.isChimeOnly || urls.length === 0) {
        playChimeIndicator();
      } else {
        playUrlAtIndex(0);
      }
    },
    stop: stopAll,
    setRate: (nextRate: PlaybackRate) => {
      currentRate = nextRate;
      if (audioEl) {
        applyAudioPitchAndRate(audioEl, nextRate);
      }
    },
  };
}
