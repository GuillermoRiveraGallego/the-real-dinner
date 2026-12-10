/**
 * Feedback háptico y sonoro.
 * - Android/Chrome: navigator.vibrate.
 * - iOS Safari (18+): no soporta vibrate; se usa el truco del <input type="checkbox" switch>,
 *   cuyo cambio produce un "tap" háptico nativo. Solo funciona dentro de un gesto del usuario.
 * - Sonidos sintetizados con Web Audio (sin ficheros), desactivables.
 */
import { storage } from './storage';

let iosLabel: HTMLLabelElement | null = null;

function iosHaptic() {
  if (typeof document === 'undefined') return;
  if (!iosLabel) {
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    input.id = 'dc-haptic-switch';
    input.setAttribute('aria-hidden', 'true');
    input.tabIndex = -1;
    input.style.cssText = 'position:fixed;left:-9999px;opacity:0;pointer-events:none;';
    iosLabel = document.createElement('label');
    iosLabel.htmlFor = input.id;
    iosLabel.setAttribute('aria-hidden', 'true');
    iosLabel.style.cssText = 'position:fixed;left:-9999px;opacity:0;pointer-events:none;';
    document.body.append(input, iosLabel);
  }
  iosLabel.click();
}

const isIOS = typeof navigator !== 'undefined' && /iP(hone|ad|od)/.test(navigator.userAgent);

export type HapticKind = 'tap' | 'tick' | 'success' | 'warning' | 'heavy';
const PATTERNS: Record<HapticKind, number | number[]> = {
  tap: 10,
  tick: 6,
  success: [20, 60, 30, 60, 60],
  warning: [40, 40, 40],
  heavy: 35,
};

export function haptic(kind: HapticKind = 'tap') {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator && !isIOS) {
      navigator.vibrate(PATTERNS[kind]);
    } else if (isIOS) {
      iosHaptic();
      if (kind === 'success') setTimeout(iosHaptic, 120);
    }
  } catch {
    /* sin soporte */
  }
}

// ---------- Sonido ----------
const SOUND_KEY = 'dc:sound';
let ctx: AudioContext | null = null;

export const isSoundOn = () => storage.get(SOUND_KEY, true);
export const setSoundOn = (on: boolean) => storage.set(SOUND_KEY, on);

function audio(): AudioContext | null {
  if (!isSoundOn()) return null;
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx ??= new AC();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** Llamar en un gesto del usuario para desbloquear el audio en iOS. */
export function unlockAudio() {
  audio();
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', gain = 0.15) {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + start;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(a.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noise(dur: number, gain = 0.5, lowpass = 900) {
  const a = audio();
  if (!a) return;
  const len = Math.floor(a.sampleRate * dur);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = lowpass;
  const g = a.createGain();
  g.gain.value = gain;
  src.connect(f).connect(g).connect(a.destination);
  src.start();
}

export const sounds = {
  boom: () => {
    noise(1.2, 0.9, 700);
    tone(90, 0, 0.5, 'sawtooth', 0.25);
    tone(55, 0.05, 0.8, 'sine', 0.5);
  },
  fuse: () => tone(2200, 0, 0.02, 'square', 0.035),
  stop: () => {
    tone(880, 0, 0.12, 'square', 0.12);
    tone(660, 0.12, 0.12, 'square', 0.12);
    tone(440, 0.24, 0.3, 'square', 0.12);
  },
  tick: () => tone(1400, 0, 0.035, 'square', 0.05),
  pop: () => tone(620, 0, 0.08, 'triangle', 0.12),
  whoosh: () => {
    tone(220, 0, 0.25, 'sawtooth', 0.04);
    tone(330, 0.05, 0.25, 'sawtooth', 0.03);
  },
  beep: (high = false) => tone(high ? 1046 : 660, 0, 0.14, 'triangle', 0.16),
  heartbeat: () => {
    tone(70, 0, 0.12, 'sine', 0.5);
    tone(60, 0.16, 0.14, 'sine', 0.4);
  },
  win: () => {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, i * 0.11, 0.28, 'triangle', 0.16));
    tone(1318.5, 0.48, 0.6, 'triangle', 0.12);
  },
  nope: () => tone(180, 0, 0.16, 'sawtooth', 0.06),
  like: () => {
    tone(880, 0, 0.08, 'triangle', 0.1);
    tone(1320, 0.07, 0.12, 'triangle', 0.1);
  },
};
