import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { LyricLine } from '../types';
import { loadBuiltinTranscript, playlistMap, subjectMap } from '../data/catalog';
import { fitToDuration, lineAt, parseTranscript } from '../data/transcript';
import { getTrack, importedAudioUrl, useImports } from './imports';
import { useLibrary, type RecentItem } from './library';
import { shuffle as shuffleArr } from '../lib/util';
import { throttledStorage } from '../lib/storage';

export interface PlayContext {
  kind: RecentItem['kind'] | 'search' | 'track' | 'queue';
  id: string;
  title: string;
}

interface PlayerState {
  context: PlayContext | null;
  baseOrder: string[];
  order: string[];
  index: number;
  manual: string[];
  currentId: string | null;
  playing: boolean;
  loading: boolean;
  position: number;
  duration: number;
  lines: LyricLine[];
  active: number;
  timed: boolean;
  mode: 'tts' | 'audio' | null;
  speakers: string[];
  shuffle: boolean;
  repeat: 'off' | 'all' | 'one';
  volume: number;
  muted: boolean;
  rate: number;
  error?: string;
}

export const usePlayer = create<PlayerState>()(
  persist(
    (): PlayerState => ({
      context: null,
      baseOrder: [],
      order: [],
      index: 0,
      manual: [],
      currentId: null,
      playing: false,
      loading: false,
      position: 0,
      duration: 0,
      lines: [],
      active: -1,
      timed: false,
      mode: null,
      speakers: [],
      shuffle: false,
      repeat: 'off',
      volume: 0.9,
      muted: false,
      rate: 1,
    }),
    {
      name: 'ibfy-player',
      storage: throttledStorage,
      partialize: (s) => ({
        context: s.context,
        baseOrder: s.baseOrder,
        order: s.order,
        index: s.index,
        manual: s.manual,
        currentId: s.currentId,
        position: s.position,
        shuffle: s.shuffle,
        repeat: s.repeat,
        volume: s.volume,
        muted: s.muted,
        rate: s.rate,
      }),
    },
  ),
);

const set = (p: Partial<PlayerState>) => usePlayer.setState(p);
const st = () => usePlayer.getState();

/* ------------------------------------------------------------------ engine */

let loadGen = 0;
let ttsGen = 0;
let audio: HTMLAudioElement | null = null;
let ttsLine = 0;
let ttsT0 = 0;
let ticker: number | undefined;
let lastSave = 0;
let lastTick = 0;
let pendingListen = 0;
const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined;

function getAudio() {
  if (!audio) {
    audio = new Audio();
    audio.preload = 'auto';
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('pause', () => st().mode === 'audio' && st().playing && !audio!.ended && set({ playing: false }));
    audio.addEventListener('play', () => set({ playing: true }));
    audio.addEventListener('error', () => {
      if (st().mode === 'audio') {
        set({ error: 'Could not load the audio file. Falling back to the voice reader.' });
        switchToTts();
      }
    });
  }
  return audio;
}

/* ---- voices */
let voices: SpeechSynthesisVoice[] = [];
function refreshVoices() {
  voices = synth?.getVoices() ?? [];
}
if (synth) {
  refreshVoices();
  synth.addEventListener?.('voiceschanged', refreshVoices);
}
export function englishVoices() {
  refreshVoices();
  const en = voices.filter((v) => /^en[-_]/i.test(v.lang) || v.lang === 'en');
  const score = (v: SpeechSynthesisVoice) =>
    (/natural|neural|online/i.test(v.name) ? 10 : 0) + (/google/i.test(v.name) ? 5 : 0) + (/en[-_](us|gb)/i.test(v.lang) ? 2 : 0) + (v.localService ? 0 : 1);
  return en.sort((a, b) => score(b) - score(a));
}
function voiceFor(speaker: string | undefined) {
  const list = englishVoices();
  if (!list.length) return undefined;
  const lib = useLibrary.getState();
  const a = list.find((v) => v.name === lib.voiceA) ?? list[0];
  const b =
    list.find((v) => v.name === lib.voiceB) ??
    list.find((v) => v.name !== a.name && /female|aria|jenny|sonia|libby|samantha|zira|hazel|natasha|emma|ava/i.test(v.name) !== /female|aria|jenny|sonia|libby|samantha|zira|hazel|natasha|emma|ava/i.test(a.name)) ??
    list.find((v) => v.name !== a.name) ??
    a;
  const idx = speaker ? st().speakers.indexOf(speaker) : 0;
  return idx % 2 === 1 ? b : a;
}

