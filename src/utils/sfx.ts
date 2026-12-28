let soundEnabled = true;
let audioCtx: AudioContext | null = null;

function getAudioCtx(): AudioContext | null {
  if (!audioCtx && typeof window !== 'undefined') {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq: number, duration: number, type: OscillatorType = 'sine', volume = 0.08, delay = 0) {
  if (!soundEnabled) return;
  try {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime + delay);
    gain.gain.setValueAtTime(volume, ctx.currentTime + delay);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime + delay);
    osc.stop(ctx.currentTime + delay + duration);
  } catch {
    // ignore audio errors
  }
}

export function setSoundEnabled(enabled: boolean) {
  soundEnabled = enabled;
}

export function getSoundEnabled(): boolean {
  return soundEnabled;
}

export const SFX = {
  click: () => playTone(540, 0.05, 'triangle', 0.06),
  flag: () => {
    playTone(660, 0.09, 'sine', 0.07, 0);
    playTone(990, 0.14, 'sine', 0.07, 0.08);
  },
  noise: () => {
    playTone(180, 0.06, 'sawtooth', 0.05, 0);
    playTone(320, 0.06, 'square', 0.04, 0.05);
  },
  coin: () => {
    playTone(587.33, 0.09, 'sine', 0.08, 0);
    playTone(880, 0.14, 'sine', 0.08, 0.07);
  },
  betray: () => {
    playTone(230, 0.14, 'sawtooth', 0.055, 0);
    playTone(175, 0.18, 'sawtooth', 0.055, 0.09);
  },
  fanfare: () => {
    playTone(523.25, 0.1, 'triangle', 0.08, 0);
    playTone(659.25, 0.1, 'triangle', 0.08, 0.09);
    playTone(783.99, 0.22, 'triangle', 0.08, 0.18);
  }
};
