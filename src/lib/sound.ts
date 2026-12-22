/**
 * Sonidos de ceremonia sintetizados con Web Audio (sin archivos externos).
 * DESACTIVADOS por defecto: solo suenan si el visitante los activa.
 */
import { useSyncExternalStore } from 'react';

const KEY = 'lkq_sound_on';
// Sin botón de volumen en el sitio: los sonidos quedan siempre apagados.
// (Se borra la preferencia vieja por si alguien los había activado antes.)
let enabled = false;
try {
  localStorage.removeItem(KEY);
} catch {
  /* ignore */
}
const listeners = new Set<() => void>();
let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (!enabled) return null;
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

export function setSoundEnabled(v: boolean) {
  enabled = v;
  try {
    localStorage.setItem(KEY, v ? '1' : '0');
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l());
  if (v) playSound('click');
}

export function useSoundEnabled() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => enabled,
  );
}

function tone(ac: AudioContext, freq: number, start: number, dur: number, type: OscillatorType = 'sine', gain = 0.12) {
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0, start);
  g.gain.linearRampToValueAtTime(gain, start + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  o.connect(g).connect(ac.destination);
  o.start(start);
  o.stop(start + dur + 0.05);
}

function drumroll(ac: AudioContext, start: number, dur: number) {
  const len = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    const t = i / ac.sampleRate;
    const hit = Math.pow(Math.abs(Math.sin(t * Math.PI * (18 + t * 10))), 8);
    data[i] = (Math.random() * 2 - 1) * hit * (0.3 + (t / dur) * 0.7);
  }
  const src = ac.createBufferSource();
  src.buffer = buf;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 900;
  const g = ac.createGain();
  g.gain.value = 0.35;
  src.connect(filter).connect(g).connect(ac.destination);
  src.start(start);
}

export type SoundName = 'click' | 'vote' | 'drumroll' | 'fanfare' | 'whoosh';

export function playSound(name: SoundName) {
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime + 0.01;
  switch (name) {
    case 'click':
      tone(ac, 880, t, 0.08, 'triangle', 0.06);
      break;
    case 'whoosh':
      tone(ac, 220, t, 0.25, 'sawtooth', 0.03);
      tone(ac, 440, t + 0.05, 0.2, 'sine', 0.04);
      break;
    case 'vote':
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(ac, f, t + i * 0.08, 0.35, 'triangle', 0.09));
      break;
    case 'drumroll':
      drumroll(ac, t, 2.2);
      break;
    case 'fanfare':
      [
        [392, 0],
        [523.25, 0.12],
        [659.25, 0.24],
        [783.99, 0.36],
      ].forEach(([f, d]) => {
        tone(ac, f, t + d, 1.4, 'sawtooth', 0.045);
        tone(ac, f * 2, t + d, 1.2, 'triangle', 0.03);
      });
      tone(ac, 1046.5, t + 0.5, 1.6, 'triangle', 0.07);
      break;
  }
}
