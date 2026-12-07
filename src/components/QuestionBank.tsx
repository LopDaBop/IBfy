import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calculator, CalculatorIcon, Check, ChevronLeft, ChevronRight, Lightbulb, RotateCcw, Shuffle, X, Zap, Eye, EyeOff } from 'lucide-react';
import type { Question } from '../types';
import { playlistMap, topicMap, DIFF_ORDER } from '../data/catalog';
import { useLibrary } from '../store/library';
import { Markdown } from './Markdown';
import { shuffle } from '../lib/util';

function Tags({ q, showSource }: { q: Question; showSource?: boolean }) {
  const pl = q.playlistId ? playlistMap.get(q.playlistId) : undefined;
  const topic = q.topic ? topicMap.get(q.topic) : undefined;
  return (
    <>
      <span className={`diff ${q.difficulty}`}>{q.difficulty}</span>
      {q.marks != null && <span className="qtag">[{q.marks} mark{Number(q.marks) === 1 ? '' : 's'}]</span>}
      {q.paper != null && <span className="qtag">Paper {q.paper}</span>}
      {q.calculator != null && (
        <span className="qtag" title={q.calculator ? 'Calculator allowed' : 'No calculator'}>
          {q.calculator ? <Calculator size={12} /> : <CalculatorIcon size={12} style={{ opacity: 0.5 }} />}
          {q.calculator ? 'GDC' : 'No GDC'}
        </span>
      )}
      {q.syllabus && <span className="qtag">{q.syllabus}</span>}
      {showSource && pl && (
        <span className="qtag">
          <Link to={`/playlist/${pl.id}`}>{pl.title}</Link>
        </span>
      )}
      {showSource && !pl && topic && <span className="qtag">{topic.code}</span>}
    </>
  );
}

export function QuestionCard({ q, n, showSource, defaultOpen }: { q: Question; n: number; showSource?: boolean; defaultOpen?: boolean }) {
  const status = useLibrary((s) => s.questions[q.id]?.s);
  const setQ = useLibrary((s) => s.setQuestion);
  const [hint, setHint] = useState(false);
  const [ans, setAns] = useState(!!defaultOpen);
  const [exp, setExp] = useState(!!defaultOpen);
  return (
    <article className={`qcard ${status ?? ''}`} id={q.id}>
      <div className="qhead">
        <span className="qn">Q{n}</span>
        <Tags q={q} showSource={showSource} />
      </div>
      <Markdown>{q.question}</Markdown>
      <div className="qactions">
        {q.hint && (
          <button className="pill-btn outline" onClick={() => setHint(!hint)}>
            <Lightbulb size={14} /> {hint ? 'Hide hint' : 'Hint'}
          </button>
        )}
        <button className="pill-btn outline" onClick={() => setAns(!ans)}>
          {ans ? <EyeOff size={14} /> : <Eye size={14} />} {ans ? 'Hide answer' : 'Show answer'}
        </button>
        <button className={`pill-btn ${exp ? 'outline' : 'accent'}`} onClick={() => setExp(!exp)}>
          <Zap size={14} /> {exp ? 'Hide explanation' : 'Show explanation'}
        </button>
        <div className="mark-row">
          <button className={`mark-btn got ${status === 'got' ? 'on' : ''}`} onClick={() => setQ(q.id, status === 'got' ? null : 'got')}>
            <Check size={14} /> Got it
          </button>
          <button className={`mark-btn missed ${status === 'missed' ? 'on' : ''}`} onClick={() => setQ(q.id, status === 'missed' ? null : 'missed')}>
            <RotateCcw size={14} /> Review
          </button>
        </div>
      </div>
      {hint && q.hint && (
        <div className="reveal">
          <h5>Hint</h5>
          <Markdown>{q.hint}</Markdown>
        </div>
      )}
      {ans && (
        <div className="reveal">
          <h5>Answer</h5>
          <Markdown>{q.answer}</Markdown>
        </div>
      )}
      {exp && (
        <div className="reveal">
          <h5>Worked explanation</h5>
          <Markdown>{q.explanation}</Markdown>
        </div>
      )}
    </article>
  );
}

export function ProgressBar({ questions }: { questions: Question[] }) {
  const qs = useLibrary((s) => s.questions);
  const got = questions.filter((q) => qs[q.id]?.s === 'got').length;
  const missed = questions.filter((q) => qs[q.id]?.s === 'missed').length;
  const n = Math.max(1, questions.length);
  return (
    <div className="qbar" title={`${got} got it · ${missed} to review · ${questions.length - got - missed} not tried`}>
      <div style={{ width: `${(got / n) * 100}%`, background: 'var(--easy)' }} />
      <div style={{ width: `${(missed / n) * 100}%`, background: 'var(--hard)' }} />
    </div>
  );
}

