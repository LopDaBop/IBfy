import { create } from 'zustand';
import type { UserPlaylist } from '../types';
import { subjects } from '../data/catalog';
import { uid } from '../lib/util';

export type QStatus = 'got' | 'missed';
export interface RecentItem {
  kind: 'playlist' | 'topic' | 'subject' | 'liked' | 'user' | 'mix' | 'more';
  id: string;
  at: number;
}

export interface LibraryData {
  onboarded: boolean;
  visibleSubjects: string[];
  pinnedSubjects: string[];
  likedHidden: boolean;
  likedPosition: 'top' | 'bottom';
  customCovers: Record<string, string>;
  liked: Record<string, number>;
  savedPlaylists: Record<string, number>;
  userPlaylists: UserPlaylist[];
  recent: RecentItem[];
  progress: Record<string, { pos: number; dur: number; at: number; done?: boolean }>;
  listenedSeconds: Record<string, number>; // per day yyyy-mm-dd
  questions: Record<string, { s: QStatus; at: number }>;
  paperLinks: Record<string, { url?: string; ms?: string }>;
  voiceA?: string;
  voiceB?: string;
  libraryFilter: string;
  librarySort: 'recent' | 'alpha' | 'creator';
  libraryView: 'list' | 'compact' | 'grid';
  sidebarCollapsed: boolean;
  rightPanel: 'none' | 'nowplaying' | 'queue';
  tourDismissed: boolean;
}

export interface LibraryState extends LibraryData {
  setOnboarded: (ids: string[]) => void;
  toggleSubject: (id: string, show?: boolean) => void;
  togglePinSubject: (id: string) => void;
  setCustomCover: (key: string, url: string | null) => void;
  toggleLike: (trackId: string) => void;
  toggleSavePlaylist: (id: string) => void;
  createPlaylist: (name?: string, trackIds?: string[], isPublic?: boolean) => string;
  renamePlaylist: (id: string, name: string, description?: string, isPublic?: boolean) => void;
  setPlaylistVisibility: (id: string, isPublic: boolean) => void;
  setPlaylistCover: (id: string, coverUrl: string | undefined) => void;
  deletePlaylist: (id: string) => void;
  addToPlaylist: (id: string, trackIds: string[]) => void;
  removeFromPlaylist: (id: string, trackId: string) => void;
  pushRecent: (kind: RecentItem['kind'], id: string) => void;
  saveProgress: (trackId: string, pos: number, dur: number) => void;
  markPlayed: (trackId: string, done: boolean) => void;
  addListen: (sec: number) => void;
  setQuestion: (id: string, s: QStatus | null) => void;
  setPaperLink: (key: string, field: 'url' | 'ms', value: string) => void;
  set: (p: Partial<LibraryData>) => void;
}

const PLAYLIST_COLORS = ['#ff8a1f', '#e8590c', '#7048e8', '#1c7ed6', '#2f9e44', '#c2255c', '#0c8599', '#f08c00'];
const today = () => new Date().toISOString().slice(0, 10);

export function defaultLibraryData(): LibraryData {
  return {
    onboarded: false,
    visibleSubjects: subjects.filter((s) => s.main).map((s) => s.id),
    pinnedSubjects: [],
    likedHidden: false,
    likedPosition: 'top',
    customCovers: {},
    liked: {},
    savedPlaylists: {},
    userPlaylists: [],
    recent: [],
    progress: {},
    listenedSeconds: {},
    questions: {},
    paperLinks: {},
    libraryFilter: 'all',
    librarySort: 'recent',
    libraryView: 'list',
    sidebarCollapsed: false,
    rightPanel: 'nowplaying',
    tourDismissed: false,
  };
}

let activeNamespace = 'guest';
let saveTimer: number | undefined;
let cloudSyncHook: ((ns: string, data: LibraryData) => void) | null = null;

function storageKeyFor(ns: string) {
  return ns === 'guest' ? 'ibfy-library' : `ibfy-lib:${ns}`;
}

