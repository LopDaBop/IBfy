import { useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ChevronDown, ChevronRight, ExternalLink, Link2, ClipboardPaste, FileText, FilePlus2, FolderPlus, Trash2, Upload, X } from 'lucide-react';
import type { PastPaper, Question, Subject, Topic } from '../types';
import { subjectMap, subjectQuestions, topicQuestions, loadMoreQuestions, loadPastPapers, paperKey } from '../data/catalog';
import { useImports } from '../store/imports';
import { usePaperFiles, paperFileUrl, filesFromDataTransfer, filesFromList, type PaperFile, type ImportReport, type IncomingFile } from '../store/paperFiles';
import { useLibrary } from '../store/library';
import { useUI, toast } from '../store/ui';
import { Page } from '../components/Page';
import { Cover } from '../components/Cover';
import { QuestionBank } from '../components/QuestionBank';
import { darken, plural } from '../lib/util';
import { NotFound } from './NotFound';

export function SubjectQuestionBank({ subject, initialTopic = null }: { subject: Subject; initialTopic?: string | null }) {
  const banks = useImports((x) => x.banks);
  const [more, setMore] = useState<Question[] | null>(null);
  const [scope, setScope] = useState<'all' | 'more' | 'playlists' | 'imported'>('all');
  useEffect(() => {
    setMore(null);
    loadMoreQuestions(subject.id).then(setMore);
  }, [subject.id]);
  const imported = useMemo(
    () =>
      Object.values(banks)
        .filter((b) => b.subjectId === subject.id)
        .flatMap((b) => b.questions.map((q) => ({ ...q, subjectId: subject.id, source: b.name }))),
    [banks, subject.id],
  );
  const fromPlaylists = subjectQuestions(subject.id);
  const all = scope === 'more' ? more ?? [] : scope === 'playlists' ? fromPlaylists : scope === 'imported' ? imported : [...(more ?? []), ...imported, ...fromPlaylists];
  const topics = subject.topics.map((t, i) => ({ id: t.id, label: `${i + 1}. ${t.code}: ${t.name}` }));

  return (
    <>
      <div className="tabs">
        {(
          [
            ['all', `All questions · ${(more?.length ?? 0) + fromPlaylists.length + imported.length}`],
            ['more', `Extended & cross-topic · ${more?.length ?? '…'}`],
            ['playlists', `From subtopics · ${fromPlaylists.length}`],
            ...(imported.length ? [['imported', `Imported · ${imported.length}`]] : []),
          ] as [typeof scope, string][]
        ).map(([k, l]) => (
          <button key={k} className={`chip ${scope === k ? 'on accent' : ''}`} onClick={() => setScope(k)}>
            {l}
          </button>
        ))}
        <Link className="chip" to={`/import?tab=questions&subject=${subject.id}`}>
          + Import questions
        </Link>
      </div>
      {more === null ? (
        <p className="pad muted">Loading questions…</p>
      ) : (
        <TopicScopedBank key={scope + (initialTopic ?? '')} questions={all} topics={topics} initialTopic={initialTopic} />
      )}
    </>
  );
}

