import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ChevronDown, ChevronRight, ExternalLink, Link2, ClipboardPaste, FileText } from 'lucide-react';
import type { PastPaper, Question } from '../types';
import { subjectMap, subjectQuestions, loadMoreQuestions, loadPastPapers, paperKey } from '../data/catalog';
import { useImports } from '../store/imports';
import { useLibrary } from '../store/library';
import { useUI, toast } from '../store/ui';
import { Page } from '../components/Page';
import { Cover } from '../components/Cover';
import { QuestionBank } from '../components/QuestionBank';
import { darken, plural } from '../lib/util';
import { NotFound } from './NotFound';

export function MorePage() {
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const s = subjectMap.get(id);
  const banks = useImports((x) => x.banks);
  const [more, setMore] = useState<Question[] | null>(null);
  const [scope, setScope] = useState<'all' | 'more' | 'playlists' | 'imported'>('all');
  useEffect(() => {
    setMore(null);
    if (s) loadMoreQuestions(s.id).then(setMore);
  }, [s]);
  const imported = useMemo(
    () =>
      Object.values(banks)
        .filter((b) => b.subjectId === id)
        .flatMap((b) => b.questions.map((q) => ({ ...q, subjectId: id, source: b.name }))),
    [banks, id],
  );
  if (!s) return <NotFound />;
  const fromPlaylists = subjectQuestions(s.id);
  const all = scope === 'more' ? more ?? [] : scope === 'playlists' ? fromPlaylists : scope === 'imported' ? imported : [...(more ?? []), ...imported, ...fromPlaylists];
  const topics = s.topics.map((t) => ({ id: t.id, label: `${t.code}: ${t.name}` }));
  const initialTopic = params.get('topic');
  return (
    <Page color={darken(s.color, 0.2)} title={`${s.short} question bank`}>
      <div className="hero">
        <Cover size={232} color={s.color} title="Question Bank" code={s.short} glyph="?" background={`linear-gradient(135deg, ${darken(s.color, 0.1)}, #111)`} />
        <div>
          <div className="kind">More</div>
          <h1 className="long">{s.short} question bank</h1>
          <div className="desc">
            Every question for {s.short} in one place: exam-style extended questions, plus every playlist's attached bank and anything you import. Filter by topic,
            difficulty and paper, or start a practice session that puts your weak spots first.
          </div>
          <div className="meta">
            <b>{plural((more?.length ?? 0) + fromPlaylists.length + imported.length, 'question')}</b>
            <span className="dot" />
            <Link to={`/subject/${s.id}/papers`}>Past papers</Link>
            <span className="dot" />
            <Link to={`/import?tab=questions&subject=${s.id}`}>Import more</Link>
          </div>
        </div>
      </div>
      <div className="tabs" style={{ paddingTop: 24 }}>
        {(
          [
            ['all', 'Everything'],
            ['more', `Exam-style · ${more?.length ?? '…'}`],
            ['playlists', `From playlists · ${fromPlaylists.length}`],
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
        <TopicScopedBank key={scope + (initialTopic ?? '')} questions={all} topics={topics} initialTopic={initialTopic} />
      )}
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

export function PapersPage() {
  const { id = '' } = useParams();
  const s = subjectMap.get(id);
  const links = useLibrary((x) => x.paperLinks);
  const setLink = useLibrary((x) => x.setPaperLink);
  const openModal = useUI((x) => x.openModal);
  const [papers, setPapers] = useState<PastPaper[]>([]);
  const [open, setOpen] = useState<Record<number, boolean>>({});
  const [editing, setEditing] = useState<string | null>(null);
  const [onlyLinked, setOnlyLinked] = useState(false);
  const [, force] = useState(0);
  useEffect(() => {
    if (s) loadPastPapers(s.id).then(setPapers);
  }, [s]);
  if (!s) return <NotFound />;
  const years = [...new Set(papers.map((p) => p.year))];
  const url = (p: PastPaper) => links[p.key]?.url ?? p.url;
  const ms = (p: PastPaper) => links[p.key]?.ms ?? p.markscheme;
  const linked = papers.filter((p) => url(p) || ms(p)).length;

  return (
    <Page color={darken(s.color, 0.35)} title={`${s.short} past papers`}>
      <div className="hero">
        <Cover size={232} color={s.color} title="Past Papers" code={s.short} glyph="P1" background={`linear-gradient(135deg, #333, ${darken(s.color, 0.3)})`} />
        <div>
          <div className="kind">Archive</div>
          <h1 className="long">{s.short} past papers</h1>
          <div className="desc">
            Every exam session newest first. Paste in links to papers and markschemes you have access to (your school's portal, the IB store, your own Drive) and
            they open straight from here.
          </div>
          <div className="meta">
            <b>{years.length} years</b>
            <span className="dot" />
            {plural(papers.length, 'paper')}
            <span className="dot" />
            {linked} linked
          </div>
        </div>
      </div>
      <div className="actionbar">
        <button className="pill-btn accent" style={{ height: 40 }} onClick={() => openModal(<BulkPaste papers={papers} onDone={() => force((n) => n + 1)} />)}>
          <ClipboardPaste size={16} /> Paste links in bulk
        </button>
        <button className={`chip ${onlyLinked ? 'on' : ''}`} onClick={() => setOnlyLinked(!onlyLinked)}>
          Only show linked
        </button>
        <span className="grow" />
        <button className="pill-btn ghost" onClick={() => setOpen(Object.fromEntries(years.map((y) => [y, !Object.values(open).some(Boolean)])))}>
          {Object.values(open).some(Boolean) ? 'Collapse all' : 'Expand all'}
        </button>
      </div>
      <div className="pad" style={{ paddingBottom: 48 }}>
        {years.map((y, yi) => {
          const list = papers.filter((p) => p.year === y && (!onlyLinked || url(p) || ms(p)));
          if (!list.length) return null;
          const isOpen = open[y] ?? yi < 2;
          const n = list.filter((p) => url(p)).length;
          return (
            <div className="year-block" key={y}>
              <h3 onClick={() => setOpen({ ...open, [y]: !isOpen })}>
                {isOpen ? <ChevronDown size={20} /> : <ChevronRight size={20} />} {y}
                <span className="muted small" style={{ fontWeight: 500 }}>
                  {plural(list.length, 'paper')} · {n} linked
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
                          {url(p) ? (
                            <a className="link-btn" href={url(p)} target="_blank" rel="noreferrer">
                              <FileText size={14} /> Paper <ExternalLink size={12} />
                            </a>
                          ) : (
                            <span className="link-btn muted">No link yet</span>
                          )}
                          {ms(p) && (
                            <a className="link-btn" href={ms(p)} target="_blank" rel="noreferrer">
                              Markscheme <ExternalLink size={12} />
                            </a>
                          )}
                        </span>
                        <button className="pill-btn ghost" onClick={() => setEditing(p.key)}>
                          <Link2 size={14} /> {url(p) ? 'Edit' : 'Add link'}
                        </button>
                      </>
                    )}
                  </div>
                ))}
            </div>
          );
        })}
      </div>
    </Page>
  );
}