export function extractLibraryData(s: LibraryData): LibraryData {
  return {
    onboarded: !!s.onboarded,
    visibleSubjects: Array.isArray(s.visibleSubjects) ? s.visibleSubjects : defaultLibraryData().visibleSubjects,
    pinnedSubjects: Array.isArray(s.pinnedSubjects) ? s.pinnedSubjects : [],
    likedHidden: !!s.likedHidden,
    likedPosition: s.likedPosition === 'bottom' ? 'bottom' : 'top',
    customCovers: s.customCovers ?? {},
    liked: s.liked ?? {},
    savedPlaylists: s.savedPlaylists ?? {},
    userPlaylists: Array.isArray(s.userPlaylists) ? s.userPlaylists : [],
    recent: Array.isArray(s.recent) ? s.recent : [],
    progress: s.progress ?? {},
    listenedSeconds: s.listenedSeconds ?? {},
    questions: s.questions ?? {},
    paperLinks: s.paperLinks ?? {},
    voiceA: s.voiceA,
    voiceB: s.voiceB,
    libraryFilter: s.libraryFilter ?? 'all',
    librarySort: s.librarySort ?? 'recent',
    libraryView: s.libraryView ?? 'list',
    sidebarCollapsed: !!s.sidebarCollapsed,
    rightPanel: s.rightPanel ?? 'nowplaying',
    tourDismissed: !!s.tourDismissed,
  };
}

function readNamespace(ns: string): LibraryData {
  const base = defaultLibraryData();
  try {
    const raw = localStorage.getItem(storageKeyFor(ns));
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    const data = parsed?.state ?? parsed;
    return extractLibraryData({ ...base, ...data });
  } catch {
    return base;
  }
}

export function flushLibraryStorage() {
  if (saveTimer) {
    window.clearTimeout(saveTimer);
    saveTimer = undefined;
  }
  try {
    const data = extractLibraryData(useLibrary.getState());
    localStorage.setItem(storageKeyFor(activeNamespace), JSON.stringify({ state: data, version: 1 }));
    cloudSyncHook?.(activeNamespace, data);
  } catch {
    /* ignore quota errors */
  }
}

function scheduleSave() {
  if (saveTimer) return;
  saveTimer = window.setTimeout(flushLibraryStorage, 400);
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flushLibraryStorage);
  window.addEventListener('beforeunload', flushLibraryStorage);
}

export function registerLibrarySyncHook(fn: (ns: string, data: LibraryData) => void) {
  cloudSyncHook = fn;
}

export function getActiveLibraryNamespace() {
  return activeNamespace;
}

export function switchLibraryNamespace(ns: string, remoteSnapshot?: Partial<LibraryData> | null) {
  flushLibraryStorage();
  activeNamespace = ns;
  const local = readNamespace(ns);
  const merged = remoteSnapshot ? extractLibraryData({ ...local, ...remoteSnapshot }) : local;
  useLibrary.setState(merged);
  try {
    localStorage.setItem(storageKeyFor(ns), JSON.stringify({ state: merged, version: 1 }));
  } catch {
    /* ignore */
  }
}

