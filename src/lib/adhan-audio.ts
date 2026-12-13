let audioCtx: AudioContext | null = null;
let alertAudioEl: HTMLAudioElement | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

/**
 * Plays a calm offline-safe Adhan chime sequence using Web Audio API synthesis.
 */
export function playAdhanChime(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const notes = [392.0, 440.0, 493.88, 587.33]; // Calm G4-A4-B4-D5 Hijaz-inspired cadence
  const now = ctx.currentTime;

  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now + idx * 0.22);

    gain.gain.setValueAtTime(0.0001, now + idx * 0.22);
    gain.gain.exponentialRampToValueAtTime(0.08, now + idx * 0.22 + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.22 + 0.45);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + idx * 0.22);
    osc.stop(now + idx * 0.22 + 0.48);
  });
}

function getOrCreateAlertAudio(): HTMLAudioElement | null {
  if (typeof window === "undefined" || typeof Audio === "undefined") return null;
  if (!alertAudioEl) {
    alertAudioEl = new Audio("/audio/adhan-alert.mp3");
    alertAudioEl.preload = "auto";
  }
  return alertAudioEl;
}

/**
 * Unlocks HTML5 <audio> playback on user tap so foreground Adhan alerts can fire reliably.
 */
export function unlockAdhanAlertAudio(): void {
  const audio = getOrCreateAlertAudio();
  if (!audio) return;
  try {
    audio.muted = true;
    const p = audio.play();
    if (p) {
      p.then(() => {
        audio.pause();
        audio.currentTime = 0;
        audio.muted = false;
      }).catch(() => {
        audio.muted = false;
      });
    } else {
      audio.muted = false;
    }
  } catch {
    audio.muted = false;
  }
}

/**
 * Plays the ~6.5s Mishary Alafasy opening Adhan alert ("Allahu Akbar, Allahu Akbar"),
 * falling back to the gentle Web Audio chime if audio decoding fails.
 */
export function playAdhanAlertClip(onEnd?: () => void): void {
  const audio = getOrCreateAlertAudio();
  if (!audio) {
    playAdhanChime();
    onEnd?.();
    return;
  }

  try {
    audio.muted = false;
    audio.pause();
    audio.currentTime = 0;
    audio.onended = () => onEnd?.();
    audio.onerror = () => {
      playAdhanChime();
      onEnd?.();
    };
    const p = audio.play();
    if (p) {
      p.catch(() => {
        playAdhanChime();
        onEnd?.();
      });
    }
  } catch {
    playAdhanChime();
    onEnd?.();
  }
}

export function stopAdhanAlertClip(): void {
  if (!alertAudioEl) return;
  try {
    alertAudioEl.pause();
    alertAudioEl.currentTime = 0;
  } catch {
    // ignore
  }
}

/**
 * Plays Arabic or transliteration pronunciation offline using Web Speech API,
 * with a clean fallback timer if speechSynthesis isn't supported.
 */
export function speakPrayerPhrase(
  arabicText: string,
  transliteration: string,
  rate: 0.75 | 1.0,
  onComplete: () => void
): () => void {
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(arabicText || transliteration);
      utterance.lang = "ar-SA";
      utterance.rate = rate;
      utterance.onend = () => onComplete();
      utterance.onerror = () => onComplete();
      window.speechSynthesis.speak(utterance);

      return () => {
        window.speechSynthesis.cancel();
      };
    } catch {
      // Fallback below
    }
  }

  const durationMs = rate === 0.75 ? 4200 : 3000;
  const id = window.setTimeout(onComplete, durationMs);
  return () => window.clearTimeout(id);
}
