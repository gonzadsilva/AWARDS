/**
 * Música de fondo de la presentación.
 *
 * La canción la elige el admin desde su compu y se guarda SOLO en ese navegador
 * (IndexedDB): nunca se sube al sitio ni a Supabase, así que no se distribuye.
 * Suena en bucle, entra y sale con fundido, y baja sola (ducking) cuando se
 * reproduce el clip de un nominado; vuelve al pasar de diapositiva.
 */
import { useSyncExternalStore } from 'react';

const DB_NAME = 'lkq-presentacion';
const STORE = 'musica';
const SONG_KEY = 'cancion';
const VOL_KEY = 'lkq_pres_music_vol';
const DUCK_LEVEL = 0.15;
const FADE_MS = 900;

export interface MusicState {
  name: string | null;
  playing: boolean;
  volume: number;
  ducked: boolean;
  error: string | null;
}

let state: MusicState = { name: null, playing: false, volume: readVolume(), ducked: false, error: null };
const listeners = new Set<() => void>();
let audio: HTMLAudioElement | null = null;
let objectUrl: string | null = null;
let fadeRaf = 0;
/** Lo que pidió el admin (la pausa real llega al terminar el fundido). */
let wantPlay = false;

function readVolume() {
  try {
    const v = Number(localStorage.getItem(VOL_KEY));
    return v > 0 && v <= 1 ? v : 0.6;
  } catch {
    return 0.6;
  }
}

function set(patch: Partial<MusicState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

export function useMusic() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => state,
  );
}

/* ───────────── IndexedDB (la canción queda en esta compu) ───────────── */

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idb<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const req = fn(db.transaction(STORE, mode).objectStore(STORE));
      req.onsuccess = () => resolve(req.result as T);
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}

/* ───────────── Reproducción ───────────── */

const target = () => state.volume * (state.ducked ? DUCK_LEVEL : 1);

function fadeTo(to: number, ms = FADE_MS, then?: () => void) {
  if (!audio) return;
  cancelAnimationFrame(fadeRaf);
  const el = audio;
  const from = el.volume;
  const t0 = performance.now();
  const step = (t: number) => {
    const k = Math.min(1, (t - t0) / ms);
    el.volume = Math.max(0, Math.min(1, from + (to - from) * k));
    if (k < 1) fadeRaf = requestAnimationFrame(step);
    else then?.();
  };
  fadeRaf = requestAnimationFrame(step);
}

function load(blob: Blob, name: string) {
  if (!audio) {
    audio = new Audio();
    audio.loop = true;
    audio.preload = 'auto';
  }
  wantPlay = false;
  audio.pause();
  if (objectUrl) URL.revokeObjectURL(objectUrl);
  objectUrl = URL.createObjectURL(blob);
  audio.src = objectUrl;
  audio.volume = 0;
  set({ name, playing: false, error: null });
}

/** Al abrir la presentación: recupera la canción guardada en este navegador (no arranca sola). */
export async function initMusic() {
  if (state.name || typeof indexedDB === 'undefined') return;
  try {
    const saved = await idb<{ blob: Blob; name: string } | undefined>('readonly', (s) => s.get(SONG_KEY));
    if (saved?.blob) load(saved.blob, saved.name);
  } catch {
    /* sin IndexedDB (modo privado estricto): se elige la canción cada vez */
  }
}

/** Al salir de la presentación: la música se detiene. */
export function stopMusic() {
  wantPlay = false;
  set({ playing: false });
  if (!audio || audio.paused) return;
  fadeTo(0, 400, () => audio?.pause());
}

export async function chooseSong(file: File) {
  if (!file.type.startsWith('audio/')) {
    set({ error: 'Elegí un archivo de audio (MP3, M4A, OGG, WAV…).' });
    return;
  }
  load(file, file.name.replace(/\.[^.]+$/, ''));
  try {
    await idb('readwrite', (s) => s.put({ blob: file, name: file.name.replace(/\.[^.]+$/, '') }, SONG_KEY));
  } catch {
    /* si no se puede guardar, igual suena en esta sesión */
  }
  void play();
}

export async function removeSong() {
  wantPlay = false;
  cancelAnimationFrame(fadeRaf);
  if (audio) {
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
  }
  if (objectUrl) URL.revokeObjectURL(objectUrl);
  objectUrl = null;
  set({ name: null, playing: false, error: null });
  try {
    await idb('readwrite', (s) => s.delete(SONG_KEY));
  } catch {
    /* ignore */
  }
}

export async function play() {
  if (!audio || !state.name) return;
  wantPlay = true;
  set({ playing: true, error: null });
  try {
    if (audio.paused) {
      audio.volume = 0;
      await audio.play();
    }
    fadeTo(target());
  } catch {
    wantPlay = false;
    set({ playing: false, error: 'El navegador bloqueó el audio: tocá Reproducir otra vez.' });
  }
}

export function pause() {
  wantPlay = false;
  set({ playing: false });
  if (!audio || audio.paused) return;
  fadeTo(0, 600, () => {
    if (!wantPlay) audio?.pause();
  });
}

export function toggleMusic() {
  if (!audio || !state.name) return;
  if (wantPlay) pause();
  else void play();
}

export function setVolume(v: number) {
  const volume = Math.max(0, Math.min(1, v));
  try {
    localStorage.setItem(VOL_KEY, String(volume));
  } catch {
    /* ignore */
  }
  set({ volume });
  if (audio && wantPlay) {
    cancelAnimationFrame(fadeRaf);
    audio.volume = target();
  }
}

/** Baja la música mientras suena el clip de un nominado (y la vuelve a subir). */
export function duckMusic(on: boolean) {
  if (state.ducked === on) return;
  set({ ducked: on });
  if (audio && wantPlay) fadeTo(target(), 700);
}

/** Aviso que manda el reproductor de clips al darle play (lo escucha la presentación). */
export const MEDIA_PLAY_EVENT = 'lkq:media-play';