/* ---- ticking: keeps position / active line in sync */
function startTicker() {
  stopTicker();
  lastTick = performance.now();
  ticker = window.setInterval(tick, 100);
}
function stopTicker() {
  if (ticker) window.clearInterval(ticker);
  ticker = undefined;
}
function tick() {
  const s = st();
  const now = performance.now();
  const dt = (now - lastTick) / 1000;
  lastTick = now;
  if (!s.playing) return;
  let position = s.position;
  let active = s.active;
  if (s.mode === 'audio' && audio) {
    position = audio.currentTime;
    active = lineAt(s.lines, position);
  } else if (s.mode === 'tts') {
    const line = s.lines[ttsLine];
    if (line) position = Math.min(line.start + ((now - ttsT0) / 1000) * s.rate, Math.max(line.start, line.end - 0.05));
    active = ttsLine;
  }
  set({ position, active });
  pendingListen += dt;
  if (now - lastSave > 4000 && s.currentId) {
    lastSave = now;
    useLibrary.getState().addListen(pendingListen);
    pendingListen = 0;
    useLibrary.getState().saveProgress(s.currentId, position, s.duration);
  }
}

/* ---- TTS */
function speakFrom(i: number) {
  if (!synth) return;
  const my = ++ttsGen;
  synth.cancel();
  const s = st();
  if (i >= s.lines.length) {
    onEnded();
    return;
  }
  const line = s.lines[i];
  ttsLine = i;
  ttsT0 = performance.now();
  set({ position: line.start, active: i });
  const u = new SpeechSynthesisUtterance(line.text);
  const v = voiceFor(line.speaker);
  if (v) {
    u.voice = v;
    u.lang = v.lang;
  }
  u.rate = s.rate;
  u.volume = s.muted ? 0 : s.volume;
  u.onend = () => {
    if (my === ttsGen && st().playing) speakFrom(i + 1);
  };
  u.onerror = (e) => {
    if (my !== ttsGen || e.error === 'interrupted' || e.error === 'canceled') return;
    if (st().playing) speakFrom(i + 1);
  };
  // Chrome sometimes drops a speak() issued in the same tick as cancel().
  setTimeout(() => my === ttsGen && synth.speak(u), 30);
}

function switchToTts() {
  if (!st().lines.length) return next(true);
  audio?.pause();
  set({ mode: 'tts', duration: st().lines.at(-1)!.end, timed: false });
  if (st().playing) speakFrom(Math.max(0, lineAt(st().lines, st().position)));
}

function stopAll() {
  ttsGen++;
  synth?.cancel();
  if (audio) {
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
  }
}

async function transcriptFor(id: string): Promise<string | null> {
  const imp = useImports.getState();
  if (!imp.loaded) await imp.load();
  const { overrides, tracks } = useImports.getState();
  if (overrides[id]?.transcript) return overrides[id].transcript!;
  if (tracks[id]) return tracks[id].transcript;
  return loadBuiltinTranscript(id);
}

async function audioFor(id: string): Promise<string | null> {
  const { overrides, tracks } = useImports.getState();
  if (overrides[id]?.hasAudio || tracks[id]?.hasAudio) return importedAudioUrl(id);
  return getTrack(id)?.audio ?? null;
}