export function TopicQuestionBank({ topic }: { topic: Topic }) {
  const banks = useImports((x) => x.banks);
  const [more, setMore] = useState<Question[] | null>(null);
  const [scope, setScope] = useState<'all' | 'more' | 'subtopics' | 'imported'>('all');
  useEffect(() => {
    setMore(null);
    loadMoreQuestions(topic.subjectId).then((qs) => setMore(qs.filter((q) => q.topic === topic.id)));
  }, [topic.id, topic.subjectId]);
  const imported = useMemo(
    () =>
      Object.values(banks)
        .filter((b) => b.subjectId === topic.subjectId)
        .flatMap((b) => b.questions.filter((q) => q.topic === topic.id).map((q) => ({ ...q, subjectId: topic.subjectId, source: b.name }))),
    [banks, topic.id, topic.subjectId],
  );
  const fromSubtopics = topicQuestions(topic.id);
  const all = scope === 'more' ? more ?? [] : scope === 'subtopics' ? fromSubtopics : scope === 'imported' ? imported : [...(more ?? []), ...imported, ...fromSubtopics];
  const subtopics = topic.playlists.map((p, i) => ({ id: p.id, label: `${i + 1}. ${p.title}` }));

  return (
    <>
      <div className="tabs">
        {(
          [
            ['all', `All topic questions · ${(more?.length ?? 0) + fromSubtopics.length + imported.length}`],
            ['more', `Extended topic bank · ${more?.length ?? '…'}`],
            ['subtopics', `From subtopics · ${fromSubtopics.length}`],
            ...(imported.length ? [['imported', `Imported · ${imported.length}`]] : []),
          ] as [typeof scope, string][]
        ).map(([k, l]) => (
          <button key={k} className={`chip ${scope === k ? 'on accent' : ''}`} onClick={() => setScope(k)}>
            {l}
          </button>
        ))}
      </div>
      {more === null ? (
        <p className="pad muted">Loading questions…</p>
      ) : (
        <QuestionBank key={scope} questions={all} showSource subtopics={subtopics} emptyText="No questions for this topic yet." />
      )}
    </>
  );
}

export function MorePage() {
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const s = subjectMap.get(id);
  const [moreCount, setMoreCount] = useState(0);
  useEffect(() => {
    if (s) loadMoreQuestions(s.id).then((q) => setMoreCount(q.length));
  }, [s]);
  if (!s) return <NotFound />;
  const fromPlaylists = subjectQuestions(s.id);
  const initialTopic = params.get('topic');
  return (
    <Page color={darken(s.color, 0.2)} title={`${s.short} question bank`}>
      <div className="hero">
        <Cover size={172} color={s.color} title="Question Bank" code={s.short} glyph="?" background={`linear-gradient(135deg, ${darken(s.color, 0.1)}, #111)`} />
        <div>
          <div className="kind">Subject Question Bank</div>
          <h1 className="long">{s.short} question bank</h1>
          <div className="desc">
            Every question for {s.short} in one place: exam-style extended questions, plus every subtopic's bank and anything you import. Filter by topic,
            difficulty and paper, or start a practice session that puts your weak spots first.
          </div>
          <div className="meta">
            <b>{plural(moreCount + fromPlaylists.length, 'question')}</b>
            <span className="dot" />
            <Link to={`/subject/${s.id}`}>All topics</Link>
            <span className="dot" />
            <Link to={`/subject/${s.id}?tab=papers`}>Past papers</Link>
            <span className="dot" />
            <Link to={`/import?tab=questions&subject=${s.id}`}>Import more</Link>
          </div>
        </div>
      </div>
      <div className="actionbar" style={{ paddingBottom: 12 }}>
        <Link to={`/subject/${s.id}`} className="back-btn" title={`Back to ${s.short}`}>
          <ArrowLeft size={15} /> Back
        </Link>
      </div>
      <div>
        <SubjectQuestionBank subject={s} initialTopic={initialTopic} />
      </div>
    </Page>
  );
}

function TopicScopedBank({ questions, topics, initialTopic }: { questions: Question[]; topics: { id: string; label: string }[]; initialTopic: string | null }) {
  const list = initialTopic ? questions.filter((q) => q.topic === initialTopic) : questions;
  return (
    <>
      {initialTopic && (
        <p className="pad muted" style={{ marginTop: 0 }}>
          Showing {topics.find((t) => t.id === initialTopic)?.label}.{' '}
          <Link to="?" style={{ textDecoration: 'underline' }}>
            Show all topics
          </Link>
        </p>
      )}
      <QuestionBank questions={list} showSource topics={initialTopic ? undefined : topics} />
    </>
  );
}

