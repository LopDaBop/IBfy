import { create } from 'zustand';
import { get as idbGet, set as idbSet, del as idbDel } from 'idb-keyval';
import type { Question, Track } from '../types';
import { trackMap } from '../data/catalog';
import { uid } from '../lib/util';

/** Content the user imports in the browser (kept in IndexedDB, never uploaded anywhere). */
export interface ImportedTrack {
  id: string;
  title: string;
  description?: string;
  playlistId: string; // a user playlist id
  transcript: string;
  hasAudio: boolean;
  createdAt: number;
}
export interface TranscriptOverride {
  trackId: string;
  transcript?: string;
  hasAudio: boolean;
  createdAt: number;
}
export interface ImportedBank {
  id: string;
  name: string;
  subjectId: string;
  questions: Question[];
  createdAt: number;
}

interface ImportsState {
  loaded: boolean;
  tracks: Record<string, ImportedTrack>;
  overrides: Record<string, TranscriptOverride>;
  banks: Record<string, ImportedBank>;
  load: () => Promise<void>;
  addTrack: (t: Omit<ImportedTrack, 'id' | 'createdAt' | 'hasAudio'>, audio?: Blob) => Promise<string>;
  setOverride: (trackId: string, transcript: string | undefined, audio?: Blob) => Promise<void>;
  removeOverride: (trackId: string) => Promise<void>;
  removeTrack: (id: string) => Promise<void>;
  addBank: (name: string, subjectId: string, questions: Question[]) => Promise<void>;
  removeBank: (id: string) => Promise<void>;
}

let importsNamespace = 'guest';
const metaKey = () => (importsNamespace === 'guest' ? 'ibfy-imports' : `ibfy-imports:${importsNamespace}`);
const audioKey = (id: string) => (importsNamespace === 'guest' ? `ibfy-audio:${id}` : `ibfy-audio:${importsNamespace}:${id}`);

export async function switchImportsNamespace(ns: string) {
  importsNamespace = ns;
  urlCache.clear();
  await useImports.getState().load();
}

export const useImports = create<ImportsState>()((set, get) => {
  const save = () => {
    const { tracks, overrides, banks } = get();
    return idbSet(metaKey(), { tracks, overrides, banks });
  };
  return {
    loaded: false,
    tracks: {},
    overrides: {},
    banks: {},
    load: async () => {
      try {
        const data = (await idbGet(metaKey())) as Partial<ImportsState> | undefined;
        set({ tracks: data?.tracks ?? {}, overrides: data?.overrides ?? {}, banks: data?.banks ?? {}, loaded: true });
      } catch {
        set({ tracks: {}, overrides: {}, banks: {}, loaded: true });
      }
    },
    addTrack: async (t, audio) => {
      const id = uid('imp');
      if (audio) await idbSet(audioKey(id), audio);
      set((s) => ({ tracks: { ...s.tracks, [id]: { ...t, id, hasAudio: !!audio, createdAt: Date.now() } } }));
      await save();
      return id;
    },
    setOverride: async (trackId, transcript, audio) => {
      const prev = get().overrides[trackId];
      if (audio) await idbSet(audioKey(trackId), audio);
      set((s) => ({
        overrides: {
          ...s.overrides,
          [trackId]: { trackId, transcript: transcript ?? prev?.transcript, hasAudio: !!audio || !!prev?.hasAudio, createdAt: Date.now() },
        },
      }));
      await save();
    },
    removeOverride: async (trackId) => {
      await idbDel(audioKey(trackId));
      set((s) => {
        const overrides = { ...s.overrides };
        delete overrides[trackId];
        return { overrides };
      });
      await save();
    },
    removeTrack: async (id) => {
      await idbDel(audioKey(id));
      set((s) => {
        const tracks = { ...s.tracks };
        delete tracks[id];
        return { tracks };
      });
      await save();
    },
    addBank: async (name, subjectId, questions) => {
      const id = uid('bank');
      set((s) => ({ banks: { ...s.banks, [id]: { id, name, subjectId, questions, createdAt: Date.now() } } }));
      await save();
    },
    removeBank: async (id) => {
      set((s) => {
        const banks = { ...s.banks };
        delete banks[id];
        return { banks };
      });
      await save();
    },
  };
});

const urlCache = new Map<string, string>();
export async function importedAudioUrl(id: string): Promise<string | null> {
  if (urlCache.has(id)) return urlCache.get(id)!;
  const blob = (await idbGet(audioKey(id))) as Blob | undefined;
  if (!blob) return null;
  const url = URL.createObjectURL(blob);
  urlCache.set(id, url);
  return url;
}

/** Look up any track: built-in or imported. */
export function getTrack(id: string): Track | undefined {
  const t = trackMap.get(id);
  const imp = useImports.getState();
  if (t) {
    const o = imp.overrides[id];
    return o ? { ...t, available: true, words: o.transcript ? o.transcript.split(/\s+/).length : t.words } : t;
  }
  const it = imp.tracks[id];
  if (!it) return undefined;
  return {
    id: it.id,
    title: it.title,
    description: it.description,
    playlistId: it.playlistId,
    topicId: '',
    subjectId: 'imported',
    number: 0,
    words: it.transcript.split(/\s+/).filter(Boolean).length,
    available: true,
    imported: true,
  };
}
