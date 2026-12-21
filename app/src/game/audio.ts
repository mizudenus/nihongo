export type SfxKind = 'correct' | 'wrong' | 'complete' | 'tap' | 'refill';

let audioContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    if (!audioContext) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      audioContext = new Ctor();
    }
    if (audioContext.state === 'suspended') void audioContext.resume();
    return audioContext;
  } catch {
    return null;
  }
}

function tone(ctx: AudioContext, frequency: number, offset: number, duration: number, type: OscillatorType, volume: number): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const start = ctx.currentTime + offset;
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.03);
}

export function playSfx(kind: SfxKind, enabled: boolean): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    switch (kind) {
      case 'correct':
        tone(ctx, 659.25, 0, 0.16, 'sine', 0.055);
        tone(ctx, 880, 0.09, 0.24, 'sine', 0.05);
        break;
      case 'wrong':
        tone(ctx, 246.94, 0, 0.2, 'triangle', 0.045);
        tone(ctx, 196, 0.13, 0.24, 'triangle', 0.035);
        break;
      case 'complete':
        tone(ctx, 523.25, 0, 0.22, 'sine', 0.05);
        tone(ctx, 659.25, 0.11, 0.22, 'sine', 0.05);
        tone(ctx, 783.99, 0.22, 0.24, 'sine', 0.05);
        tone(ctx, 1046.5, 0.34, 0.45, 'sine', 0.045);
        break;
      case 'refill':
        tone(ctx, 392, 0, 0.18, 'sine', 0.04);
        tone(ctx, 523.25, 0.12, 0.28, 'sine', 0.04);
        break;
      case 'tap':
        tone(ctx, 587.33, 0, 0.06, 'sine', 0.025);
        break;
    }
  } catch {
    // Audio is a progressive enhancement; never let it interrupt play.
  }
}