function BulkPaste({ papers, onDone }: { papers: PastPaper[]; onDone: () => void }) {
  const setLink = useLibrary((s) => s.setPaperLink);
  const close = useUI((s) => s.closeModal);
  const [text, setText] = useState('');
  const apply = () => {
    let n = 0;
    for (const line of text.split('\n')) {
      const url = line.match(/https?:\/\/\S+/)?.[0];
      if (!url) continue;
      const year = line.match(/20\d\d/)?.[0];
      const session = /nov/i.test(line) ? 'November' : /may|jun/i.test(line) ? 'May' : /spec/i.test(line) ? 'Specimen' : null;
      const tz = line.match(/tz\s*([0-3])/i)?.[1];
      const pnum = line.match(/(?:paper|p)\s*([1-3])/i)?.[1];
      const isMs = /markscheme|mark scheme|\bms\b|_ms|-ms/i.test(line);
      const match = papers.find(
        (p) =>
          String(p.year) === year &&
          p.session === session &&
          (!tz || p.timezone === `TZ${tz}`) &&
          (!pnum || p.paper.includes(pnum)) &&
          (p.timezone ? !!tz || session !== 'May' : true),
      );
      const key = match?.key ?? (year && session && pnum ? paperKey(year, session, tz ? `TZ${tz}` : undefined, `Paper ${pnum}`) : null);
      if (key) {
        setLink(key, isMs ? 'ms' : 'url', url);
        n++;
      }
    }
    toast(`Added ${n} link${n === 1 ? '' : 's'}`);
    close();
    onDone();
  };
  return (
    <div>
      <h2>Paste links</h2>
      <p className="muted" style={{ marginTop: -8 }}>
        One link per line. Include the year, session, paper and time zone somewhere on the line, e.g. <code>2023 May P1 TZ2 https://…</code>. Lines mentioning
        "markscheme" or "MS" fill the markscheme slot. Links are saved only in this browser.
      </p>
      <textarea className="textarea" value={text} onChange={(e) => setText(e.target.value)} placeholder={'2024 May Paper 1 TZ1 https://…\n2024 May Paper 1 TZ1 markscheme https://…'} />
      <div className="row mt" style={{ justifyContent: 'flex-end' }}>
        <button className="pill-btn ghost" onClick={close}>
          Cancel
        </button>
        <button className="pill-btn white" onClick={apply}>
          Add links
        </button>
      </div>
    </div>
  );
}

const SESSION_RANK: Record<string, number> = { November: 0, May: 1, Specimen: 2 };
const byPaperOrder = (a: PastPaper, b: PastPaper) =>
  b.year - a.year ||
  (SESSION_RANK[a.session] ?? 3) - (SESSION_RANK[b.session] ?? 3) ||
  (a.timezone ?? '').localeCompare(b.timezone ?? '') ||
  a.paper.localeCompare(b.paper);

function fmtSize(bytes: number) {
  return bytes > 1e9 ? `${(bytes / 1e9).toFixed(1)} GB` : bytes > 1e6 ? `${(bytes / 1e6).toFixed(0)} MB` : `${Math.max(1, Math.round(bytes / 1e3))} KB`;
}

interface ViewerDoc {
  id: string;
  label: string;
}

