/** Tiny synthesized sound effects via WebAudio — no audio files needed. */
let ctx: AudioContext | null = null;
let muted = typeof localStorage !== 'undefined' && localStorage.getItem('heist-muted') === '1';

export const isMuted = () => muted;
export function setMuted(v: boolean) {
  muted = v;
  try {
    localStorage.setItem('heist-muted', v ? '1' : '0');
  } catch {
    /* ignore */
  }
}

function audio(): AudioContext | null {
  if (muted || typeof window === 'undefined') return null;
  const AC =
    window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx ??= new AC();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(
  freq: number,
  start: number,
  dur: number,
  type: OscillatorType = 'triangle',
  gain = 0.12,
  toFreq?: number,
) {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + start;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (toFreq) osc.frequency.exponentialRampToValueAtTime(toFreq, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(a.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export const sfx = {
  click: () => tone(660, 0, 0.05, 'square', 0.04),
  flip: () => {
    tone(1200, 0, 0.04, 'triangle', 0.06);
    tone(900, 0.04, 0.05, 'triangle', 0.05);
  },
  draw: () => tone(500, 0, 0.12, 'triangle', 0.08, 900),
  swap: () => {
    tone(300, 0, 0.14, 'sawtooth', 0.04, 1000);
    tone(1000, 0.12, 0.12, 'sawtooth', 0.035, 400);
  },
  discard: () => tone(400, 0, 0.1, 'triangle', 0.08, 200),
  power: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.06, 0.12, 'square', 0.05)),
  heist: () => {
    for (let i = 0; i < 4; i++) {
      tone(650, i * 0.3, 0.15, 'square', 0.07, 950);
      tone(950, i * 0.3 + 0.15, 0.15, 'square', 0.07, 650);
    }
  },
  win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.09, 0.25, 'triangle', 0.1)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, i * 0.14, 0.25, 'sawtooth', 0.05)),
  deal: () => [0, 1, 2, 3].forEach((i) => tone(1400 - i * 80, i * 0.08, 0.03, 'triangle', 0.05)),
};