function Practice({ questions, onExit }: { questions: Question[]; onExit: () => void }) {
  const [i, setI] = useState(0);
  const [reveal, setReveal] = useState(false);
  const setQ = useLibrary((s) => s.setQuestion);
  const q = questions[i];
  if (!q)
    return (
      <div className="practice">
        <div className="empty">
          <h2>Session complete</h2>
          <p>You went through {questions.length} questions.</p>
          <button className="pill-btn accent" onClick={onExit}>
            Back to the bank
          </button>
        </div>
      </div>
    );
  const go = (d: number) => {
    setReveal(false);
    setI(Math.max(0, i + d));
  };
  const mark = (s: 'got' | 'missed') => {
    setQ(q.id, s);
    go(1);
  };
  return (
    <div className="practice">
      <div className="practice-top">
        <button className="icon-btn bg" onClick={onExit} aria-label="Exit practice">
          <X size={20} />
        </button>
        <div className="qbar">
          <div style={{ width: `${(i / questions.length) * 100}%`, background: 'var(--accent)' }} />
        </div>
        <span className="muted">
          {i + 1} / {questions.length}
        </span>
      </div>
      <article className="qcard">
        <div className="qhead">
          <Tags q={q} showSource />
        </div>
        <Markdown>{q.question}</Markdown>
        {q.hint && !reveal && (
          <details style={{ marginTop: 12 }}>
            <summary className="muted" style={{ cursor: 'pointer' }}>
              Need a hint?
            </summary>
            <Markdown>{q.hint}</Markdown>
          </details>
        )}
        {reveal ? (
          <>
            <div className="reveal">
              <h5>Answer</h5>
              <Markdown>{q.answer}</Markdown>
            </div>
            <div className="reveal">
              <h5>Worked explanation</h5>
              <Markdown>{q.explanation}</Markdown>
            </div>
            <div className="qactions" style={{ justifyContent: 'center' }}>
              <button className="pill-btn" style={{ background: 'var(--hard)', color: '#000', height: 44, padding: '0 24px' }} onClick={() => mark('missed')}>
                <RotateCcw size={16} /> Need to review
              </button>
              <button className="pill-btn" style={{ background: 'var(--easy)', color: '#000', height: 44, padding: '0 24px' }} onClick={() => mark('got')}>
                <Check size={16} /> Got it
              </button>
            </div>
          </>
        ) : (
          <div className="qactions" style={{ justifyContent: 'center' }}>
            <button className="pill-btn accent" style={{ height: 44, padding: '0 32px' }} onClick={() => setReveal(true)}>
              Reveal solution
            </button>
          </div>
        )}
      </article>
      <div className="row mt" style={{ justifyContent: 'space-between' }}>
        <button className="pill-btn ghost" disabled={i === 0} onClick={() => go(-1)}>
          <ChevronLeft size={16} /> Previous
        </button>
        <button className="pill-btn ghost" onClick={() => go(1)}>
          Skip <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}

const PAGE = 25;

export function QuestionBank({
  questions,
  showSource,
  topics,
  subtopics,
  emptyText = 'No questions here yet.',
}: {
  questions: Question[];
  showSource?: boolean;
  topics?: { id: string; label: string }[];
  subtopics?: { id: string; label: string }[];
  emptyText?: string;
}) {
  const qs = useLibrary((s) => s.questions);
  const [diff, setDiff] = useState<string>('all');
  const [paper, setPaper] = useState<string>('all');
  const [status, setStatus] = useState<string>('all');
  const [topic, setTopic] = useState<string>('all');
  const [subtopic, setSubtopic] = useState<string>('all');
  const [text, setText] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const [practice, setPractice] = useState<Question[] | null>(null);
  const [order, setOrder] = useState<'difficulty' | 'shuffle' | 'syllabus'>('difficulty');
  const [seed, setSeed] = useState(0);

  const papers = useMemo(() => [...new Set(questions.map((q) => q.paper).filter((p) => p != null).map(String))].sort(), [questions]);

  const filtered = useMemo(() => {
    let r = questions.filter(
      (q) =>
        (diff === 'all' || q.difficulty === diff) &&
        (paper === 'all' || String(q.paper) === paper) &&
        (topic === 'all' || q.topic === topic) &&
        (subtopic === 'all' || q.playlistId === subtopic) &&
        (status === 'all' || (status === 'new' ? !qs[q.id] : qs[q.id]?.s === status)) &&
        (!text || (q.question + ' ' + (q.syllabus ?? '')).toLowerCase().includes(text.toLowerCase())),
    );
    if (order === 'difficulty') r = r.slice().sort((a, b) => DIFF_ORDER[a.difficulty] - DIFF_ORDER[b.difficulty]);
    else if (order === 'shuffle') r = shuffle(r);
    return r;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questions, diff, paper, status, topic, subtopic, text, order, seed, order === 'shuffle' ? null : qs]);

  if (practice) return <Practice questions={practice} onExit={() => setPractice(null)} />;
  if (!questions.length) return <div className="empty">{emptyText}</div>;

  const got = questions.filter((q) => qs[q.id]?.s === 'got').length;
  const missed = questions.filter((q) => qs[q.id]?.s === 'missed').length;
  const counts = { easy: 0, medium: 0, hard: 0 } as Record<string, number>;
  questions.forEach((q) => (counts[q.difficulty] = (counts[q.difficulty] ?? 0) + 1));

  const startPractice = (mode: 'smart' | 'filtered') => {
    let list = filtered;
    if (mode === 'smart') {
      const rank = (q: Question) => (qs[q.id]?.s === 'missed' ? 0 : !qs[q.id] ? 1 : 2);
      list = questions.slice().sort((a, b) => rank(a) - rank(b) || DIFF_ORDER[a.difficulty] - DIFF_ORDER[b.difficulty]).slice(0, 15);
    }
    setPractice(list);
  };

  return (
    <div>
      <div className="qstats">
        <span>
          <b>{questions.length}</b> questions
        </span>
        <span style={{ color: 'var(--easy)' }}>
          <b style={{ color: 'inherit' }}>{got}</b> got it
        </span>
        <span style={{ color: 'var(--hard)' }}>
          <b style={{ color: 'inherit' }}>{missed}</b> to review
        </span>
        <ProgressBar questions={questions} />
        <span className="grow" />
        <button className="pill-btn accent" style={{ height: 40, padding: '0 20px' }} onClick={() => startPractice('smart')}>
          <Zap size={16} /> Practice session
        </button>
      </div>
      <div className="qtoolbar">
        {(['all', 'easy', 'medium', 'hard'] as const).map((d) => (
          <button key={d} className={`chip ${diff === d ? 'on' : ''}`} onClick={() => (setDiff(d), setLimit(PAGE))}>
            {d === 'all' ? 'All levels' : `${d[0].toUpperCase() + d.slice(1)} · ${counts[d] ?? 0}`}
          </button>
        ))}
        {papers.length > 1 && <span style={{ width: 8 }} />}
        {papers.length > 1 &&
          ['all', ...papers].map((p) => (
            <button key={p} className={`chip ${paper === p ? 'on' : ''}`} onClick={() => (setPaper(p), setLimit(PAGE))}>
              {p === 'all' ? 'Any paper' : `Paper ${p}`}
            </button>
          ))}
        <span style={{ width: 8 }} />
        <select className="chip" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status" style={{ border: 0 }}>
          <option value="all">Any status</option>
          <option value="new">Not tried</option>
          <option value="missed">To review</option>
          <option value="got">Got it</option>
        </select>
        {topics && topics.length > 1 && (
          <select className="chip" value={topic} onChange={(e) => (setTopic(e.target.value), setLimit(PAGE))} aria-label="Filter by topic" style={{ border: 0, maxWidth: 260 }}>
            <option value="all">All topics</option>
            {topics.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        )}
        {subtopics && subtopics.length > 1 && (
          <select className="chip" value={subtopic} onChange={(e) => (setSubtopic(e.target.value), setLimit(PAGE))} aria-label="Filter by subtopic" style={{ border: 0, maxWidth: 260 }}>
            <option value="all">All subtopics</option>
            {subtopics.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        )}
        <select className="chip" value={order} onChange={(e) => (setOrder(e.target.value as any), setSeed(seed + 1))} aria-label="Order" style={{ border: 0 }}>
          <option value="difficulty">Easy → hard</option>
          <option value="syllabus">Syllabus order</option>
          <option value="shuffle">Shuffled</option>
        </select>
        {order === 'shuffle' && (
          <button className="chip" onClick={() => setSeed(seed + 1)}>
            <Shuffle size={14} /> Reshuffle
          </button>
        )}
        {questions.length > 20 && (
          <input className="chip" placeholder="Search questions" value={text} onChange={(e) => setText(e.target.value)} style={{ border: 0, outline: 0, width: 180 }} />
        )}
        <span className="grow" />
        {filtered.length !== questions.length && filtered.length > 0 && (
          <button className="pill-btn outline" onClick={() => startPractice('filtered')}>
            Practice these {filtered.length}
          </button>
        )}
      </div>
      <div className="qlist">
        {filtered.slice(0, limit).map((q, i) => (
          <QuestionCard key={q.id} q={q} n={i + 1} showSource={showSource} />
        ))}
        {!filtered.length && <div className="empty">No questions match these filters.</div>}
        {filtered.length > limit && (
          <button className="pill-btn outline" style={{ alignSelf: 'center', height: 40 }} onClick={() => setLimit(limit + PAGE)}>
            Show {Math.min(PAGE, filtered.length - limit)} more of {filtered.length - limit}
          </button>
        )}
      </div>
    </div>
  );
}
