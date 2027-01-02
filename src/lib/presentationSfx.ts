/**
 * Efectos de sonido del modo presentación, sintetizados con Web Audio (sin
 * archivos ni música con derechos): un suspenso cinematográfico que crece, el "tic" de
 * la ruleta, campanas al revelar un puesto del podio y un impacto épico al revelar al ganador.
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

/** Latido grave (bombo suave) en `t`. */
function thump(ac: AudioContext, out: AudioNode, t: number, v: number, nodes: AudioScheduledSourceNode[]) {
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(78, t);
  o.frequency.exponentialRampToValueAtTime(42, t + 0.16);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + 0.25);
  nodes.push(o);
}

// El suspenso que está sonando (para poder cortarlo en cualquier momento).
let live: { stop: (fade?: number) => void } | null = null;
let liveUntil = 0;

/**
 * Suspenso cinematográfico que crece durante `ms` milisegundos: un zumbido grave que se
 * abre, un barrido de aire que sube, una nota que asciende y latidos que se aceleran.
 * Reemplaza al redoble de tambor.
 */
export function suspense(ms: number) {
  const ac = audio();
  if (!ac) return;
  stopRoll();
  const t0 = ac.currentTime + 0.02;
  const dur = Math.max(0.4, ms / 1000);
  const end = t0 + dur;
  const nodes: AudioScheduledSourceNode[] = [];
  const bus = ac.createGain();
  bus.gain.setValueAtTime(0, t0);
  bus.gain.linearRampToValueAtTime(0.62, t0 + 0.3);
  bus.connect(master!);

  // zumbido grave (La + Mi) que se va abriendo
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.value = 7;
  lp.frequency.setValueAtTime(140, t0);
  lp.frequency.exponentialRampToValueAtTime(1600, end);
  const dg = ac.createGain();
  dg.gain.setValueAtTime(0.02, t0);
  dg.gain.exponentialRampToValueAtTime(0.15, end);
  lp.connect(dg).connect(bus);
  for (const [fq, det] of [
    [55, -8],
    [55, 8],
    [82.41, 0],
    [110, -5],
  ] as const) {
    const o = ac.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = fq;
    o.detune.value = det;
    o.connect(lp);
    o.start(t0);
    o.stop(end + 0.4);
    nodes.push(o);
  }

  // nota que asciende (tensión)
  const rise = ac.createOscillator();
  const rg = ac.createGain();
  rise.type = 'triangle';
  rise.frequency.setValueAtTime(220, t0);
  rise.frequency.exponentialRampToValueAtTime(880, end);
  rg.gain.setValueAtTime(0.0001, t0);
  rg.gain.exponentialRampToValueAtTime(0.045, end);
  rise.connect(rg).connect(bus);
  rise.start(t0);
  rise.stop(end + 0.4);
  nodes.push(rise);

  // barrido de aire (ruido filtrado que sube)
  const src = ac.createBufferSource();
  src.buffer = noiseBuffer(ac);
  src.loop = true;
  const bp = ac.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 1.4;
  bp.frequency.setValueAtTime(350, t0);
  bp.frequency.exponentialRampToValueAtTime(6500, end);
  const ng = ac.createGain();
  ng.gain.setValueAtTime(0.0001, t0);
  ng.gain.exponentialRampToValueAtTime(0.2, end);
  src.connect(bp).connect(ng).connect(bus);
  src.start(t0);
  src.stop(end + 0.4);
  nodes.push(src);

  // latidos que se aceleran (lub-dub)
  for (let t = t0 + 0.2; t < end - 0.12; ) {
    const f = (t - t0) / dur;
    thump(ac, bus, t, 0.4 + 0.45 * f, nodes);
    thump(ac, bus, t + 0.15, 0.25 + 0.3 * f, nodes);
    t += 0.9 - 0.52 * f;
  }

  liveUntil = end;
  live = {
    stop: (fade = 0.06) => {
      const n = ac.currentTime;
      bus.gain.cancelScheduledValues(n);
      bus.gain.setValueAtTime(bus.gain.value, n);
      bus.gain.linearRampToValueAtTime(0, n + fade);
      for (const node of nodes) {
        try {
          node.stop(n + fade + 0.02);
        } catch {
          /* ya terminó */
        }
      }
    },
  };
}

/** Corta el suspenso que esté sonando. */
export function stopRoll() {
  live?.stop();
  live = null;
  liveUntil = 0;
}

/** "Tic" corto de la ruleta (cada salto de la luz). */
export function tick(v = 1) {
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime + 0.005;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(1500, t);
  o.frequency.exponentialRampToValueAtTime(950, t + 0.04);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.2 * v, t + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
  o.connect(g).connect(master!);
  o.start(t);
  o.stop(t + 0.08);
}

/**
 * Revelación de un puesto del podio: golpe grave suave, un acorde de campanas brillante
 * y un destello de aire. `pitch` sube el acorde (el 2° suena un tono más arriba que el 3°).
 */