/** Full-screen PDF viewer with Paper / Markscheme tabs. */
function PdfViewer({ title, docs, initial, onClose }: { title: string; docs: ViewerDoc[]; initial: string; onClose: () => void }) {
  const [current, setCurrent] = useState(initial);
  const [src, setSrc] = useState<string | null>(null);
  const remove = usePaperFiles((s) => s.remove);
  const doc = docs.find((d) => d.id === current) ?? docs[0];
  useEffect(() => {
    setSrc(null);
    paperFileUrl(doc.id).then(setSrc);
  }, [doc.id]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="pdf-viewer" role="dialog" aria-label={title}>
      <div className="pdf-bar">
        <b className="ellipsis">{title}</b>
        {docs.length > 1 &&
          docs.map((d) => (
            <button key={d.id} className={`chip ${d.id === doc.id ? 'on' : ''}`} onClick={() => setCurrent(d.id)}>
              {d.label}
            </button>
          ))}
        <span className="grow" />
        {src && (
          <a className="pill-btn ghost" href={src} target="_blank" rel="noreferrer">
            <ExternalLink size={14} /> New tab
          </a>
        )}
        <button
          className="pill-btn ghost"
          onClick={async () => {
            await remove(doc.id);
            toast(`Removed ${doc.label.toLowerCase()} from this device`);
            onClose();
          }}
        >
          <Trash2 size={14} /> Remove
        </button>
        <button className="icon-btn" onClick={onClose} aria-label="Close viewer">
          <X size={22} />
        </button>
      </div>
      {src ? <iframe title={`${title}: ${doc.label}`} src={src} /> : <p className="pad muted">Opening…</p>}
    </div>
  );
}

function ImportReportView({ report, here }: { report: ImportReport; here: string }) {
  const close = useUI((s) => s.closeModal);
  const elsewhere = Object.entries(report.bySubject).filter(([sid]) => sid !== here);
  const reasons = Object.entries(
    report.skipped.reduce<Record<string, number>>((acc, s) => ({ ...acc, [s.reason]: (acc[s.reason] ?? 0) + 1 }), {}),
  );
  return (
    <div>
      <h2>Added {plural(report.added + report.replaced, 'file')}</h2>
      <ul className="report-list">
        <li>
          <b>{report.bySubject[here] ?? 0}</b> filed into {subjectMap.get(here)?.short}
          {report.replaced > 0 && <span className="muted"> ({report.replaced} replaced an older copy)</span>}
        </li>
        {elsewhere.map(([sid, n]) => (
          <li key={sid}>
            <b>{n}</b> recognised as{' '}
            <Link to={`/subject/${sid}/papers`} onClick={close} style={{ textDecoration: 'underline' }}>
              {subjectMap.get(sid)?.short ?? sid}
            </Link>{' '}
            and filed there
          </li>
        ))}
        {report.unsorted > 0 && (
          <li>
            <b>{report.unsorted}</b> couldn’t be matched to a year and paper, so they’re under <b>Other files</b> at the bottom
          </li>
        )}
        {reasons.map(([r, n]) => (
          <li key={r} className="muted">
            {n} skipped: {r}
          </li>
        ))}
      </ul>
      {report.skipped.length > 0 && (
        <details className="muted small" style={{ marginTop: 8 }}>
          <summary>Show skipped files</summary>
          <div style={{ maxHeight: 180, overflow: 'auto', marginTop: 6 }}>
            {report.skipped.slice(0, 300).map((s) => (
              <div key={s.path}>{s.path}</div>
            ))}
          </div>
        </details>
      )}
      <div className="row mt">
        <button className="pill-btn white" onClick={close}>
          Done
        </button>
      </div>
    </div>
  );
}

