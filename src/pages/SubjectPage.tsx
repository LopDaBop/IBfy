import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { MoreHorizontal, Shuffle, BadgeCheck, FileQuestion, FileText } from 'lucide-react';
import { subjectMap, subjectTracks, subjectQuestions, moreBankFileCount, loadMoreQuestions, topicTracks } from '../data/catalog';
import { useLibrary } from '../store/library';
import { playContext, toggleShuffle, usePlayer } from '../store/player';
import { useUI } from '../store/ui';
import { Page } from '../components/Page';
import { SubjectCover, TopicCover, PlaylistCover, Cover } from '../components/Cover';
import { Card, PlayFab, Shelf } from '../components/Cards';
import { TrackTable } from '../components/TrackTable';
import { subjectMenu } from '../components/menus';
import { darken, plural } from '../lib/util';
import { NotFound } from './NotFound';

export function SubjectPage() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const s = subjectMap.get(id);
  const visible = useLibrary((x) => x.visibleSubjects.includes(id));
  const toggleSubject = useLibrary((x) => x.toggleSubject);
  const progress = useLibrary((x) => x.progress);
  const shuffle = usePlayer((x) => x.shuffle);
  const openMenu = useUI((x) => x.openMenu);
  const [moreCount, setMoreCount] = useState(0);
  useEffect(() => {
    if (s) loadMoreQuestions(s.id).then((q) => setMoreCount(q.length));
  }, [s]);
  if (!s) return <NotFound />;
  const tracks = subjectTracks(s.id);
  const avail = tracks.filter((t) => t.available);
  const ctx = { kind: 'subject' as const, id: s.id, title: s.short };
  const play = () => playContext(ctx, tracks.map((t) => t.id), undefined, { shuffle: true });
  // "Popular": in-progress first, then the first episode of each playlist
  const popular = [
    ...avail.filter((t) => progress[t.id] && !progress[t.id].done).sort((a, b) => progress[b.id].at - progress[a.id].at),
    ...s.topics.flatMap((t) => t.playlists.map((p) => p.tracks.find((x) => x.available)).filter(Boolean) as typeof avail),
  ]
    .filter((t, i, arr) => arr.findIndex((x) => x.id === t.id) === i)
    .slice(0, 5);
  const questions = subjectQuestions(s.id);
  const playlists = s.topics.flatMap((t) => t.playlists);

  return (
    <Page color={s.color} title={s.short} play={{ kind: 'subject', id: s.id, onPlay: play }}>
      <div className="hero" style={{ minHeight: 320 }}>
        <SubjectCover id={s.id} size={232} />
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
                {plural(playlists.length, 'playlist')}
                <span className="dot" />
                {plural(avail.length, 'episode')} ready
                <span className="dot" />
                {questions.length + moreCount} questions
              </>
            ) : (
              'No playlists yet'
            )}
          </div>
        </div>
      </div>
      <div className="actionbar">
        {tracks.length > 0 && <PlayFab kind="subject" id={s.id} onPlay={play} />}
        {tracks.length > 0 && (
          <button className={`big-icon ${shuffle ? 'on' : ''}`} onClick={toggleShuffle} aria-label="Shuffle">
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

      {!s.topics.length && (
        <div className="empty">
          <h2>Nothing here yet</h2>
          <p>
            {s.name} is set up as an empty folder so the library has every IB subject. Add playlists under <code>src/content/{s.id}/</code>, or import your own
            transcripts.
          </p>
          <Link to="/import" className="pill-btn white" style={{ marginTop: 16 }}>
            Import a transcript
          </Link>
        </div>
      )}

      {popular.length > 0 && (
        <section className="section">
          <div className="section-head">
            <h2>Popular</h2>
          </div>
          <TrackTable tracks={popular} context={{ kind: 'subject', id: s.id + ':popular', title: s.short }} showArt />
        </section>
      )}

      {s.topics.length > 0 && (
        <Shelf title="Topics" grid>
          {s.topics.map((t) => (
            <Card
              key={t.id}
              to={`/topic/${t.id}`}
              art={<TopicCover id={t.id} size="100%" />}
              title={t.name}
              subtitle={`${t.code} · ${plural(t.playlists.length, 'playlist')}`}
              kind="topic"
              id={t.id}
              onPlay={() => playContext({ kind: 'topic', id: t.id, title: t.name }, topicTracks(t.id).map((x) => x.id))}
            />
          ))}
        </Shelf>
      )}

      {s.topics.length > 0 && (
        <Shelf title="Practice">
          <Card
            to={`/subject/${s.id}/more`}
            art={<Cover size="100%" color={s.color} title="Question Bank" code={s.short} glyph="?" background={`linear-gradient(135deg, ${darken(s.color, 0.1)}, #111)`} />}
            title="Question bank"
            subtitle={`${questions.length + moreCount} questions, easy to exam-hard`}
          />
          <Card
            to={`/subject/${s.id}/papers`}
            art={<Cover size="100%" color={s.color} title="Past Papers" code={s.short} glyph="P1" background={`linear-gradient(135deg, #333, ${darken(s.color, 0.3)})`} />}
            title="Past papers"
            subtitle="Every session, newest first"
          />
          <Card
            to={`/import?tab=questions&subject=${s.id}`}
            art={<Cover size="100%" color="#444" title="Import Questions" code={s.short} glyph="+" />}
            title="Add your own questions"
            subtitle="Import a question bank (JSON, YAML or CSV)"
          />
        </Shelf>
      )}

      {s.topics.map((t) => (
        <Shelf key={t.id} title={`${t.code}: ${t.name}`} to={`/topic/${t.id}`}>
          {t.playlists.slice(0, 8).map((p) => (
            <Card
              key={p.id}
              to={`/playlist/${p.id}`}
              art={<PlaylistCover id={p.id} size="100%" />}
              title={p.title}
              subtitle={p.description}
              kind="playlist"
              id={p.id}
              onPlay={() => playContext({ kind: 'playlist', id: p.id, title: p.title }, p.tracks.map((x) => x.id))}
            />
          ))}
        </Shelf>
      ))}
    </Page>
  );
}

