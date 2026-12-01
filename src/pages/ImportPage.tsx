import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import * as yaml from 'js-yaml';
import { Trash2, Upload, Music, FileText, Play } from 'lucide-react';
import { searchAll, subjects, trackMap, playlistMap } from '../data/catalog';
import { parseTranscript } from '../data/transcript';
import { useImports } from '../store/imports';
import { useLibrary } from '../store/library';
import { playContext } from '../store/player';
import { toast } from '../store/ui';
import { Page } from '../components/Page';
import { QuestionCard } from '../components/QuestionBank';
import type { Question } from '../types';
import { fmtTime, plural, uid } from '../lib/util';

function Drop({ accept, label, onFile, file }: { accept: string; label: string; onFile: (f: File) => void; file?: File | null }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  return (
    <div
      className={`dropzone ${over ? 'over' : ''}`}
      onClick={() => input.current?.click()}
      onDragOver={(e) => (e.preventDefault(), setOver(true))}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const f = e.dataTransfer.files[0];
        if (f) onFile(f);
      }}
    >
      <input ref={input} type="file" accept={accept} hidden onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
      {file ? (
        <b style={{ color: '#fff' }}>{file.name}</b>
      ) : (
        <>
          <Upload size={18} style={{ verticalAlign: -3 }} /> {label}
        </>
      )}
    </div>
  );
}