export function SubjectPastPapers({ subject: s, showHero = false }: { subject: Subject; showHero?: boolean }) {
  const id = s.id;
  const links = useLibrary((x) => x.paperLinks);
  const setLink = useLibrary((x) => x.setPaperLink);
  const openModal = useUI((x) => x.openModal);
  const allFiles = usePaperFiles((x) => x.files);
  const addFiles = usePaperFiles((x) => x.addFiles);
  const removeFile = usePaperFiles((x) => x.remove);
  const removeSubject = usePaperFiles((x) => x.removeSubject);
  const [papers, setPapers] = useState<PastPaper[]>([]);
  const [open, setOpen] = useState<Record<number, boolean>>({});
  const [editing, setEditing] = useState<string | null>(null);
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [viewer, setViewer] = useState<{ title: string; docs: ViewerDoc[]; initial: string } | null>(null);
  const [, force] = useState(0);
  const fileInput = useRef<HTMLInputElement>(null);
  const folderInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    loadPastPapers(s.id).then(setPapers);
  }, [s.id]);

  const files = useMemo(() => Object.values(allFiles).filter((f) => f.subjectId === id), [allFiles, id]);
  const fileFor = useMemo(() => {
    const m = new Map<string, PaperFile>();
    for (const f of files) if (f.key) m.set(`${f.key}#${f.kind}`, f);
    return m;
  }, [files]);
  // papers from added files that aren't in the generated list (older years, specimen papers, no time zone…)
  const rows = useMemo(() => {
    const keys = new Set(papers.map((p) => p.key));
    const extra = new Map<string, PastPaper>();
    for (const f of files)
      if (f.key && !keys.has(f.key) && !extra.has(f.key))
        extra.set(f.key, { key: f.key, year: f.year!, session: f.session!, timezone: f.timezone, paper: f.paper! });
    return [...papers, ...extra.values()].sort(byPaperOrder);
  }, [papers, files]);
  const others = files.filter((f) => !f.key).sort((a, b) => a.path.localeCompare(b.path));

  const years = [...new Set(rows.map((p) => p.year))];
  const url = (p: PastPaper) => links[p.key]?.url ?? p.url;
  const ms = (p: PastPaper) => links[p.key]?.ms ?? p.markscheme;
  const pf = (p: PastPaper) => fileFor.get(`${p.key}#paper`);
  const mf = (p: PastPaper) => fileFor.get(`${p.key}#ms`);
  const has = (p: PastPaper) => !!(pf(p) || mf(p) || url(p) || ms(p));
  const available = rows.filter(has).length;
  const totalSize = files.reduce((a, f) => a + f.size, 0);

  const importFiles = async (incoming: IncomingFile[]) => {
    if (!incoming.length) return;
    setProgress({ done: 0, total: incoming.length });
    try {
      const report = await addFiles(incoming, s.id, (done, total) => setProgress({ done, total }));
      openModal(<ImportReportView report={report} here={s.id} />);
    } catch (e) {
      toast(`Import failed: ${(e as Error).message}`);
    } finally {
      setProgress(null);
    }
  };
  const openPaper = (p: PastPaper, which: 'paper' | 'ms') => {
    const docs = [pf(p) && { id: pf(p)!.id, label: 'Paper' }, mf(p) && { id: mf(p)!.id, label: 'Markscheme' }].filter(Boolean) as ViewerDoc[];
    const start = which === 'ms' ? mf(p) : pf(p);
    if (start) setViewer({ title: `${s.short} · ${p.session} ${p.year}${p.timezone ? ` ${p.timezone}` : ''} · ${p.paper}`, docs, initial: start.id });
  };
  const dragProps = {
    onDragOver: (e: DragEvent) => {
      if (![...e.dataTransfer.types].includes('Files')) return;
      e.preventDefault();
      setDragging(true);
    },
    onDragLeave: (e: DragEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false);
    },
    onDrop: async (e: DragEvent) => {
      e.preventDefault();
      setDragging(false);
      importFiles(await filesFromDataTransfer(e.dataTransfer));
    },
  };
  const pickInput = async (e: ChangeEvent<HTMLInputElement>) => {
    const list = [...(e.target.files ?? [])];
    e.target.value = '';
    importFiles(await filesFromList(list));
  };

  return (
    <>
      <div {...dragProps} className={`papers-drop ${dragging ? 'over' : ''}`}>
        {dragging && (
          <div className="drop-overlay">
            <Upload size={40} />
            <b>Drop PDFs, folders or .zip files</b>
            <span>IBfy reads the names and files each paper under the right year</span>
          </div>
        )}
        {showHero && (
          <div className="hero">
            <Cover size={232} color={s.color} title="Past Papers" code={s.short} glyph="P1" background={`linear-gradient(135deg, #333, ${darken(s.color, 0.3)})`} />
            <div>
              <div className="kind">Archive</div>
              <h1 className="long">{s.short} past papers</h1>
              <div className="desc">
                Every exam session, newest first. Drop in the PDFs you have (single files, whole folders or .zip files) and IBfy reads the file names and
                files each paper and markscheme under the right year, session and time zone. They open right here and are saved only on this device.
              </div>
              <div className="meta">
                <b>{years.length} years</b>
                <span className="dot" />
                {plural(rows.length, 'paper')}
                <span className="dot" />
                {available} available
                {files.length > 0 && (
                  <>
                    <span className="dot" />
                    {plural(files.length, 'file')} on this device ({fmtSize(totalSize)})
                  </>
                )}
              </div>
            </div>
          </div>
        )}
        <div className="actionbar" style={{ flexWrap: 'wrap', paddingTop: showHero ? 24 : 8 }}>
          {showHero && (
            <Link to={`/subject/${s.id}`} className="back-btn" title={`Back to ${s.short}`}>
              <ArrowLeft size={15} /> Back
            </Link>
          )}
          <button className="pill-btn accent" style={{ height: 40 }} onClick={() => fileInput.current?.click()} disabled={!!progress}>
            <FilePlus2 size={16} /> Add PDFs
          </button>
          <button className="pill-btn ghost" style={{ height: 40 }} onClick={() => folderInput.current?.click()} disabled={!!progress}>
            <FolderPlus size={16} /> Add a folder
          </button>
          <button className="pill-btn ghost" style={{ height: 40 }} onClick={() => openModal(<BulkPaste papers={rows} onDone={() => force((n) => n + 1)} />)}>
            <ClipboardPaste size={16} /> Paste links
          </button>
          <input ref={fileInput} type="file" accept=".pdf,.zip,application/pdf,application/zip" multiple hidden onChange={pickInput} />
          <input ref={folderInput} type="file" multiple hidden onChange={pickInput} {...({ webkitdirectory: '' } as object)} />
          <button className={`chip ${onlyAvailable ? 'on' : ''}`} onClick={() => setOnlyAvailable(!onlyAvailable)}>
            Only show available
          </button>
          <span className="grow" />
          <span className="muted small hide-sm">
            {years.length} years · {available} / {rows.length} available
            {files.length > 0 ? ` · ${plural(files.length, 'file')} (${fmtSize(totalSize)})` : ''}
          </span>
          <button className="pill-btn ghost" onClick={() => setOpen(Object.fromEntries(years.map((y) => [y, !Object.values(open).some(Boolean)])))}>
            {Object.values(open).some(Boolean) ? 'Collapse all' : 'Expand all'}
          </button>
        </div>
        {progress && (
          <div className="pad" style={{ marginTop: -8, marginBottom: 16 }}>
            <div className="muted small" style={{ marginBottom: 6 }}>
              Filing {progress.done} of {progress.total} files…
            </div>
            <div className="import-progress">
              <i style={{ width: `${(progress.done / Math.max(1, progress.total)) * 100}%` }} />
            </div>
          </div>
        )}
        {!files.length && !progress && (
          <div className="pad" style={{ marginBottom: 24 }}>
            <div className="dropzone" onClick={() => fileInput.current?.click()}>
              <Upload size={22} style={{ verticalAlign: -5, marginRight: 8 }} />
              Drag PDFs, a folder or a .zip anywhere on this page. Names like <code>Physics_paper_1__TZ1_HL_markscheme.pdf</code> inside a{' '}
              <code>2023 May</code> folder, or <code>M23 P1 TZ1 MS.pdf</code>, are filed automatically.
            </div>
          </div>
        )}
        <div className="pad" style={{ paddingBottom: 48 }}>
          {years.map((y, yi) => {
            const list = rows.filter((p) => p.year === y && (!onlyAvailable || has(p)));
            if (!list.length) return null;
            const isOpen = open[y] ?? yi < 2;
            const n = list.filter(has).length;
            return (
              <div className="year-block" key={y}>
                <h3 onClick={() => setOpen({ ...open, [y]: !isOpen })}>
                  {isOpen ? <ChevronDown size={20} /> : <ChevronRight size={20} />} {y}
                  <span className="muted small" style={{ fontWeight: 500 }}>
                    {plural(list.length, 'paper')} · {n} available
                  </span>
                </h3>
                {isOpen &&
                  list.map((p) => (
                    <div className="paper-row" key={p.key}>
                      <span className="pname">{p.paper}</span>
                      <span className="hide-sm">{p.session}</span>
                      <span className="hide-sm">{p.timezone ?? '—'}</span>
                      {editing === p.key ? (
                        <div className="row" style={{ gridColumn: 'span 2' }}>
                          <input defaultValue={url(p)} placeholder="Paper link (https://…)" onBlur={(e) => setLink(p.key, 'url', e.target.value)} autoFocus />
                          <input defaultValue={ms(p)} placeholder="Markscheme link" onBlur={(e) => setLink(p.key, 'ms', e.target.value)} />
                          <button className="pill-btn white" onClick={() => setEditing(null)}>
                            Done
                          </button>
                        </div>
                      ) : (
                        <>
                          <span className="row" style={{ gap: 16 }}>
                            {pf(p) ? (
                              <button className="link-btn" onClick={() => openPaper(p, 'paper')}>
                                <FileText size={14} /> Paper
                              </button>
                            ) : url(p) ? (
                              <a className="link-btn" href={url(p)} target="_blank" rel="noreferrer">
                                <FileText size={14} /> Paper <ExternalLink size={12} />
                              </a>
                            ) : (
                              <span className="link-btn muted">No paper yet</span>
                            )}
                            {mf(p) ? (
                              <button className="link-btn" onClick={() => openPaper(p, 'ms')}>
                                Markscheme
                              </button>
                            ) : (
                              ms(p) && (
                                <a className="link-btn" href={ms(p)} target="_blank" rel="noreferrer">
                                  Markscheme <ExternalLink size={12} />
                                </a>
                              )
                            )}
                          </span>
                          <button className="pill-btn ghost" onClick={() => setEditing(p.key)}>
                            <Link2 size={14} /> {url(p) ? 'Edit link' : 'Add link'}
                          </button>
                        </>
                      )}
                    </div>
                  ))}
              </div>
            );
          })}
          {others.length > 0 && (
            <div className="year-block">
              <h3 style={{ cursor: 'default' }}>
                Other files
                <span className="muted small" style={{ fontWeight: 500 }}>
                  couldn’t tell the year or paper from the name
                </span>
              </h3>
              {others.map((f) => (
                <div className="paper-row other" key={f.id}>
                  <button className="link-btn ellipsis" title={f.path} onClick={() => setViewer({ title: f.name, docs: [{ id: f.id, label: 'File' }], initial: f.id })}>
                    <FileText size={14} /> {f.path}
                  </button>
                  <span className="muted small">{fmtSize(f.size)}</span>
                  <button className="icon-btn" aria-label={`Remove ${f.name}`} onClick={() => removeFile(f.id)}>
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
          )}
          {files.length > 0 && (
            <button
              className="pill-btn ghost mt"
              onClick={() => {
                if (confirm(`Remove all ${files.length} ${s.short} files from this device?`)) removeSubject(s.id).then(() => toast('Removed'));
              }}
            >
              <Trash2 size={14} /> Remove all {s.short} files from this device
            </button>
          )}
        </div>
      </div>
      {viewer && <PdfViewer {...viewer} onClose={() => setViewer(null)} />}
    </>
  );
}

export function PapersPage() {
  const { id = '' } = useParams();
  const s = subjectMap.get(id);
  if (!s) return <NotFound />;
  return (
    <Page color={darken(s.color, 0.35)} title={`${s.short} past papers`}>
      <SubjectPastPapers subject={s} showHero />
    </Page>
  );
}