export function TopicPage() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const shuffle = usePlayer((x) => x.shuffle);
  const t = [...subjectMap.values()].flatMap((s) => s.topics).find((x) => x.id === id);
  if (!t) return <NotFound />;
  const s = subjectMap.get(t.subjectId)!;
  const tracks = topicTracks(t.id);
  const ctx = { kind: 'topic' as const, id: t.id, title: t.name };
  const play = () => playContext(ctx, tracks.map((x) => x.id));
  const qn = t.playlists.reduce((a, p) => a + p.questions.length, 0);
  return (
    <Page color={t.color} title={t.name} play={{ kind: 'topic', id: t.id, onPlay: play }}>
      <div className="hero">
        <TopicCover id={t.id} size={232} />
        <div>
          <div className="kind">Topic folder</div>
          <h1 className={t.name.length > 18 ? 'long' : ''}>{t.name}</h1>
          {t.description && <div className="desc">{t.description}</div>}
          <div className="meta">
            <b>
              <Link to={`/subject/${s.id}`}>{s.short}</Link>
            </b>
            <span className="dot" />
            {t.code}
            <span className="dot" />
            {plural(t.playlists.length, 'playlist')}
            <span className="dot" />
            {plural(tracks.length, 'episode')}
            <span className="dot" />
            {plural(qn, 'question')}
          </div>
        </div>
      </div>
      <div className="actionbar">
        <PlayFab kind="topic" id={t.id} onPlay={play} />
        <button className={`big-icon ${shuffle ? 'on' : ''}`} onClick={toggleShuffle} aria-label="Shuffle">
          <Shuffle size={30} />
        </button>
        <Link className="pill-btn outline" to={`/subject/${s.id}/more?topic=${t.id}`}>
          <FileQuestion size={16} /> Topic question bank
        </Link>
        <Link className="pill-btn outline" to={`/subject/${s.id}/papers`}>
          <FileText size={16} /> Past papers
        </Link>
      </div>
      <Shelf title="Playlists" grid>
        {t.playlists.map((p) => (
          <Card
            key={p.id}
            to={`/playlist/${p.id}`}
            art={<PlaylistCover id={p.id} size="100%" />}
            title={p.title}
            subtitle={`${p.syllabus ?? ''}${p.syllabus ? ' · ' : ''}${plural(p.tracks.length, 'episode')} · ${plural(p.questions.length, 'question')}`}
            kind="playlist"
            id={p.id}
            onPlay={() => playContext({ kind: 'playlist', id: p.id, title: p.title }, p.tracks.map((x) => x.id))}
          />
        ))}
      </Shelf>
      {!t.playlists.length && <div className="empty">No playlists in this topic yet.</div>}
    </Page>
  );
}
