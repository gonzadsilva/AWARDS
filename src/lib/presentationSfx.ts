/**
 * Efectos de sonido del modo presentación, sintetizados con Web Audio (sin
 * archivos ni música con derechos): redoble de tambor durante el suspenso,
 * un golpe cuando se frena la ruleta y un impacto épico al revelar al ganador.
 * Se pueden apagar desde el botón de música (queda guardado en este navegador).
 */
import { useSyncExternalStore } from 'react';

const KEY = 'lkq_pres_sfx';
let enabled = (() => {
  try {
    return localStorage.getItem(KEY) !== '0';
  } catch {
    return true;
  }
})();
const listeners = new Set<() => void>();
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noise: AudioBuffer | null = null;

function audio(): AudioContext | null {
  if (!enabled) return null;
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.85;
    // Compresor suave: el impacto suena fuerte sin saturar.
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    master.connect(comp).connect(ctx.destination);
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** Llamar en un clic o tecla: los navegadores solo dejan sonar audio después de una interacción. */
export function unlockSfx() {
  audio();
}

export function setSfxEnabled(v: boolean) {
  enabled = v;
  try {
    localStorage.setItem(KEY, v ? '1' : '0');
  } catch {
    /* ignore */
  }
  if (!v) stopRoll();
  listeners.forEach((l) => l());
}

export function useSfxEnabled() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => enabled,
  );
}

function noiseBuffer(ac: AudioContext) {
  if (noise && noise.sampleRate === ac.sampleRate) return noise;
  const len = ac.sampleRate * 2;
  noise = ac.createBuffer(1, len, ac.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return noise;
}

/** Golpe de redoblante en `t` con volumen `v`. */
function snare(ac: AudioContext, t: number, v: number) {
  const src = ac.createBufferSource();
  src.buffer = noiseBuffer(ac);
  const bp = ac.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 1900 + Math.random() * 400;
  bp.Q.value = 0.8;
  const g = ac.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(v, t + 0.003);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
  src.connect(bp).connect(g).connect(master!);
  src.start(t, Math.random() * 1.5, 0.13);
  // cuerpo del tambor
  const o = ac.createOscillator();
  const og = ac.createGain();
  o.frequency.setValueAtTime(220, t);
  o.frequency.exponentialRampToValueAtTime(140, t + 0.05);
  og.gain.setValueAtTime(v * 0.35, t);
  og.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
  o.connect(og).connect(master!);
  o.start(t);
  o.stop(t + 0.08);
}

let rollTimer = 0;
let rollUntil = 0;

/** Redoble que crece durante `ms` milisegundos. */
export function drumroll(ms: number) {
  const ac = audio();
  if (!ac) return;
  stopRoll();
  const start = ac.currentTime + 0.02;
  const end = start + ms / 1000;
  rollUntil = end;
  // Se programa por tandas cortas para poder cortarlo en cualquier momento.
  let next = start;
  const schedule = () => {
    const horizon = Math.min(end, ac.currentTime + 0.25);
    while (next < horizon) {
      const f = (next - start) / Math.max(0.001, end - start);
      snare(ac, next, 0.12 + 0.5 * Math.pow(f, 1.6));
      next += 1 / (16 + 10 * f) + (Math.random() - 0.5) * 0.006;
    }
    if (next < end) rollTimer = window.setTimeout(schedule, 120);
  };
  schedule();
}

export function stopRoll() {
  window.clearTimeout(rollTimer);
  rollTimer = 0;
  rollUntil = 0;
}

/** Golpe seco (la ruleta se frena en el ganador / aparece un puesto del podio). */
export function hit(strength = 1) {
  const ac = audio();
  if (!ac) return;
  stopRoll();
  const t = ac.currentTime + 0.01;
  // bombo
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.frequency.setValueAtTime(150, t);
  o.frequency.exponentialRampToValueAtTime(45, t + 0.25);
  g.gain.setValueAtTime(0.9 * strength, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
  o.connect(g).connect(master!);
  o.start(t);
  o.stop(t + 0.5);
  // platillo corto
  const src = ac.createBufferSource();
  src.buffer = noiseBuffer(ac);
  const hp = ac.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 6000;
  const ng = ac.createGain();
  ng.gain.setValueAtTime(0.35 * strength, t);
  ng.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
  src.connect(hp).connect(ng).connect(master!);
  src.start(t, 0, 0.7);
}

/** Impacto épico de la revelación: golpe grave, platillo largo y un acorde brillante. */
export function impact() {
  const ac = audio();
  if (!ac) return;
  stopRoll();
  const t = ac.currentTime + 0.01;
  // golpe sub-grave
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(120, t);
  o.frequency.exponentialRampToValueAtTime(32, t + 1.1);
  g.gain.setValueAtTime(1, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 1.6);
  o.connect(g).connect(master!);
  o.start(t);
  o.stop(t + 1.7);
  // platillo crash
  const src = ac.createBufferSource();
  src.buffer = noiseBuffer(ac);
  src.loop = true;
  const hp = ac.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 3500;
  const ng = ac.createGain();
  ng.gain.setValueAtTime(0.45, t);
  ng.gain.exponentialRampToValueAtTime(0.001, t + 3.2);
  src.connect(hp).connect(ng).connect(master!);
  src.start(t);
  src.stop(t + 3.3);
  // acorde de "fanfarria" (Do mayor abierto) que se abre y se apaga
  const notes = [130.81, 196.0, 261.63, 329.63, 392.0, 523.25];
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(900, t);
  lp.frequency.exponentialRampToValueAtTime(4200, t + 0.35);
  lp.frequency.exponentialRampToValueAtTime(1200, t + 3);
  const cg = ac.createGain();
  cg.gain.setValueAtTime(0, t);
  cg.gain.linearRampToValueAtTime(0.16, t + 0.06);
  cg.gain.exponentialRampToValueAtTime(0.001, t + 3.4);
  lp.connect(cg).connect(master!);
  for (const [i, f] of notes.entries()) {
    for (const det of [-6, 6]) {
      const n = ac.createOscillator();
      n.type = 'sawtooth';
      n.frequency.value = f;
      n.detune.value = det + (i % 2 ? 2 : -2);
      n.connect(lp);
      n.start(t);
      n.stop(t + 3.5);
    }
  }
}

/** ¿Hay un redoble sonando? */
export const rolling = () => rollUntil > 0 && !!ctx && ctx.currentTime < rollUntil;
