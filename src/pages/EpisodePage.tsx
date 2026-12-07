import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Heart, MoreHorizontal, Check, FileQuestion, Upload } from 'lucide-react';
import { playlistMap, subjectMap, topicMap, loadBuiltinTranscript } from '../data/catalog';
import { parseTranscript } from '../data/transcript';
import { getTrack, useImports } from '../store/imports';
import { useLibrary } from '../store/library';
import { usePlayer, playContext, togglePlay, seekToLine } from '../store/player';
import { useUI } from '../store/ui';
import { Page } from '../components/Page';
import { PlaylistCover, Cover } from '../components/Cover';
import { trackMenu } from '../components/menus';
import { fmtTime, wordsToSeconds } from '../lib/util';
import { NotFound } from './NotFound';
import { Pause, Play } from 'lucide-react';
import type { LyricLine } from '../types';

/** Podcast-episode style page: description, play, and the full transcript to read. */
export function EpisodePage() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const overrides = useImports((s) => s.overrides);
  const t = getTrack(id);
  const liked = useLibrary((s) => !!s.liked[id]);
  const progress = useLibrary((s) => s.progress[id]);
  const toggleLike = useLibrary((s) => s.toggleLike);
  const isCur = usePlayer((s) => s.currentId === id);
  const playing = usePlayer((s) => s.playing);
  const active = usePlayer((s) => (s.currentId === id ? s.active : -1));
  const openMenu = useUI((s) => s.openMenu);
  const [lines, setLines] = useState<LyricLine[] | null>(null);

  useEffect(() => {
    let off = false;
    setLines(null);
    const o = useImports.getState().overrides[id]?.transcript ?? useImports.getState().tracks[id]?.transcript;
    (o ? Promise.resolve(o) : loadBuiltinTranscript(id)).then((txt) => !off && setLines(txt ? parseTranscript(txt).lines : []));
    return () => {
      off = true;
    };
  }, [id, overrides]);

  if (!t) return <NotFound />;
  const pl = playlistMap.get(t.playlistId);
  const subj = subjectMap.get(t.subjectId);
  const topic = topicMap.get(t.topicId);
  const play = () => {
    if (isCur) togglePlay();
    else if (pl) playContext({ kind: 'playlist', id: pl.id, title: pl.title }, pl.tracks.map((x) => x.id), id);
    else playContext({ kind: 'track', id, title: t.title }, [id]);
  };
  const dur = progress?.dur || wordsToSeconds(t.words);

  return (
    <Page color={pl?.color ?? '#555'} title={t.title}>
      {pl && (
        <div className="pad back-row">
          <Link to={`/playlist/${pl.id}`} className="back-btn">
            <ArrowLeft size={15} /> Back to {pl.title}
          </Link>
        </div>
      )}
      <div className="hero">
        {pl ? <PlaylistCover id={pl.id} size={172} /> : <Cover size={172} color="#555" glyph="♪" />}
        <div>
          <div className="kind">Episode {t.number ? `${t.number}` : ''}</div>
          <h1 className="long">{t.title}</h1>
          <div className="meta">
            {pl && (
              <b>
                <Link to={`/playlist/${pl.id}`}>{pl.title}</Link>
              </b>
            )}
            {subj && (
              <>
                <span className="dot" />
                <Link to={`/subject/${subj.id}`}>{subj.short}</Link>
              </>
            )}
            {topic && (
              <>
                <span className="dot" />
                {topic.code}
              </>
            )}
            <span className="dot" />
            {t.available ? fmtTime(dur) : 'Coming soon'}
          </div>
        </div>
      </div>
      <div className="actionbar">
        <button className="play-fab" onClick={play} disabled={!t.available} aria-label="Play" style={{ opacity: t.available ? 1 : 0.4 }}>
          {isCur && playing ? <Pause size={24} fill="currentColor" strokeWidth={0} /> : <Play size={24} fill="currentColor" strokeWidth={0} style={{ marginLeft: 2 }} />}
        </button>
        <button className={`big-icon ${liked ? 'on' : ''}`} onClick={() => toggleLike(id)} aria-label="Like">
          <Heart size={30} fill={liked ? 'currentColor' : 'none'} />
        </button>
        {progress?.done && (
          <span className="row" style={{ color: 'var(--accent)', fontWeight: 700 }}>
            <Check size={18} /> Played
          </span>
        )}
        <button className="big-icon" onClick={(e) => openMenu(e, trackMenu(id, nav))} aria-label="More">
          <MoreHorizontal size={30} />
        </button>
        <span className="grow" />
        {pl && (
          <Link className="pill-btn outline" to={`/playlist/${pl.id}?tab=questions`}>
            <FileQuestion size={16} /> Practice questions
          </Link>
        )}
        {!t.imported && (
          <Link className="pill-btn outline" to={`/import?track=${id}`}>
            <Upload size={16} /> Replace transcript / add audio
          </Link>
        )}
      </div>
      <div className="pad" style={{ maxWidth: 900 }}>
        {t.description && (
          <>
            <h2 style={{ fontSize: 24, margin: '0 0 8px' }}>Episode description</h2>
            <p className="muted" style={{ fontSize: 16, marginTop: 0 }}>
              {t.description}
            </p>
          </>
        )}
        <h2 style={{ fontSize: 24, margin: '32px 0 16px' }}>Transcript</h2>
        {lines === null && <p className="muted">Loading…</p>}
        {lines && !lines.length && (
          <div className="card-box">
            <h3>No transcript yet</h3>
            <p>This episode is planned. Paste a transcript (NotebookLM, lecture notes, SRT/VTT/LRC) to make it playable.</p>
            <Link className="pill-btn white" to={`/import?track=${id}`}>
              Add transcript
            </Link>
          </div>
        )}
        <div style={{ fontSize: 17, lineHeight: 1.7, paddingBottom: 64 }}>
          {lines?.map((l, i) => (
            <span key={i}>
              {l.turn && i > 0 && <br />}
              {l.turn && i > 0 && <br />}
              {l.speaker && l.turn && <b style={{ color: 'var(--accent)', letterSpacing: '.06em', fontSize: 13, textTransform: 'uppercase' }}>{l.speaker} </b>}
              <span
                onClick={() => (isCur ? seekToLine(i) : null)}
                style={{ color: i === active ? '#fff' : i < active ? '#ddd' : 'var(--sub)', background: i === active ? 'rgba(255,138,31,.18)' : undefined, borderRadius: 3, cursor: isCur ? 'pointer' : 'auto' }}
              >
                {l.text}{' '}
              </span>
            </span>
          ))}
        </div>
      </div>
    </Page>
  );
}