export const useLibrary = create<LibraryState>()((set, get) => ({
  ...readNamespace('guest'),

  setOnboarded: (ids) => set({ onboarded: true, visibleSubjects: ids }),
  toggleSubject: (id, show) =>
    set((s) => {
      const on = show ?? !s.visibleSubjects.includes(id);
      const rest = s.visibleSubjects.filter((x) => x !== id);
      const pinnedSubjects = on ? s.pinnedSubjects : s.pinnedSubjects.filter((x) => x !== id);
      return { visibleSubjects: on ? [...rest, id] : rest, pinnedSubjects };
    }),
  togglePinSubject: (id) =>
    set((s) => {
      const pinned = s.pinnedSubjects.includes(id);
      const visibleSubjects = s.visibleSubjects.includes(id) ? s.visibleSubjects : [...s.visibleSubjects, id];
      return {
        visibleSubjects,
        pinnedSubjects: pinned ? s.pinnedSubjects.filter((x) => x !== id) : [...s.pinnedSubjects, id],
      };
    }),
  setCustomCover: (key, url) =>
    set((s) => {
      const customCovers = { ...s.customCovers };
      if (url) customCovers[key] = url;
      else delete customCovers[key];
      return { customCovers };
    }),
  toggleLike: (trackId) =>
    set((s) => {
      const liked = { ...s.liked };
      if (liked[trackId]) delete liked[trackId];
      else liked[trackId] = Date.now();
      return { liked };
    }),
  toggleSavePlaylist: (id) =>
    set((s) => {
      const savedPlaylists = { ...s.savedPlaylists };
      if (savedPlaylists[id]) delete savedPlaylists[id];
      else savedPlaylists[id] = Date.now();
      return { savedPlaylists };
    }),
  createPlaylist: (name, trackIds = [], isPublic = false) => {
    const n = get().userPlaylists.length + 1;
    const pl: UserPlaylist = {
      id: uid('my'),
      name: name ?? `My Playlist #${n}`,
      trackIds,
      createdAt: Date.now(),
      color: PLAYLIST_COLORS[n % PLAYLIST_COLORS.length],
      isPublic,
    };
    set((s) => ({ userPlaylists: [pl, ...s.userPlaylists] }));
    return pl.id;
  },
  renamePlaylist: (id, name, description, isPublic) =>
    set((s) => ({
      userPlaylists: s.userPlaylists.map((p) =>
        p.id === id ? { ...p, name, description, ...(isPublic !== undefined ? { isPublic } : {}) } : p,
      ),
    })),
  setPlaylistVisibility: (id, isPublic) =>
    set((s) => ({
      userPlaylists: s.userPlaylists.map((p) => (p.id === id ? { ...p, isPublic } : p)),
    })),
  setPlaylistCover: (id, coverUrl) =>
    set((s) => ({
      userPlaylists: s.userPlaylists.map((p) => (p.id === id ? { ...p, coverUrl } : p)),
    })),
  deletePlaylist: (id) => set((s) => ({ userPlaylists: s.userPlaylists.filter((p) => p.id !== id) })),
  addToPlaylist: (id, trackIds) =>
    set((s) => ({
      userPlaylists: s.userPlaylists.map((p) =>
        p.id === id ? { ...p, trackIds: [...p.trackIds, ...trackIds.filter((t) => !p.trackIds.includes(t))] } : p,
      ),
    })),
  removeFromPlaylist: (id, trackId) =>
    set((s) => ({
      userPlaylists: s.userPlaylists.map((p) => (p.id === id ? { ...p, trackIds: p.trackIds.filter((t) => t !== trackId) } : p)),
    })),
  pushRecent: (kind, id) =>
    set((s) => ({ recent: [{ kind, id, at: Date.now() }, ...s.recent.filter((r) => !(r.kind === kind && r.id === id))].slice(0, 40) })),
  saveProgress: (trackId, pos, dur) =>
    set((s) => {
      const prev = s.progress[trackId];
      const done = prev?.done || (dur > 0 && pos / dur > 0.95);
      return { progress: { ...s.progress, [trackId]: { pos, dur, at: Date.now(), done } } };
    }),
  markPlayed: (trackId, done) =>
    set((s) => ({
      progress: { ...s.progress, [trackId]: { ...(s.progress[trackId] ?? { pos: 0, dur: 0 }), at: Date.now(), done, pos: done ? 0 : s.progress[trackId]?.pos ?? 0 } },
    })),
  addListen: (sec) =>
    set((s) => ({ listenedSeconds: { ...s.listenedSeconds, [today()]: (s.listenedSeconds[today()] ?? 0) + sec } })),
  setQuestion: (id, st) =>
    set((s) => {
      const questions = { ...s.questions };
      if (st) questions[id] = { s: st, at: Date.now() };
      else delete questions[id];
      return { questions };
    }),
  setPaperLink: (key, field, value) =>
    set((s) => ({ paperLinks: { ...s.paperLinks, [key]: { ...s.paperLinks[key], [field]: value.trim() || undefined } } })),
  set: (p) => set(p),
}));

useLibrary.subscribe(() => {
  scheduleSave();
});