async function load(id: string, autoplay: boolean, startAt = 0) {
  const my = ++loadGen;
  stopAll();
  set({ currentId: id, loading: true, lines: [], active: -1, position: startAt, error: undefined, playing: autoplay });
  const track = getTrack(id);
  updateMediaSession(id);
  const [text, url] = await Promise.all([transcriptFor(id), audioFor(id)]);
  if (my !== loadGen) return;
  const parsed = text ? parseTranscript(text) : { lines: [], timed: false, speakers: [] as string[] };
  if (!url && !parsed.lines.length) {
    set({ loading: false, error: `"${track?.title ?? id}" isn't available yet.` });
    if (autoplay) next(true);
    else set({ playing: false });
    return;
  }
  if (url) {
    const a = getAudio();
    a.src = url;
    a.playbackRate = st().rate;
    a.volume = st().muted ? 0 : st().volume;
    set({ mode: 'audio', lines: parsed.lines, timed: parsed.timed, speakers: parsed.speakers, duration: 0 });
    await new Promise<void>((res) => {
      const done = () => res();
      a.addEventListener('loadedmetadata', done, { once: true });
      a.addEventListener('error', done, { once: true });
    });
    if (my !== loadGen || st().mode !== 'audio') return;
    const duration = isFinite(a.duration) ? a.duration : parsed.lines.at(-1)?.end ?? 0;
    const lines = parsed.lines.map((l) => ({ ...l }));
    if (!parsed.timed && lines.length) fitToDuration(lines, duration);
    set({ lines, duration, loading: false });
    a.currentTime = Math.min(startAt, Math.max(0, duration - 1));
    if (autoplay) a.play().catch(() => set({ playing: false }));
  } else {
    set({
      mode: 'tts',
      lines: parsed.lines,
      timed: false,
      speakers: parsed.speakers,
      duration: parsed.lines.at(-1)!.end,
      loading: false,
    });
    const i = Math.max(0, lineAt(parsed.lines, startAt));
    ttsLine = i;
    set({ position: parsed.lines[i].start, active: startAt > 0 ? i : -1 });
    if (autoplay) speakFrom(i);
  }
  startTicker();
}

function onEnded() {
  const s = st();
  if (s.currentId) useLibrary.getState().saveProgress(s.currentId, s.duration, s.duration);
  if (s.repeat === 'one') {
    seek(0);
    play();
    return;
  }
  next(true);
}

function isPlayable(id: string) {
  return !!getTrack(id)?.available;
}

/* ------------------------------------------------------------------ actions */

export function play() {
  const s = st();
  if (!s.currentId) {
    if (s.order.length) load(s.order[s.index] ?? s.order[0], true);
    return;
  }
  if (!s.lines.length && s.mode !== 'audio') {
    load(s.currentId, true, s.position);
    return;
  }
  set({ playing: true });
  if (s.mode === 'audio') getAudio().play().catch(() => set({ playing: false }));
  else speakFrom(Math.max(0, s.active >= 0 ? s.active : lineAt(s.lines, s.position)));
  startTicker();
}

export function pause() {
  const s = st();
  set({ playing: false });
  if (s.mode === 'audio') audio?.pause();
  else {
    ttsGen++;
    synth?.cancel();
    const line = s.lines[ttsLine];
    if (line) set({ position: line.start });
  }
  if (s.currentId) useLibrary.getState().saveProgress(s.currentId, st().position, s.duration);
}

export function togglePlay() {
  st().playing ? pause() : play();
}

export function seek(t: number) {
  const s = st();
  t = Math.max(0, Math.min(t, s.duration || 0));
  if (s.mode === 'audio' && audio) {
    audio.currentTime = t;
    set({ position: t, active: lineAt(s.lines, t) });
  } else {
    const i = Math.max(0, lineAt(s.lines, t));
    ttsLine = i;
    set({ position: s.lines[i]?.start ?? 0, active: i });
    if (s.playing) speakFrom(i);
  }
}

export function seekToLine(i: number) {
  const line = st().lines[i];
  if (line) {
    seek(line.start + 0.01);
    if (!st().playing) play();
  }
}

export function next(auto = false) {
  const s = st();
  if (s.manual.length) {
    const [id, ...rest] = s.manual;
    set({ manual: rest });
    load(id, true);
    return;
  }
  for (let i = s.index + 1; i < s.order.length; i++) {
    if (isPlayable(s.order[i])) {
      set({ index: i });
      load(s.order[i], auto ? true : s.playing || true);
      return;
    }
  }
  if (s.repeat === 'all') {
    const i = s.order.findIndex(isPlayable);
    if (i >= 0) {
      set({ index: i });
      load(s.order[i], true);
      return;
    }
  }
  // end of context
  pause();
  seek(0);
}

export function prev() {
  const s = st();
  if (s.position > 4) {
    seek(0);
    return;
  }
  for (let i = s.index - 1; i >= 0; i--) {
    if (isPlayable(s.order[i])) {
      set({ index: i });
      load(s.order[i], true);
      return;
    }
  }
  seek(0);
}