export function chime(strength = 1, pitch = 1) {
  const ac = audio();
  if (!ac) return;
  stopRoll();
  const t = ac.currentTime + 0.01;
  // golpe grave suave
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(95, t);
  o.frequency.exponentialRampToValueAtTime(38, t + 0.5);
  g.gain.setValueAtTime(0.8 * strength, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
  o.connect(g).connect(master!);
  o.start(t);
  o.stop(t + 0.85);
  // campanas (parciales de campana: 1, 2.76, 5.4)
  const bell = ac.createGain();
  bell.gain.value = 0.17 * strength;
  bell.connect(master!);
  [659.25, 830.61, 987.77, 1318.51].forEach((fq, i) => {
    const at = t + i * 0.045;
    [
      [1, 1, 2.4],
      [2.76, 0.32, 1.2],
      [5.4, 0.1, 0.6],
    ].forEach(([ratio, amp, decay]) => {
      const p = ac.createOscillator();
      const pg = ac.createGain();
      p.type = 'sine';
      p.frequency.value = fq * pitch * ratio;
      pg.gain.setValueAtTime(0.0001, at);
      pg.gain.exponentialRampToValueAtTime(amp, at + 0.006);
      pg.gain.exponentialRampToValueAtTime(0.0001, at + decay);
      p.connect(pg).connect(bell);
      p.start(at);
      p.stop(at + decay + 0.05);
    });
  });
  // colchón suave que acompaña
  const pad = ac.createGain();
  pad.gain.setValueAtTime(0.0001, t);
  pad.gain.exponentialRampToValueAtTime(0.07 * strength, t + 0.15);
  pad.gain.exponentialRampToValueAtTime(0.0001, t + 2.2);
  pad.connect(master!);
  for (const fq of [164.81, 246.94, 329.63, 415.3]) {
    const p = ac.createOscillator();
    p.type = 'triangle';
    p.frequency.value = fq * pitch;
    p.connect(pad);
    p.start(t);
    p.stop(t + 2.3);
  }
  // destello de aire
  const src = ac.createBufferSource();
  src.buffer = noiseBuffer(ac);
  const hp = ac.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 7000;
  const ng = ac.createGain();
  ng.gain.setValueAtTime(0.0001, t);
  ng.gain.exponentialRampToValueAtTime(0.15 * strength, t + 0.02);
  ng.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
  src.connect(hp).connect(ng).connect(master!);
  src.start(t, Math.random(), 1.2);
}

/**
 * Revelación del ganador (1° puesto): la misma familia que las campanas del podio, pero
 * más grande. Golpe grave profundo, un rasgueo de campanas en dos octavas, un brillo de
 * notas agudas que cae, un colchón cálido y un destello largo. Suena un escalón más
 * arriba que el 2° (3° → 2° → 1° van subiendo).
 */
export function crown(strength = 1) {
  const ac = audio();
  if (!ac) return;
  stopRoll();
  const t = ac.currentTime + 0.01;
  const pitch = 1.26; // una tercera mayor sobre el 3° puesto
  // golpe grave profundo
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(110, t);
  o.frequency.exponentialRampToValueAtTime(34, t + 1.1);
  g.gain.setValueAtTime(0.95 * strength, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
  o.connect(g).connect(master!);
  o.start(t);
  o.stop(t + 1.6);
  // rasgueo de campanas (dos octavas)
  const bell = ac.createGain();
  bell.gain.value = 0.18 * strength;
  bell.connect(master!);
  const ring = (fq: number, at: number, amp: number, len: number) => {
    [
      [1, 1, len],
      [2.76, 0.3, len * 0.45],
      [5.4, 0.09, len * 0.22],
    ].forEach(([ratio, a, decay]) => {
      const p = ac.createOscillator();
      const pg = ac.createGain();
      p.type = 'sine';
      p.frequency.value = fq * ratio;
      pg.gain.setValueAtTime(0.0001, at);
      pg.gain.exponentialRampToValueAtTime(a * amp, at + 0.006);
      pg.gain.exponentialRampToValueAtTime(0.0001, at + decay);
      p.connect(pg).connect(bell);
      p.start(at);
      p.stop(at + decay + 0.05);
    });
  };
  [659.25, 830.61, 987.77, 1318.51, 1661.22, 1975.53].forEach((fq, i) => ring(fq * pitch, t + i * 0.04, 1, 3.6));
  // brillo: notas agudas que caen como chispas
  [2637.02, 2489.02, 1975.53, 1661.22, 1318.51].forEach((fq, i) => ring(fq * pitch, t + 0.42 + i * 0.09, 0.45, 0.9));
  // colchón cálido que se abre y se apaga
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(700, t);
  lp.frequency.exponentialRampToValueAtTime(2600, t + 0.5);
  lp.frequency.exponentialRampToValueAtTime(900, t + 4);
  const pad = ac.createGain();
  pad.gain.setValueAtTime(0.0001, t);
  pad.gain.exponentialRampToValueAtTime(0.1 * strength, t + 0.18);
  pad.gain.exponentialRampToValueAtTime(0.0001, t + 4.2);
  lp.connect(pad).connect(master!);
  for (const [i, fq] of [82.41, 164.81, 246.94, 329.63, 415.3, 493.88].entries()) {
    const p = ac.createOscillator();
    p.type = 'triangle';
    p.frequency.value = fq * pitch;
    p.detune.value = i % 2 ? 4 : -4;
    p.connect(lp);
    p.start(t);
    p.stop(t + 4.3);
  }
  // destello largo
  const src = ac.createBufferSource();
  src.buffer = noiseBuffer(ac);
  src.loop = true;
  const hp = ac.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 6500;
  const ng = ac.createGain();
  ng.gain.setValueAtTime(0.0001, t);
  ng.gain.exponentialRampToValueAtTime(0.2 * strength, t + 0.02);
  ng.gain.exponentialRampToValueAtTime(0.0001, t + 2.6);
  src.connect(hp).connect(ng).connect(master!);
  src.start(t);
  src.stop(t + 2.7);
}

/** Impacto épico (final de la outro): golpe grave, platillo largo y un acorde brillante. */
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

/** ¿Hay un suspenso sonando? */
export const rolling = () => liveUntil > 0 && !!ctx && ctx.currentTime < liveUntil;
