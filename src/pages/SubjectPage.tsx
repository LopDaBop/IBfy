import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { BadgeCheck, ChevronRight, FileQuestion, FileText, Folder, ListMusic, MoreHorizontal, Pause, Play, Shuffle } from 'lucide-react';
import type { Question } from '../types';
import { subjectMap, subjectTracks, subjectQuestions, loadMoreQuestions, topicTracks, topicQuestions } from '../data/catalog';
import { useLibrary } from '../store/library';
import { playContext, togglePlay, toggleShuffle, usePlayer } from '../store/player';
import { useUI } from '../store/ui';
import { Page } from '../components/Page';
import { SubjectCover, TopicCover, PlaylistCover } from '../components/Cover';
import { PlayFab } from '../components/Cards';
import { EqBars } from '../components/TrackTable';
import { ProgressBar } from '../components/QuestionBank';
import { SubjectQuestionBank, TopicQuestionBank, SubjectPastPapers } from './PracticePages';
import { playlistMenu, subjectMenu, topicMenu } from '../components/menus';
import { fmtLong, plural, wordsToSeconds } from '../lib/util';
import { NotFound } from './NotFound';

export function SubjectPage() {
  const { id = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const nav = useNavigate();
  const s = subjectMap.get(id);
  const visible = useLibrary((x) => x.visibleSubjects.includes(id));
  const toggleSubject = useLibrary((x) => x.toggleSubject);
  const progress = useLibrary((x) => x.progress);
  const shuffle = usePlayer((x) => x.shuffle);
  const ctxPlaying = usePlayer((x) => x.playing);
  const activeCtx = usePlayer((x) => x.context);
  const openMenu = useUI((x) => x.openMenu);
  const [moreQs, setMoreQs] = useState<Question[]>([]);

  useEffect(() => {
    setMoreQs([]);
    if (s) loadMoreQuestions(s.id).then(setMoreQs);
  }, [s]);

  if (!s) return <NotFound />;
  const tabParam = params.get('tab');
  const tab = tabParam === 'questions' ? 'questions' : tabParam === 'papers' ? 'papers' : 'topics';
  const tracks = subjectTracks(s.id);
  const avail = tracks.filter((t) => t.available);
  const ctx = { kind: 'subject' as const, id: s.id, title: s.short };
  const play = () => playContext(ctx, tracks.map((t) => t.id));
  const questions = subjectQuestions(s.id);
  const playlists = s.topics.flatMap((t) => t.playlists);
  const totalQuestions = questions.length + moreQs.length;

  return (
    <Page color={s.color} title={s.short} play={tracks.length ? { kind: 'subject', id: s.id, onPlay: play } : undefined}>
      <div className="hero" style={{ minHeight: 240 }}>
        <SubjectCover id={s.id} size="100%" />
        <div>
          <div className="kind">
            <BadgeCheck size={22} fill="#4cb3ff" color="#fff" /> IB Diploma · {s.groupName}
          </div>
          <h1 className={s.short.length > 14 ? 'long' : ''}>{s.short}</h1>
          <div className="desc">{s.description ?? s.name}</div>
          <div className="meta">
            {s.topics.length ? (
              <>
                {plural(s.topics.length, 'topic')}
                <span className="dot" />
                {plural(playlists.length, 'subtopic')}
                <span className="dot" />
                {plural(avail.length, 'episode')} ready
                <span className="dot" />
                {totalQuestions} questions
              </>
            ) : (
              'No topics yet'
            )}
          </div>
        </div>
      </div>

      <div className="actionbar">
        {tracks.length > 0 && <PlayFab kind="subject" id={s.id} onPlay={play} />}
        {tracks.length > 0 && (
          <button className={`big-icon ${shuffle ? 'on' : ''}`} onClick={toggleShuffle} aria-label="Shuffle" title="Shuffle">
            <Shuffle size={30} />
          </button>
        )}
        <button className="pill-btn outline" onClick={() => toggleSubject(s.id)}>
          {visible ? 'In your library' : 'Add to library'}
        </button>
        <button className="big-icon" onClick={(e) => openMenu(e, subjectMenu(s.id, nav))} aria-label="More options">
          <MoreHorizontal size={32} />
        </button>
      </div>

      <div className="tabs">
        <button className={`chip ${tab === 'topics' ? 'on' : ''}`} onClick={() => setParams({}, { replace: true })}>
          <Folder size={14} /> Topics · {s.topics.length}
        </button>
        {(s.topics.length > 0 || totalQuestions > 0) && (
          <button className={`chip ${tab === 'questions' ? 'on' : ''}`} onClick={() => setParams({ tab: 'questions' }, { replace: true })}>
            <FileQuestion size={14} /> Question bank · {totalQuestions}
          </button>
        )}
        <button className={`chip ${tab === 'papers' ? 'on' : ''}`} onClick={() => setParams({ tab: 'papers' }, { replace: true })}>
          <FileText size={14} /> Past papers
        </button>
      </div>

      {tab === 'topics' && (
        <>
          {!s.topics.length ? (
            <div className="empty">
              <h2>Nothing here yet</h2>
              <p>
                {s.name} is set up as an empty folder so the library has every IB subject. Add topics and playlists under <code>src/content/{s.id}/</code>, or import
                your own transcripts.
              </p>
              <Link to="/import" className="pill-btn white" style={{ marginTop: 16 }}>
                Import a transcript
              </Link>
            </div>
          ) : (
            <div className="ft">
              <div className="ft-head">
                <div style={{ textAlign: 'right' }}>#</div>
                <div>Topic folder</div>
                <div>Subtopics</div>
                <div>Question bank</div>
                <div>Listening</div>
                <div />
              </div>
              {s.topics.map((t, i) => {
                const tTracks = topicTracks(t.id);
                const tAvail = tTracks.filter((x) => x.available);
                const tDone = tAvail.filter((x) => progress[x.id]?.done).length;
                const tDur = tAvail.reduce((a, x) => a + wordsToSeconds(x.words), 0);
                const tMoreCount = moreQs.filter((q) => q.topic === t.id).length;
                const tQCount = topicQuestions(t.id).length + tMoreCount;
                const isCur = activeCtx?.kind === 'topic' && activeCtx.id === t.id;
                const startTopic = () => {
                  if (isCur) togglePlay();
                  else playContext({ kind: 'topic', id: t.id, title: t.name }, tTracks.map((x) => x.id));
                };
                return (
                  <div
                    key={t.id}
                    className={`ft-row ${isCur ? 'current' : ''}`}
                    onClick={() => nav(`/topic/${t.id}`)}
                    onContextMenu={(e) => openMenu(e, topicMenu(t.id, nav))}
                  >
                    <div className="num">
                      <span className="n">{isCur && ctxPlaying ? <EqBars /> : i + 1}</span>
                      <button
                        className="play"
                        aria-label={`Play ${t.name}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          startTopic();
                        }}
                      >
                        {isCur && ctxPlaying ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}
                      </button>
                    </div>
                    <div className="ft-main">
                      <div className="ft-thumb">
                        <TopicCover id={t.id} size={48} />
                        <span className="ft-folder-badge" title="Topic folder">
                          <Folder size={11} />
                        </span>
                      </div>
                      <div className="ft-text">
                        <div className="ft-title-row">
                          {t.code && <span className="ft-code">{t.code}</span>}
                          <span className="ft-title">{t.name}</span>
                        </div>
                        {t.description && <div className="ft-desc">{t.description}</div>}
                        <div className="ft-mobile-sub">
                          <span>{plural(t.playlists.length, 'subtopic')}</span>
                          <span>·</span>
                          <span>{plural(tQCount, 'question')}</span>
                          <span>·</span>
                          <span>{plural(tAvail.length, 'episode')}</span>
                        </div>
                      </div>
                    </div>
                    <div className="ft-col-meta">
                      <b>{plural(t.playlists.length, 'subtopic')}</b>
                      <div className="muted small">
                        {plural(tTracks.length, 'episode')}
                        {tDur > 0 ? ` · ${fmtLong(tDur)}` : ''}
                      </div>
                    </div>
                    <div className="ft-col-q">
                      <b>{plural(tQCount, 'question')}</b>
                      <div className="muted small">{tMoreCount > 0 ? `${tMoreCount} extended` : 'Topic bank'}</div>
                    </div>
                    <div className="ft-col-prog">
                      <span className="small">
                        {tDone > 0 ? `${tDone} / ${tAvail.length} played` : `${tAvail.length} / ${tTracks.length} ready`}
                      </span>
                      <span className="progress-mini">
                        <div style={{ width: `${tAvail.length ? (tDone / tAvail.length) * 100 : 0}%` }} />
                      </span>
                    </div>
                    <div className="ft-go">
                      <ChevronRight size={18} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {tab === 'questions' && <SubjectQuestionBank subject={s} initialTopic={params.get('topic')} />}
      {tab === 'papers' && <SubjectPastPapers subject={s} />}
    </Page>
  );
}

export function TopicPage() {
  const { id = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const nav = useNavigate();
  const shuffle = usePlayer((x) => x.shuffle);
  const ctxPlaying = usePlayer((x) => x.playing);
  const activeCtx = usePlayer((x) => x.context);
  const progress = useLibrary((x) => x.progress);
  const openMenu = useUI((x) => x.openMenu);
  const t = [...subjectMap.values()].flatMap((s) => s.topics).find((x) => x.id === id);
  const [topicMoreCount, setTopicMoreCount] = useState(0);

  useEffect(() => {
    setTopicMoreCount(0);
    if (t) loadMoreQuestions(t.subjectId).then((qs) => setTopicMoreCount(qs.filter((q) => q.topic === t.id).length));
  }, [t]);

  if (!t) return <NotFound />;
  const s = subjectMap.get(t.subjectId)!;
  const topicIndex = s.topics.findIndex((x) => x.id === t.id) + 1;
  const tab = params.get('tab') === 'questions' ? 'questions' : 'subtopics';
  const tracks = topicTracks(t.id);
  const avail = tracks.filter((x) => x.available);
  const ctx = { kind: 'topic' as const, id: t.id, title: t.name };
  const play = () => playContext(ctx, tracks.map((x) => x.id));
  const subtopicQs = topicQuestions(t.id);
  const totalTopicQs = subtopicQs.length + topicMoreCount;

  return (
    <Page color={t.color} title={`${t.code}: ${t.name}`} play={{ kind: 'topic', id: t.id, onPlay: play }}>
      <div className="pad breadcrumb">
        <Link to={`/subject/${s.id}`}>{s.short}</Link>
        <span className="sep">/</span>
        <span>
          {topicIndex > 0 ? `${topicIndex}. ` : ''}
          {t.code ? `${t.code}: ` : ''}
          {t.name}
        </span>
      </div>
      <div className="hero">
        <TopicCover id={t.id} size="100%" />
        <div>
          <div className="kind">
            Topic {topicIndex > 0 ? `#${topicIndex}` : ''} · {t.code}
          </div>
          <h1 className={t.name.length > 18 ? 'long' : ''}>{t.name}</h1>
          {t.description && <div className="desc">{t.description}</div>}
          <div className="meta">
            <b>
              <Link to={`/subject/${s.id}`}>{s.short}</Link>
            </b>
            <span className="dot" />
            {plural(t.playlists.length, 'subtopic')}
            <span className="dot" />
            {plural(avail.length, 'episode')} ready
            <span className="dot" />
            {plural(totalTopicQs, 'question')}
          </div>
        </div>
      </div>

      <div className="actionbar">
        <PlayFab kind="topic" id={t.id} onPlay={play} />
        <button className={`big-icon ${shuffle ? 'on' : ''}`} onClick={toggleShuffle} aria-label="Shuffle" title="Shuffle">
          <Shuffle size={30} />
        </button>
        <button className="big-icon" onClick={(e) => openMenu(e, topicMenu(t.id, nav))} aria-label="More options">
          <MoreHorizontal size={32} />
        </button>
        <span className="grow" />
        {subtopicQs.length > 0 && <ProgressBar questions={subtopicQs} />}
      </div>

      <div className="tabs">
        <button className={`chip ${tab === 'subtopics' ? 'on' : ''}`} onClick={() => setParams({}, { replace: true })}>
          <ListMusic size={14} /> Subtopics · {t.playlists.length}
        </button>
        <button className={`chip ${tab === 'questions' ? 'on' : ''}`} onClick={() => setParams({ tab: 'questions' }, { replace: true })}>
          <FileQuestion size={14} /> Topic question bank · {totalTopicQs}
        </button>
      </div>

      {tab === 'subtopics' ? (
        !t.playlists.length ? (
          <div className="empty">No subtopics in this topic yet.</div>
        ) : (
          <div className="ft">
            <div className="ft-head">
              <div style={{ textAlign: 'right' }}>#</div>
              <div>Subtopic playlist</div>
              <div>Episodes</div>
              <div>Mini bank</div>
              <div>Listening</div>
              <div />
            </div>
            {t.playlists.map((p, i) => {
              const pAvail = p.tracks.filter((x) => x.available);
              const pDone = pAvail.filter((x) => progress[x.id]?.done).length;
              const pDur = pAvail.reduce((a, x) => a + wordsToSeconds(x.words), 0);
              const isCur = activeCtx?.kind === 'playlist' && activeCtx.id === p.id;
              const startPlaylist = () => {
                if (isCur) togglePlay();
                else playContext({ kind: 'playlist', id: p.id, title: p.title }, p.tracks.map((x) => x.id));
              };
              return (
                <div
                  key={p.id}
                  className={`ft-row ${isCur ? 'current' : ''}`}
                  onClick={() => nav(`/playlist/${p.id}`)}
                  onContextMenu={(e) => openMenu(e, playlistMenu(p.id, nav))}
                >
                  <div className="num">
                    <span className="n">{isCur && ctxPlaying ? <EqBars /> : i + 1}</span>
                    <button
                      className="play"
                      aria-label={`Play ${p.title}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        startPlaylist();
                      }}
                    >
                      {isCur && ctxPlaying ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}
                    </button>
                  </div>
                  <div className="ft-main">
                    <div className="ft-thumb">
                      <PlaylistCover id={p.id} size={48} />
                    </div>
                    <div className="ft-text">
                      <div className="ft-title-row">
                        {p.syllabus && <span className="ft-code">{p.syllabus}</span>}
                        {p.level === 'AHL' && <span className="badge-ahl">HL only</span>}
                        <span className="ft-title">{p.title}</span>
                      </div>
                      {p.description && <div className="ft-desc">{p.description}</div>}
                      <div className="ft-mobile-sub">
                        <span>{plural(p.tracks.length, 'episode')}</span>
                        <span>·</span>
                        <span>{plural(p.questions.length, 'question')}</span>
                        {pDur > 0 && (
                          <>
                            <span>·</span>
                            <span>{fmtLong(pDur)}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="ft-col-meta">
                    <b>{plural(p.tracks.length, 'episode')}</b>
                    <div className="muted small">{pDur > 0 ? `about ${fmtLong(pDur)}` : 'Transcripts pending'}</div>
                  </div>
                  <div className="ft-col-q">
                    <b>{plural(p.questions.length, 'question')}</b>
                    <div className="muted small">Subtopic bank</div>
                  </div>
                  <div className="ft-col-prog">
                    <span className="small">
                      {pDone > 0 ? `${pDone} / ${pAvail.length} played` : `${pAvail.length} / ${p.tracks.length} ready`}
                    </span>
                    <span className="progress-mini">
                      <div style={{ width: `${pAvail.length ? (pDone / pAvail.length) * 100 : 0}%` }} />
                    </span>
                  </div>
                  <div className="ft-go">
                    <ChevronRight size={18} />
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : (
        <TopicQuestionBank topic={t} />
      )}
    </Page>
  );
}
