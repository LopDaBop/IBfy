import stats from 'virtual:transcript-stats';
import type { Playlist, Question, Subject, Topic, Track, PastPaper } from '../types';
import { shade } from '../lib/util';

type Raw = Record<string, any>;

const catalogFile = (import.meta.glob('../content/catalog.yaml', { eager: true, import: 'default' }) as Record<string, Raw>)[
  '../content/catalog.yaml'
];
const subjectFiles = import.meta.glob('../content/*/subject.yaml', { eager: true, import: 'default' }) as Record<string, Raw>;
const playlistFiles = import.meta.glob('../content/*/playlists/*.yaml', { eager: true, import: 'default' }) as Record<string, Raw>;
const transcriptFiles = import.meta.glob('../content/*/transcripts/*.txt', { query: '?raw', import: 'default' }) as Record<
  string,
  () => Promise<string>
>;
const audioFiles = import.meta.glob('../content/*/audio/*.{mp3,m4a,ogg,wav,aac,webm}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;
const moreFiles = import.meta.glob('../content/*/more/*.yaml', { import: 'default' }) as Record<string, () => Promise<Raw>>;
const paperFiles = import.meta.glob('../content/*/past-papers.yaml', { import: 'default' }) as Record<string, () => Promise<Raw>>;

const segs = (p: string) => p.split('/');
const subjectOf = (p: string) => segs(p)[2];
const baseName = (p: string) => segs(p).at(-1)!.replace(/\.[^.]+$/, '');

const transcriptLoaders = new Map<string, () => Promise<string>>();
for (const [p, fn] of Object.entries(transcriptFiles)) transcriptLoaders.set(baseName(p), fn);
const audioUrls = new Map<string, string>();
for (const [p, url] of Object.entries(audioFiles)) audioUrls.set(baseName(p), url);

export const groupNames: string[] = (catalogFile?.groups ?? []).filter((g: Raw) => !g.hidden).map((g: Raw) => g.name);
export const subjects: Subject[] = [];
export const subjectMap = new Map<string, Subject>();
export const topicMap = new Map<string, Topic>();
export const playlistMap = new Map<string, Playlist>();
export const trackMap = new Map<string, Track>();
export const allTracks: Track[] = [];
export const allPlaylists: Playlist[] = [];

for (const g of catalogFile?.groups ?? []) {
  for (const s of g.subjects ?? []) {
    const file = subjectFiles[`../content/${s.id}/subject.yaml`];
    const subj: Subject = {
      id: s.id,
      name: file?.name ?? s.name,
      short: file?.short ?? s.short ?? s.name,
      color: file?.color ?? s.color ?? '#888888',
      symbol: file?.symbol ?? s.symbol ?? '•',
      group: g.id,
      groupName: g.name,
      description: file?.description,
      main: !!s.main || !!file,
      topics: [],
    };
    for (const t of file?.topics ?? []) {
      const topic: Topic = {
        id: t.id,
        code: t.code ?? '',
        name: t.name,
        description: t.description,
        color: t.color ?? subj.color,
        subjectId: subj.id,
        playlists: [],
      };
      subj.topics.push(topic);
      topicMap.set(topic.id, topic);
    }
    // hidden groups (the IBfy guide) are reachable by link but not listed as subjects
    if (!g.hidden) subjects.push(subj);
    subjectMap.set(subj.id, subj);
  }
}
// Main subjects first, keep catalog order otherwise.
subjects.sort((a, b) => Number(b.main) - Number(a.main));

for (const [p, raw] of Object.entries(playlistFiles)) {
  const sid = subjectOf(p);
  const topic = topicMap.get(raw?.topic);
  if (!raw?.id || !topic || topic.subjectId !== sid) {
    console.warn('[IBfy] skipping playlist with unknown topic', p);
    continue;
  }
  const pl: Playlist = {
    id: raw.id,
    title: String(raw.title ?? raw.id),
    description: raw.description,
    topic: topic.id,
    order: Number(raw.order ?? 999),
    syllabus: raw.syllabus != null ? String(raw.syllabus) : undefined,
    level: raw.level,
    subjectId: sid,
    color: topic.color,
    tracks: [],
    questions: [],
  };
  (raw.tracks ?? []).forEach((t: Raw, i: number) => {
    if (!t?.id) return;
    const st = (stats as Record<string, { words: number }>)[t.id];
    const audio = t.audio ?? audioUrls.get(t.id);
    const track: Track = {
      id: t.id,
      title: String(t.title ?? t.id),
      description: t.description,
      style: t.style,
      audio,
      playlistId: pl.id,
      topicId: topic.id,
      subjectId: sid,
      number: i + 1,
      words: st?.words ?? 0,
      available: !!st || !!audio,
    };
    pl.tracks.push(track);
    trackMap.set(track.id, track);
    allTracks.push(track);
  });
  pl.questions = (raw.questions ?? [])
    .filter((q: Raw) => q?.id)
    .map((q: Raw) => ({ ...q, subjectId: sid, playlistId: pl.id, topic: q.topic ?? topic.id, syllabus: q.syllabus ?? pl.syllabus }));
  topic.playlists.push(pl);
  playlistMap.set(pl.id, pl);
  allPlaylists.push(pl);
}
for (const t of topicMap.values()) {
  t.playlists.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
  t.playlists.forEach((p, i) => (p.color = shade(t.color, i)));
}

export const DIFF_ORDER: Record<string, number> = { easy: 0, medium: 1, hard: 2 };

export function subjectTracks(sid: string) {
  const s = subjectMap.get(sid);
  return s ? s.topics.flatMap((t) => t.playlists.flatMap((p) => p.tracks)) : [];
}
export function topicTracks(tid: string) {
  return topicMap.get(tid)?.playlists.flatMap((p) => p.tracks) ?? [];
}
export function subjectPlaylists(sid: string) {
  return subjectMap.get(sid)?.topics.flatMap((t) => t.playlists) ?? [];
}
export function subjectQuestions(sid: string): Question[] {
  return subjectPlaylists(sid).flatMap((p) => p.questions);
}
export function topicQuestions(tid: string): Question[] {
  return topicMap.get(tid)?.playlists.flatMap((p) => p.questions) ?? [];
}

export function hasBuiltinTranscript(trackId: string) {
  return transcriptLoaders.has(trackId);
}
export function loadBuiltinTranscript(trackId: string): Promise<string | null> {
  const fn = transcriptLoaders.get(trackId);
  return fn ? fn() : Promise.resolve(null);
}

const moreCache = new Map<string, Promise<Question[]>>();
export function loadMoreQuestions(sid: string): Promise<Question[]> {
  if (!moreCache.has(sid)) {
    const loaders = Object.entries(moreFiles).filter(([p]) => subjectOf(p) === sid);
    moreCache.set(
      sid,
      Promise.all(
        loaders.map(([p, fn]) =>
          fn().then((m) =>
            (m?.questions ?? [])
              .filter((q: Raw) => q?.id)
              .map((q: Raw) => ({ ...q, subjectId: sid, source: baseName(p) }) as Question),
          ),
        ),
      ).then((arr) => arr.flat()),
    );
  }
  return moreCache.get(sid)!;
}

export function moreBankFileCount(sid: string) {
  return Object.keys(moreFiles).filter((p) => subjectOf(p) === sid).length;
}

/** Past paper list: from past-papers.yaml if present, otherwise a generated list of sessions to fill in. */
export async function loadPastPapers(sid: string): Promise<PastPaper[]> {
  const fn = paperFiles[`../content/${sid}/past-papers.yaml`];
  let list: PastPaper[] = [];
  if (fn) {
    const raw = await fn();
    list = (raw?.papers ?? []).map((p: Raw) => ({
      ...p,
      year: Number(p.year),
      key: paperKey(p.year, p.session, p.timezone, p.paper),
    }));
  }
  if (!list.length) list = generatePapers(sid);
  return list.sort((a, b) => b.year - a.year || (a.session === b.session ? 0 : a.session === 'November' ? -1 : 1));
}

export function paperKey(year: number | string, session: string, tz: string | undefined, paper: string) {
  return [year, session, tz || '-', paper].join('|').toLowerCase().replace(/\s+/g, '');
}

function generatePapers(sid: string): PastPaper[] {
  const out: PastPaper[] = [];
  const isMath = sid.startsWith('math');
  const isSci = ['physics-hl', 'chemistry-hl', 'biology'].includes(sid);
  const first = isMath ? 2021 : 2016;
  const papersFor = (year: number) => (isSci && year >= 2025 ? ['Paper 1', 'Paper 2'] : ['Paper 1', 'Paper 2', 'Paper 3']);
  const now = new Date();
  for (let y = now.getFullYear(); y >= first; y--) {
    for (const session of ['November', 'May']) {
      if (y === 2020 && session === 'May') continue; // May 2020 exams were cancelled
      // only sessions that have already been sat
      if (y === now.getFullYear() && now.getMonth() < (session === 'May' ? 4 : 10)) continue;
      const tzs = session === 'May' ? ['TZ1', 'TZ2'] : [undefined];
      for (const tz of tzs)
        for (const paper of papersFor(y)) out.push({ key: paperKey(y, session, tz, paper), year: y, session, timezone: tz, paper });
    }
  }
  if (isSci) out.push({ key: paperKey(2025, 'Specimen', undefined, 'Specimen papers'), year: 2025, session: 'Specimen', paper: 'Specimen papers' });
  return out;
}

export function searchAll(q: string) {
  const needle = q.trim().toLowerCase();
  if (!needle) return { tracks: [], playlists: [], topics: [], subjects: [], questions: [] as Question[] };
  const words = needle.split(/\s+/);
  const score = (text: string) => {
    const t = text.toLowerCase();
    if (t.startsWith(needle)) return 3;
    if (t.includes(needle)) return 2;
    return words.every((w) => t.includes(w)) ? 1 : 0;
  };
  const rank = <T,>(items: T[], f: (x: T) => [string, string?]) =>
    items
      .map((x) => {
        const [main, extra] = f(x);
        return { x, s: score(main) * 3 + (extra ? score(extra) : 0) };
      })
      .filter((r) => r.s > 0)
      .sort((a, b) => b.s - a.s)
      .map((r) => r.x);
  return {
    subjects: rank(subjects, (s) => [s.name + ' ' + s.short]),
    topics: rank([...topicMap.values()], (t) => [t.name, t.code + ' ' + (t.description ?? '')]),
    playlists: rank(allPlaylists, (p) => [p.title, (p.description ?? '') + ' ' + (p.syllabus ?? '')]),
    tracks: rank(allTracks, (t) => [t.title, t.description ?? '']),
    questions: rank(
      allPlaylists.flatMap((p) => p.questions),
      (qq) => [qq.question.replace(/\$[^$]*\$/g, ' '), ''],
    ).slice(0, 30),
  };
}