export function playContext(ctx: PlayContext, ids: string[], startId?: string, opts: { shuffle?: boolean } = {}) {
  const base = ids.filter((id) => getTrack(id));
  if (!base.length) return;
  const shuffleOn = opts.shuffle ?? st().shuffle;
  let order = base;
  let index = startId ? base.indexOf(startId) : base.findIndex(isPlayable);
  if (index < 0) index = 0;
  if (shuffleOn) {
    const first = startId ?? base.filter(isPlayable)[Math.floor(Math.random() * base.filter(isPlayable).length)] ?? base[0];
    order = [first, ...shuffleArr(base.filter((x) => x !== first))];
    index = 0;
  }
  set({ context: ctx, baseOrder: base, order, index, shuffle: shuffleOn });
  if (ctx.kind !== 'search' && ctx.kind !== 'track' && ctx.kind !== 'queue') useLibrary.getState().pushRecent(ctx.kind, ctx.id);
  const resume = useLibrary.getState().progress[order[index]];
  load(order[index], true, startId && resume && !resume.done && resume.pos > 10 ? resume.pos : 0);
}

/** Is this context the one currently loaded? */
export function isContext(kind: string, id: string) {
  const c = st().context;
  return !!c && c.kind === kind && c.id === id;
}

export function toggleShuffle() {
  const s = st();
  const on = !s.shuffle;
  if (on) {
    const cur = s.currentId;
    const rest = s.baseOrder.filter((x) => x !== cur);
    set({ shuffle: true, order: cur ? [cur, ...shuffleArr(rest)] : shuffleArr(rest), index: 0 });
  } else {
    set({ shuffle: false, order: s.baseOrder, index: Math.max(0, s.baseOrder.indexOf(s.currentId ?? '')) });
  }
}

export function cycleRepeat() {
  const r = st().repeat;
  set({ repeat: r === 'off' ? 'all' : r === 'all' ? 'one' : 'off' });
}

export function setVolume(v: number) {
  set({ volume: Math.max(0, Math.min(1, v)), muted: v <= 0 });
  if (audio) audio.volume = v;
}
export function toggleMute() {
  const m = !st().muted;
  set({ muted: m });
  if (audio) audio.volume = m ? 0 : st().volume;
}
export function setRate(r: number) {
  set({ rate: r });
  if (audio) audio.playbackRate = r;
  const s = st();
  if (s.mode === 'tts' && s.playing) speakFrom(ttsLine);
}

export function addToQueue(ids: string[]) {
  set({ manual: [...st().manual, ...ids.filter(isPlayable)] });
}
export function playNext(ids: string[]) {
  set({ manual: [...ids.filter(isPlayable), ...st().manual] });
}
export function removeFromQueue(i: number) {
  set({ manual: st().manual.filter((_, j) => j !== i) });
}
export function clearQueue() {
  set({ manual: [] });
}
export function jumpTo(orderIndex: number) {
  set({ index: orderIndex });
  load(st().order[orderIndex], true);
}
export function playFromQueue(i: number) {
  const s = st();
  const id = s.manual[i];
  set({ manual: s.manual.slice(i + 1) });
  load(id, true);
}

/** Restore the last session (paused) after a reload. */
export function restore() {
  const s = st();
  set({ playing: false });
  if (s.currentId && getTrack(s.currentId)) load(s.currentId, false, s.position);
}

/* ---- Media Session (lock screen / hardware keys) */
function updateMediaSession(id: string) {
  if (!('mediaSession' in navigator)) return;
  const t = getTrack(id);
  if (!t) return;
  const pl = playlistMap.get(t.playlistId);
  const subj = subjectMap.get(t.subjectId);
  navigator.mediaSession.metadata = new MediaMetadata({
    title: t.title,
    artist: subj?.short ?? 'IBfy',
    album: pl?.title ?? 'Imported',
    artwork: [{ src: new URL('favicon.svg', location.href).href, sizes: '512x512', type: 'image/svg+xml' }],
  });
}
if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
  const ms = navigator.mediaSession;
  ms.setActionHandler('play', () => play());
  ms.setActionHandler('pause', () => pause());
  ms.setActionHandler('nexttrack', () => next());
  ms.setActionHandler('previoustrack', () => prev());
  try {
    ms.setActionHandler('seekto', (d) => d.seekTime != null && seek(d.seekTime));
  } catch {
    /* unsupported */
  }
}

// Hot-patching the engine leaves timers and speech attached to a stale store; reload instead.
import.meta.hot?.accept(() => location.reload());
