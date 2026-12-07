import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { MoreHorizontal, Shuffle, PlusCircle, CheckCircle2, ListMusic, FileQuestion, Pencil } from 'lucide-react';
import { playlistMap, subjectMap, topicMap } from '../data/catalog';
import { useLibrary } from '../store/library';
import { CREATOR_USERNAME, useAuth } from '../store/auth';
import { usePlayer, playContext, toggleShuffle } from '../store/player';
import { useUI } from '../store/ui';
import { Page } from '../components/Page';
import { PlaylistCover, openEditCoverModal } from '../components/Cover';
import { PlayFab } from '../components/Cards';
import { TrackTable } from '../components/TrackTable';
import { QuestionBank, ProgressBar } from '../components/QuestionBank';
import { playlistMenu } from '../components/menus';
import { fmtLong, plural, wordsToSeconds } from '../lib/util';
import { NotFound } from './NotFound';

export function PlaylistPage() {
  const { id = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const nav = useNavigate();
  const p = playlistMap.get(id);
  const saved = useLibrary((s) => !!s.savedPlaylists[id]);
  const toggleSave = useLibrary((s) => s.toggleSavePlaylist);
  const customCover = useLibrary((s) => s.customCovers[`playlist:${id}`]);
  const shuffle = usePlayer((s) => s.shuffle);
  const openMenu = useUI((s) => s.openMenu);
  const creator = useAuth((a) => a.profiles[CREATOR_USERNAME]);
  if (!p) return <NotFound />;
  const subj = subjectMap.get(p.subjectId)!;
  const topic = topicMap.get(p.topic)!;
  const topicIndex = subj.topics.findIndex((x) => x.id === topic.id) + 1;
  const subtopicIndex = topic.playlists.findIndex((x) => x.id === p.id) + 1;
  const tab = params.get('tab') === 'questions' ? 'questions' : 'episodes';
  const ids = p.tracks.map((t) => t.id);
  const available = p.tracks.filter((t) => t.available);
  const total = available.reduce((a, t) => a + wordsToSeconds(t.words), 0);
  const ctx = { kind: 'playlist' as const, id: p.id, title: p.title };
  const play = () => playContext(ctx, ids);

  return (
    <Page color={p.color} title={p.title} play={{ kind: 'playlist', id: p.id, onPlay: play }}>
      <div className="pad breadcrumb">
        <Link to={`/subject/${subj.id}`}>{subj.short}</Link>
        <span className="sep">/</span>
        <Link to={`/topic/${topic.id}`}>
          {topicIndex > 0 ? `${topicIndex}. ` : ''}
          {topic.code ? `${topic.code}: ` : ''}
          {topic.name}
        </Link>
        <span className="sep">/</span>
        <span>
          {subtopicIndex > 0 ? `${subtopicIndex}. ` : ''}
          {p.title}
        </span>
      </div>
      <div className="hero">
        <PlaylistCover id={p.id} size={172} editable />
        <div style={{ minWidth: 0 }}>
          <div className="kind">
            Subtopic Playlist {subtopicIndex > 0 ? `#${subtopicIndex}` : ''} {p.level === 'AHL' && <span className="badge-ahl">HL only</span>}
          </div>
          <h1 className={p.title.length > 22 ? 'long' : ''}>{p.title}</h1>
          {p.description && <div className="desc">{p.description}</div>}
          <div className="meta">
            <Link to={`/u/${CREATOR_USERNAME}`} className="creator-link">
              {creator?.displayName ?? 'YaBoiPolygon'}
            </Link>
            <span className="dot" />
            <b>
              <Link to={`/subject/${subj.id}`}>{subj.short}</Link>
            </b>
            <span className="dot" />
            <Link to={`/topic/${topic.id}`}>
              {topic.code}: {topic.name}
            </Link>
            {p.syllabus && (
              <>
                <span className="dot" />
                {p.syllabus}
              </>
            )}
            <span className="dot" />
            {plural(p.tracks.length, 'episode')}
            {total > 0 && `, about ${fmtLong(total)}`}
            {p.questions.length > 0 && (
              <>
                <span className="dot" />
                {plural(p.questions.length, 'question')}
              </>
            )}
          </div>
        </div>
      </div>
      <div className="actionbar">
        <PlayFab kind="playlist" id={p.id} onPlay={play} />
        <button className={`big-icon ${shuffle ? 'on' : ''}`} onClick={toggleShuffle} aria-label="Shuffle" title="Shuffle">
          <Shuffle size={30} />
        </button>
        <button className={`big-icon ${saved ? 'on' : ''}`} onClick={() => toggleSave(p.id)} aria-label="Pin to Your Library" title={saved ? 'Unpin from Your Library' : 'Pin to Your Library'}>
          {saved ? <CheckCircle2 size={32} /> : <PlusCircle size={32} />}
        </button>
        <button className="pill-btn ghost" onClick={() => openEditCoverModal(`playlist:${p.id}`, p.title, customCover)}>
          <Pencil size={14} /> Edit image
        </button>
        <button className="big-icon" onClick={(e) => openMenu(e, playlistMenu(p.id, nav))} aria-label="More options">
          <MoreHorizontal size={32} />
        </button>
        <span className="grow" />
        {p.questions.length > 0 && <ProgressBar questions={p.questions} />}
      </div>
      <div className="tabs">
        <button className={`chip ${tab === 'episodes' ? 'on' : ''}`} onClick={() => setParams({}, { replace: true })}>
          <ListMusic size={14} /> Episodes · {p.tracks.length}
        </button>
        {p.questions.length > 0 && (
          <button className={`chip ${tab === 'questions' ? 'on' : ''}`} onClick={() => setParams({ tab: 'questions' }, { replace: true })}>
            <FileQuestion size={14} /> Mini question bank · {p.questions.length}
          </button>
        )}
      </div>
      {tab === 'episodes' ? (
        <>
          <TrackTable tracks={p.tracks} context={ctx} />
          {available.length < p.tracks.length && (
            <p className="pad muted small" style={{ marginTop: -8, marginBottom: 32 }}>
              Greyed-out episodes are planned but don't have a transcript yet. Add one from <Link to="/import" style={{ textDecoration: 'underline' }}>Import</Link> and it plays right away.
            </p>
          )}
        </>
      ) : (
        <QuestionBank questions={p.questions} emptyText="This subtopic doesn't have questions yet." />
      )}
    </Page>
  );
}