function TranscriptImport() {
  const nav = useNavigate();
  const [params] = useSearchParams();
  const imp = useImports();
  const lib = useLibrary();
  const preset = params.get('track') && trackMap.get(params.get('track')!) ? params.get('track')! : '';
  const [mode, setMode] = useState<'new' | 'existing'>(preset ? 'existing' : 'new');
  const [target, setTarget] = useState(preset);
  const [find, setFind] = useState('');
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [playlist, setPlaylist] = useState(lib.userPlaylists[0]?.id ?? '__new');
  const [text, setText] = useState('');
  const [audio, setAudio] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const parsed = useMemo(() => (text.trim() ? parseTranscript(text) : null), [text]);
  const targetTrack = target ? trackMap.get(target) : undefined;
  const results = find ? searchAll(find).tracks.slice(0, 8) : [];

  const readFile = async (f: File) => {
    setText(await f.text());
    if (!title) setTitle(f.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '));
  };

  const submit = async () => {
    if (!parsed?.lines.length && !audio) return toast('Add a transcript or an audio file first');
    setBusy(true);
    try {
      if (mode === 'existing') {
        if (!targetTrack) return toast('Pick the episode to attach this to');
        await imp.setOverride(targetTrack.id, text.trim() || undefined, audio ?? undefined);
        toast('Episode updated');
        nav(`/episode/${targetTrack.id}`);
      } else {
        if (!parsed?.lines.length) return toast('New episodes need a transcript');
        let pid = playlist;
        if (pid === '__new') pid = lib.createPlaylist('Imported episodes');
        const id = await imp.addTrack({ title: title.trim() || 'Untitled episode', description: desc.trim() || undefined, playlistId: pid, transcript: text }, audio ?? undefined);
        lib.addToPlaylist(pid, [id]);
        toast('Imported. It is in your playlist now');
        nav(`/my/${pid}`);
      }
      setText('');
      setAudio(null);
      setTitle('');
    } finally {
      setBusy(false);
    }
  };

  const overrides = Object.values(imp.overrides);
  const tracks = Object.values(imp.tracks);

  return (
    <>
      <div className="card-box">
        <h3>Add a transcript</h3>
        <p>
          Paste a NotebookLM-style podcast transcript (<code>HOST: …</code> lines), lecture text, or a timed file (SRT, WebVTT, LRC, JSON segments). Add the audio too and
          lyrics follow it; without audio, IBfy reads it aloud with two voices. Everything stays in this browser.
        </p>
        <div className="row wrap" style={{ marginBottom: 16 }}>
          <button className={`chip ${mode === 'new' ? 'on' : ''}`} onClick={() => setMode('new')}>
            New episode
          </button>
          <button className={`chip ${mode === 'existing' ? 'on' : ''}`} onClick={() => setMode('existing')}>
            Attach to an existing episode
          </button>
        </div>
        {mode === 'existing' ? (
          <div className="field">
            <label>Episode</label>
            {targetTrack ? (
              <div className="row">
                <b>{targetTrack.title}</b>
                <span className="muted">· {playlistMap.get(targetTrack.playlistId)?.title}</span>
                <button className="pill-btn ghost" onClick={() => setTarget('')}>
                  Change
                </button>
              </div>
            ) : (
              <>
                <input className="input" placeholder="Search episodes, e.g. binomial" value={find} onChange={(e) => setFind(e.target.value)} />
                {results.map((t) => (
                  <div key={t.id} className="queue-item" onClick={() => (setTarget(t.id), setFind(''))}>
                    <div className="meta">
                      <div className="q1">{t.title}</div>
                      <div className="q2">
                        {playlistMap.get(t.playlistId)?.title} {t.available ? '' : '· coming soon'}
                      </div>
                    </div>
                  </div>
                ))}
              </>
            )}
          </div>
        ) : (
          <div className="row wrap" style={{ alignItems: 'flex-start' }}>
            <div className="field grow" style={{ minWidth: 220 }}>
              <label>Title</label>
              <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Binomial theorem deep dive" />
            </div>
            <div className="field" style={{ minWidth: 220 }}>
              <label>Add to playlist</label>
              <select className="select" value={playlist} onChange={(e) => setPlaylist(e.target.value)}>
                <option value="__new">New playlist: "Imported episodes"</option>
                {lib.userPlaylists.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field" style={{ flexBasis: '100%' }}>
              <label>Description (optional)</label>
              <input className="input" value={desc} onChange={(e) => setDesc(e.target.value)} />
            </div>
          </div>
        )}
        <div className="row wrap" style={{ gap: 16, alignItems: 'stretch' }}>
          <div className="grow" style={{ minWidth: 240 }}>
            <Drop accept=".txt,.md,.srt,.vtt,.lrc,.json" label="Drop a transcript file (.txt .md .srt .vtt .lrc .json)" onFile={readFile} />
          </div>
          <div className="grow" style={{ minWidth: 240 }}>
            <Drop accept="audio/*,.mp3,.m4a,.wav,.ogg,.webm" label="Optional: drop the audio (.mp3 .m4a .wav)" onFile={setAudio} file={audio} />
          </div>
        </div>
        <div className="field mt">
          <label>Transcript</label>
          <textarea className="textarea" value={text} onChange={(e) => setText(e.target.value)} placeholder={'MAYA: So today we are looking at the binomial theorem.\nJONAH: Which sounds scary, but it is really just counting...'} />
          {parsed && (
            <span className="hint">
              Detected <b>{parsed.format}</b> · {plural(parsed.lines.length, 'line')}
              {parsed.speakers.length ? ` · speakers: ${parsed.speakers.join(', ')}` : ''} · about {fmtTime(parsed.lines.at(-1)?.end ?? 0)} read aloud
              {parsed.timed ? ' · has timestamps' : ''}
            </span>
          )}
        </div>
        {parsed && parsed.lines.length > 0 && (
          <div className="rp-lyrics" style={{ background: '#7a3d12', cursor: 'default', marginBottom: 16 }}>
            {parsed.lines.slice(0, 5).map((l, i) => (
              <div key={i} className={`l ${i === 0 ? 'on' : ''}`}>
                {l.speaker && <span style={{ fontSize: 12, letterSpacing: '.1em', opacity: 0.8 }}>{l.speaker} · </span>}
                {l.text}
              </div>
            ))}
          </div>
        )}
        <button className="pill-btn accent" style={{ height: 48, padding: '0 32px' }} disabled={busy} onClick={submit}>
          {mode === 'existing' ? 'Attach to episode' : 'Import episode'}
        </button>
      </div>

      {(tracks.length > 0 || overrides.length > 0) && (
        <div className="card-box">
          <h3>Your imports</h3>
          <p>Stored in this browser only.</p>
          {tracks.map((t) => (
            <div key={t.id} className="queue-item">
              <FileText size={20} />
              <div className="meta">
                <div className="q1">{t.title}</div>
                <div className="q2">
                  New episode · {lib.userPlaylists.find((p) => p.id === t.playlistId)?.name ?? 'Playlist removed'}
                  {t.hasAudio ? ' · with audio' : ''}
                </div>
              </div>
              <button className="icon-btn" aria-label="Play" onClick={() => playContext({ kind: 'track', id: t.id, title: t.title }, [t.id])}>
                <Play size={16} />
              </button>
              <button className="icon-btn" aria-label="Delete" onClick={() => confirm(`Delete "${t.title}"?`) && imp.removeTrack(t.id)}>
                <Trash2 size={16} />
              </button>
            </div>
          ))}
          {overrides.map((o) => (
            <div key={o.trackId} className="queue-item">
              <Music size={20} />
              <div className="meta">
                <div className="q1">
                  <Link to={`/episode/${o.trackId}`}>{trackMap.get(o.trackId)?.title ?? o.trackId}</Link>
                </div>
                <div className="q2">
                  Attached {o.transcript ? 'transcript' : ''}
                  {o.transcript && o.hasAudio ? ' + ' : ''}
                  {o.hasAudio ? 'audio' : ''}
                </div>
              </div>
              <button className="icon-btn" aria-label="Remove" onClick={() => confirm('Remove this attachment and go back to the built-in version?') && imp.removeOverride(o.trackId)}>
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

function normaliseQuestions(raw: any): Question[] {
  const arr: any[] = Array.isArray(raw) ? raw : raw?.questions ?? [];
  return arr
    .filter((q) => q && (q.question || q.q || q.prompt))
    .map((q, i) => ({
      id: String(q.id ?? uid('q') + i),
      difficulty: ['easy', 'medium', 'hard'].includes(String(q.difficulty).toLowerCase()) ? String(q.difficulty).toLowerCase() : 'medium',
      paper: q.paper,
      calculator: q.calculator === undefined ? undefined : q.calculator === true || /^(y|yes|true|1)$/i.test(String(q.calculator)),
      marks: q.marks ? Number(q.marks) : undefined,
      topic: q.topic,
      syllabus: q.syllabus,
      question: String(q.question ?? q.q ?? q.prompt),
      answer: String(q.answer ?? q.a ?? q.markscheme ?? '—'),
      explanation: String(q.explanation ?? q.solution ?? q.workings ?? q.markscheme ?? q.answer ?? '—'),
      hint: q.hint,
    })) as Question[];
}

function parseCsv(text: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') (cell += '"'), i++;
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') row.push(cell), (cell = '');
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  if (cell || row.length) rows.push([...row, cell]);
  const [head, ...body] = rows.filter((r) => r.some((x) => x.trim()));
  const keys = head.map((h) => h.trim().toLowerCase());
  return body.map((r) => Object.fromEntries(keys.map((k, i) => [k, r[i]])));
}

function QuestionImport() {
  const [params] = useSearchParams();
  const imp = useImports();
  const mains = subjects.filter((s) => s.topics.length);
  const [subject, setSubject] = useState(params.get('subject') ?? mains[0]?.id ?? '');
  const [name, setName] = useState('');
  const [text, setText] = useState('');
  const parsed = useMemo(() => {
    const t = text.trim();
    if (!t) return null;
    try {
      if (/^[[{]/.test(t)) return { qs: normaliseQuestions(JSON.parse(t)), fmt: 'JSON' };
      if (/^[^\n]*question[^\n]*,/i.test(t)) return { qs: normaliseQuestions(parseCsv(t)), fmt: 'CSV' };
      return { qs: normaliseQuestions(yaml.load(t)), fmt: 'YAML' };
    } catch (e: any) {
      return { qs: [] as Question[], fmt: 'error', err: String(e.message ?? e).split('\n')[0] };
    }
  }, [text]);
  const banks = Object.values(imp.banks);

  return (
    <>
      <div className="card-box">
        <h3>Import a question bank</h3>
        <p>
          JSON, YAML or CSV. Each question needs <code>question</code>, and ideally <code>answer</code>, <code>explanation</code>, <code>difficulty</code> (easy, medium,
          hard), <code>marks</code>, <code>paper</code> and <code>topic</code>. Markdown and LaTeX (<code>$x^2$</code>) work. Imported banks show up under the subject's
          question bank.
        </p>
        <div className="row wrap" style={{ alignItems: 'flex-start' }}>
          <div className="field" style={{ minWidth: 220 }}>
            <label>Subject</label>
            <select className="select" value={subject} onChange={(e) => setSubject(e.target.value)}>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field grow">
            <label>Bank name</label>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. My teacher's calculus worksheet" />
          </div>
        </div>
        <Drop accept=".json,.yaml,.yml,.csv,.txt" label="Drop a .json / .yaml / .csv file" onFile={async (f) => (setText(await f.text()), !name && setName(f.name.replace(/\.[^.]+$/, '')))} />
        <div className="field mt">
          <label>Or paste it</label>
          <textarea
            className="textarea"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={'[\n  { "question": "Find $\\\\frac{d}{dx}x^3$", "answer": "$3x^2$", "explanation": "Power rule...", "difficulty": "easy", "marks": 2 }\n]'}
          />
          {parsed && (
            <span className="hint">{parsed.fmt === 'error' ? `Could not read this: ${(parsed as any).err}` : `${parsed.fmt}: found ${plural(parsed.qs.length, 'question')}`}</span>
          )}
        </div>
        {parsed && parsed.qs[0] && (
          <div style={{ marginBottom: 16 }}>
            <QuestionCard q={parsed.qs[0]} n={1} />
          </div>
        )}
        <button
          className="pill-btn accent"
          style={{ height: 48, padding: '0 32px' }}
          disabled={!parsed?.qs.length}
          onClick={async () => {
            await imp.addBank(name.trim() || 'Imported questions', subject, parsed!.qs);
            toast(`Imported ${parsed!.qs.length} questions`);
            setText('');
            setName('');
          }}
        >
          Import {parsed?.qs.length ? plural(parsed.qs.length, 'question') : 'questions'}
        </button>
      </div>
      {banks.length > 0 && (
        <div className="card-box">
          <h3>Your question banks</h3>
          <p>Stored in this browser only.</p>
          {banks.map((b) => (
            <div key={b.id} className="queue-item">
              <FileText size={20} />
              <div className="meta">
                <div className="q1">
                  <Link to={`/subject/${b.subjectId}/more`}>{b.name}</Link>
                </div>
                <div className="q2">
                  {plural(b.questions.length, 'question')} · {subjects.find((s) => s.id === b.subjectId)?.short}
                </div>
              </div>
              <button className="icon-btn" aria-label="Delete" onClick={() => confirm(`Delete "${b.name}"?`) && imp.removeBank(b.id)}>
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

export function ImportPage() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'questions' ? 'questions' : 'transcripts';
  return (
    <Page color="#7a3d12" title="Import">
      <div className="pad" style={{ paddingTop: 16, maxWidth: 980 }}>
        <h1 style={{ fontSize: 48, margin: '0 0 8px', letterSpacing: '-.03em' }}>Import</h1>
        <p className="muted" style={{ fontSize: 16, margin: '0 0 24px' }}>
          Bring your own material. It's saved in this browser, nothing is uploaded. To add content for everyone, put files in <code>src/content</code> (see
          CONTENT_GUIDE.md).
        </p>
        <div className="row" style={{ marginBottom: 24 }}>
          <button className={`chip ${tab === 'transcripts' ? 'on' : ''}`} onClick={() => setParams({})}>
            Transcripts & audio
          </button>
          <button className={`chip ${tab === 'questions' ? 'on' : ''}`} onClick={() => setParams({ tab: 'questions' })}>
            Question banks
          </button>
        </div>
        {tab === 'transcripts' ? <TranscriptImport /> : <QuestionImport />}
      </div>
    </Page>
  );
}
