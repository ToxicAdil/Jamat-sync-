const COMMS_MUTE_STORAGE_KEY = "jamaah_comms_muted";

let audioCtx: AudioContext | null = null;
let ringIntervalId: number | null = null;
let activeRingNodes: Array<{ osc: OscillatorNode; gain: GainNode }> = [];

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === "suspended") {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function isCommsMuted(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(COMMS_MUTE_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

export function setCommsMuted(muted: boolean): void {
  if (muted) {
    stopGroupRingtone();
  }
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(COMMS_MUTE_STORAGE_KEY, String(muted));
  } catch {
    // ignore
  }
}

/**
 * Unlocks Web Audio cleanly on first user interaction for mobile Chrome/Safari.
 */
export function unlockCommsAudio(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => {});
    }
    const buffer = ctx.createBuffer(1, 1, 22050);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(ctx.destination);
    src.start(0);
  } catch {
    // ignore
  }
}

/**
 * Plays a soft 2-note chime (523Hz -> 784Hz, ~250ms) when a message arrives.
 */
export function playMessageChime(): void {
  if (isCommsMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const notes = [
      { freq: 523.25, start: now, duration: 0.12 },
      { freq: 783.99, start: now + 0.1, duration: 0.16 },
    ];

    for (const n of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(n.freq, n.start);

      gain.gain.setValueAtTime(0.0001, n.start);
      gain.gain.exponentialRampToValueAtTime(0.08, n.start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, n.start + n.duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(n.start);
      osc.stop(n.start + n.duration + 0.01);
    }
  } catch {
    // ignore
  }
}

function playSingleRingBurst(): void {
  if (isCommsMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const bursts = [
      { offset: 0, freqs: [440, 554.37], dur: 0.32 },
      { offset: 0.38, freqs: [440, 659.25], dur: 0.4 },
    ];

    for (const burst of bursts) {
      for (const freq of burst.freqs) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + burst.offset);

        gain.gain.setValueAtTime(0.0001, now + burst.offset);
        gain.gain.exponentialRampToValueAtTime(0.06, now + burst.offset + 0.03);
        gain.gain.exponentialRampToValueAtTime(
          0.0001,
          now + burst.offset + burst.dur
        );

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + burst.offset);
        osc.stop(now + burst.offset + burst.dur + 0.02);

        const nodeRef = { osc, gain };
        activeRingNodes.push(nodeRef);
        osc.onended = () => {
          activeRingNodes = activeRingNodes.filter((item) => item !== nodeRef);
        };
      }
    }
  } catch {
    // ignore
  }
}

/**
 * Starts a gentle repeating ring pattern (two soft harmonic tones every 2.5s).
 */
export function startGroupRingtone(): void {
  if (typeof window === "undefined" || isCommsMuted()) return;
  if (ringIntervalId !== null) return;

  playSingleRingBurst();
  ringIntervalId = window.setInterval(() => {
    if (isCommsMuted()) {
      stopGroupRingtone();
      return;
    }
    playSingleRingBurst();
  }, 2500);
}

/**
 * Stops the repeating ringtone and cleans up any active ring oscillators immediately.
 */
export function stopGroupRingtone(): void {
  if (typeof window !== "undefined" && ringIntervalId !== null) {
    window.clearInterval(ringIntervalId);
    ringIntervalId = null;
  }
  for (const node of activeRingNodes) {
    try {
      node.gain.gain.cancelScheduledValues(0);
      node.gain.gain.setValueAtTime(0.0001, 0);
      node.osc.stop();
      node.osc.disconnect();
      node.gain.disconnect();
    } catch {
      // ignore already-stopped nodes
    }
  }
  activeRingNodes = [];
}
