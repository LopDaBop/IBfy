import { create } from 'zustand';
import { get as idbGet, set as idbSet, del as idbDel } from 'idb-keyval';
import { subjectMap } from '../data/catalog';
import { parsePaperPath, type ParsedPaper } from '../lib/paperParse';
import { uid } from '../lib/util';

/** A past-paper PDF the user added. The file itself lives in IndexedDB on this device only. */
export interface PaperFile extends Omit<ParsedPaper, 'skip'> {
  id: string;
  subjectId: string;
  name: string;
  path: string;
  size: number;
  addedAt: number;
}

export interface IncomingFile {
  file: Blob;
  path: string;
}

export interface ImportReport {
  added: number;
  replaced: number;
  bySubject: Record<string, number>;
  unsorted: number;
  skipped: { path: string; reason: string }[];
}

interface PaperFilesState {
  loaded: boolean;
  files: Record<string, PaperFile>;
  load: () => Promise<void>;
  addFiles: (incoming: IncomingFile[], fallbackSubject: string, onProgress?: (done: number, total: number) => void) => Promise<ImportReport>;
  remove: (id: string) => Promise<void>;
  removeSubject: (subjectId: string) => Promise<void>;
}

const META = 'ibfy-paper-files';
const blobKey = (id: string) => `ibfy-pdf:${id}`;
const urlCache = new Map<string, string>();

export const usePaperFiles = create<PaperFilesState>()((set, get) => {
  const save = () => idbSet(META, get().files);
  const drop = async (id: string) => {
    await idbDel(blobKey(id));
    const u = urlCache.get(id);
    if (u) URL.revokeObjectURL(u);
    urlCache.delete(id);
  };
  return {
    loaded: false,
    files: {},
    load: async () => {
      try {
        set({ files: ((await idbGet(META)) as Record<string, PaperFile>) ?? {}, loaded: true });
      } catch {
        set({ loaded: true });
      }
    },
    addFiles: async (incoming, fallbackSubject, onProgress) => {
      if (!get().loaded) await get().load();
      navigator.storage?.persist?.().catch(() => {});
      const known = new Set(subjectMap.keys());
      const report: ImportReport = { added: 0, replaced: 0, bySubject: {}, unsorted: 0, skipped: [] };
      const files = { ...get().files };
      let done = 0;
      for (const { file, path } of incoming) {
        done++;
        const name = path.split(/[\\/]/).pop() ?? path;
        if (!/\.pdf$/i.test(name)) {
          report.skipped.push({ path, reason: 'Not a PDF' });
          continue;
        }
        const parsed = parsePaperPath(path, fallbackSubject, known);
        if (parsed.skip || !parsed.subjectId) {
          report.skipped.push({ path, reason: parsed.skip ?? 'Unknown subject' });
          continue;
        }
        // the same paper added again replaces the old copy
        const prev = parsed.key
          ? Object.values(files).find((f) => f.subjectId === parsed.subjectId && f.key === parsed.key && f.kind === parsed.kind)
          : Object.values(files).find((f) => f.subjectId === parsed.subjectId && f.path === path);
        if (prev) {
          await drop(prev.id);
          delete files[prev.id];
          report.replaced++;
        }
        const id = uid('pdf');
        try {
          await idbSet(blobKey(id), file);
        } catch (e) {
          report.skipped.push({ path, reason: `Couldn’t save (${(e as Error).name === 'QuotaExceededError' ? 'browser storage is full' : 'storage error'})` });
          continue;
        }
        const { skip: _skip, ...meta } = parsed;
        files[id] = { ...meta, subjectId: parsed.subjectId, id, name, path, size: file.size, addedAt: Date.now() };
        if (!prev) report.added++;
        if (!parsed.key) report.unsorted++;
        report.bySubject[parsed.subjectId] = (report.bySubject[parsed.subjectId] ?? 0) + 1;
        if (done % 10 === 0) {
          set({ files: { ...files } });
          await save();
        }
        onProgress?.(done, incoming.length);
      }
      set({ files });
      await save();
      onProgress?.(incoming.length, incoming.length);
      return report;
    },
    remove: async (id) => {
      await drop(id);
      const files = { ...get().files };
      delete files[id];
      set({ files });
      await save();
    },
    removeSubject: async (subjectId) => {
      const files = { ...get().files };
      for (const f of Object.values(files)) {
        if (f.subjectId !== subjectId) continue;
        await drop(f.id);
        delete files[f.id];
      }
      set({ files });
      await save();
    },
  };
});

export async function paperFileUrl(id: string): Promise<string | null> {
  if (urlCache.has(id)) return urlCache.get(id)!;
  const blob = (await idbGet(blobKey(id))) as Blob | undefined;
  if (!blob) return null;
  // stored Files keep their type, but be explicit so the browser's PDF viewer always opens it
  const url = URL.createObjectURL(blob.type === 'application/pdf' ? blob : new Blob([blob], { type: 'application/pdf' }));
  urlCache.set(id, url);
  return url;
}

/** Collect files from a drop, walking into folders and unpacking .zip archives. */
export async function filesFromDataTransfer(dt: DataTransfer): Promise<IncomingFile[]> {
  const entries = [...dt.items].map((i) => i.webkitGetAsEntry?.()).filter(Boolean) as FileSystemEntry[];
  if (!entries.length) return filesFromList([...dt.files]);
  const out: File[] = [];
  const paths = new Map<File, string>();
  const walk = async (entry: FileSystemEntry): Promise<void> => {
    if (entry.isFile) {
      const f = await new Promise<File>((res, rej) => (entry as FileSystemFileEntry).file(res, rej));
      out.push(f);
      paths.set(f, entry.fullPath.replace(/^\//, ''));
    } else if (entry.isDirectory) {
      const reader = (entry as FileSystemDirectoryEntry).createReader();
      // readEntries returns results in batches until it returns an empty array
      for (;;) {
        const batch = await new Promise<FileSystemEntry[]>((res, rej) => reader.readEntries(res, rej));
        if (!batch.length) break;
        for (const e of batch) await walk(e);
      }
    }
  };
  for (const e of entries) await walk(e);
  return filesFromList(out, paths);
}

/** Files from an <input type=file>, with zip archives unpacked. */
export async function filesFromList(list: File[], paths?: Map<File, string>): Promise<IncomingFile[]> {
  const out: IncomingFile[] = [];
  for (const f of list) {
    const path = paths?.get(f) || (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name;
    if (/\.zip$/i.test(f.name)) out.push(...(await unzipPdfs(f, path.replace(/\.zip$/i, ''))));
    else out.push({ file: f, path });
  }
  return out;
}

async function unzipPdfs(zip: File, prefix: string): Promise<IncomingFile[]> {
  const { unzip } = await import('fflate');
  const data = new Uint8Array(await zip.arrayBuffer());
  const entries = await new Promise<Record<string, Uint8Array>>((res, rej) =>
    unzip(data, { filter: (f) => /\.(pdf|zip)$/i.test(f.name) && !/__MACOSX/.test(f.name) }, (err, r) => (err ? rej(err) : res(r))),
  );
  const out: IncomingFile[] = [];
  for (const [name, bytes] of Object.entries(entries)) {
    const path = `${prefix}/${name}`;
    const blob = new File([bytes as BlobPart], name.split('/').pop()!, { type: /\.pdf$/i.test(name) ? 'application/pdf' : 'application/zip' });
    if (/\.zip$/i.test(name)) out.push(...(await unzipPdfs(blob, path.replace(/\.zip$/i, ''))));
    else out.push({ file: blob, path });
  }
  return out;
}
