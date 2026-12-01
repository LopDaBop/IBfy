import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { UserPlaylist } from '../types';
import { subjects } from '../data/catalog';
import { uid } from '../lib/util';
import { throttledStorage } from '../lib/storage';

export type QStatus = 'got' | 'missed';
export interface RecentItem {
  kind: 'playlist' | 'topic' | 'subject' | 'liked' | 'user' | 'mix' | 'more';
  id: string;
  at: number;
}

interface LibraryState {
  onboarded: boolean;
  visibleSubjects: string[];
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

  setOnboarded: (ids: string[]) => void;
  toggleSubject: (id: string, show?: boolean) => void;
  toggleLike: (trackId: string) => void;
  toggleSavePlaylist: (id: string) => void;
  createPlaylist: (name?: string, trackIds?: string[]) => string;
  renamePlaylist: (id: string, name: string, description?: string) => void;
  deletePlaylist: (id: string) => void;
  addToPlaylist: (id: string, trackIds: string[]) => void;
  removeFromPlaylist: (id: string, trackId: string) => void;
  pushRecent: (kind: RecentItem['kind'], id: string) => void;
  saveProgress: (trackId: string, pos: number, dur: number) => void;
  markPlayed: (trackId: string, done: boolean) => void;
  addListen: (sec: number) => void;
  setQuestion: (id: string, s: QStatus | null) => void;
  setPaperLink: (key: string, field: 'url' | 'ms', value: string) => void;
  set: (p: Partial<LibraryState>) => void;
}

const PLAYLIST_COLORS = ['#ff8a1f', '#e8590c', '#7048e8', '#1c7ed6', '#2f9e44', '#c2255c', '#0c8599', '#f08c00'];
const today = () => new Date().toISOString().slice(0, 10);

export const useLibrary = create<LibraryState>()(
  persist(
    (set, get) => ({
      onboarded: false,
      visibleSubjects: subjects.filter((s) => s.main).map((s) => s.id),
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

      setOnboarded: (ids) => set({ onboarded: true, visibleSubjects: ids }),
      toggleSubject: (id, show) =>
        set((s) => {
          const on = show ?? !s.visibleSubjects.includes(id);
          const rest = s.visibleSubjects.filter((x) => x !== id);
          return { visibleSubjects: on ? [...rest, id] : rest };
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
      createPlaylist: (name, trackIds = []) => {
        const n = get().userPlaylists.length + 1;
        const pl: UserPlaylist = {
          id: uid('my'),
          name: name ?? `My Playlist #${n}`,
          trackIds,
          createdAt: Date.now(),
          color: PLAYLIST_COLORS[n % PLAYLIST_COLORS.length],
        };
        set((s) => ({ userPlaylists: [pl, ...s.userPlaylists] }));
        return pl.id;
      },
      renamePlaylist: (id, name, description) =>
        set((s) => ({ userPlaylists: s.userPlaylists.map((p) => (p.id === id ? { ...p, name, description } : p)) })),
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
    }),
    { name: 'ibfy-library', version: 1, storage: throttledStorage },
  ),
);
