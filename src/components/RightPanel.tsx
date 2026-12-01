import { useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MoreHorizontal, X, Heart, FileQuestion } from 'lucide-react';
import { usePlayer, playFromQueue, jumpTo, clearQueue, seekToLine, removeFromQueue } from '../store/player';
import { useLibrary } from '../store/library';
import { getTrack } from '../store/imports';
import { playlistMap, subjectMap, topicMap } from '../data/catalog';
import { useUI } from '../store/ui';
import { PlaylistCover, Cover } from './Cover';
import { EqBars } from './TrackTable';
import { trackMenu } from './menus';
import { lyricBg } from '../lib/util';

function QueueRow({ id, current, onClick, onRemove }: { id: string; current?: boolean; onClick?: () => void; onRemove?: () => void }) {
  const nav = useNavigate();
  const openMenu = useUI((s) => s.openMenu);
  const playing = usePlayer((s) => s.playing);
  const t = getTrack(id);
  if (!t) return null;
  const pl = playlistMap.get(t.playlistId);
  return (
    <div className="queue-item" onClick={onClick} onContextMenu={(e) => openMenu(e, trackMenu(id, nav))}>
      {pl ? <PlaylistCover id={pl.id} size={48} /> : <Cover size={48} color="#555" glyph="♪" />}
      <div className="meta">
        <div className={`q1 ${current ? 'on' : ''}`}>{t.title}</div>
        <div className="q2">{pl?.title ?? 'Imported'}</div>
      </div>
      {current && playing && <EqBars />}
      {onRemove && (
        <button
          className="icon-btn"
          aria-label="Remove from queue"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
        >
          <X size={16} />
        </button>
      )}
    </div>
  );
}

function Queue() {
  const s = usePlayer();
  const upcoming = s.order.slice(s.index + 1).filter((id) => getTrack(id)?.available);
  return (
    <div className="rp-body scroll">
      {s.currentId && (
        <>
          <div className="queue-h">Now playing</div>
          <QueueRow id={s.currentId} current />
        </>
      )}
      {s.manual.length > 0 && (
        <>
          <div className="queue-h">
            Next in queue <button onClick={clearQueue}>Clear queue</button>
          </div>
          {s.manual.map((id, i) => (
            <QueueRow key={id + i} id={id} onClick={() => playFromQueue(i)} onRemove={() => removeFromQueue(i)} />
          ))}
        </>
      )}
      {upcoming.length > 0 && (
        <>
          <div className="queue-h">Next from: {s.context?.title}</div>
          {upcoming.slice(0, 50).map((id) => (
            <QueueRow key={id} id={id} onClick={() => jumpTo(s.order.indexOf(id))} />
          ))}
        </>
      )}
      {!s.currentId && <div className="muted" style={{ padding: 16 }}>Your queue is empty. Play a playlist to fill it.</div>}
    </div>
  );
}

function LyricsPreview({ color }: { color: string }) {
  const nav = useNavigate();
  const lines = usePlayer((s) => s.lines);
  const active = usePlayer((s) => s.active);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current?.querySelector('.on') as HTMLElement | null;
    if (el && box.current) box.current.scrollTo({ top: el.offsetTop - box.current.offsetTop - 40, behavior: 'smooth' });
  }, [active]);
  if (!lines.length) return null;
  return (
    <div className="rp-lyrics" style={{ background: color }} onClick={() => nav('/lyrics')}>
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
        <b>Lyrics</b>
        <span className="pill-btn dark" style={{ height: 28, fontSize: 12 }}>
          Show lyrics
        </span>
      </div>
      <div ref={box} style={{ maxHeight: 180, overflow: 'hidden', position: 'relative' }}>
        {lines.map((l, i) => (
          <div
            key={i}
            className={`l ${i === active ? 'on' : i < active ? 'past' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              seekToLine(i);
            }}
          >
            {l.text}
          </div>
        ))}
      </div>
    </div>
  );
}

function NowPlaying() {
  const nav = useNavigate();
  const openMenu = useUI((s) => s.openMenu);
  const currentId = usePlayer((s) => s.currentId);
  const manual = usePlayer((s) => s.manual);
  const order = usePlayer((s) => s.order);
  const index = usePlayer((s) => s.index);
  const liked = useLibrary((s) => s.liked);
  const toggleLike = useLibrary((s) => s.toggleLike);
  const t = currentId ? getTrack(currentId) : undefined;
  if (!t)
    return (
      <div className="rp-body">
        <div className="empty">
          <h2 style={{ fontSize: 22 }}>Nothing playing</h2>
          <p>Pick a playlist and press play. The transcript shows up here as lyrics.</p>
        </div>
      </div>
    );
  const pl = playlistMap.get(t.playlistId);
  const subj = subjectMap.get(t.subjectId);
  const topic = topicMap.get(t.topicId);
  const color = lyricBg(pl?.color ?? '#555');
  const nextId = manual[0] ?? order.slice(index + 1).find((id) => getTrack(id)?.available);
  return (
    <div className="rp-body scroll">
      <div style={{ marginTop: 8 }}>{pl ? <PlaylistCover id={pl.id} size="100%" /> : <Cover size="100%" color="#555" glyph="♪" />}</div>
      <div className="row" style={{ marginTop: 16, alignItems: 'flex-start' }}>
        <div className="grow" style={{ minWidth: 0 }}>
          <Link to={`/episode/${t.id}`} style={{ fontSize: 24, fontWeight: 800, display: 'block', lineHeight: 1.2 }}>
            {t.title}
          </Link>
          <div className="muted" style={{ marginTop: 4 }}>
            {pl ? <Link to={`/playlist/${pl.id}`}>{pl.title}</Link> : 'Imported'}
          </div>
        </div>
        <button className={`icon-btn ${liked[t.id] ? 'on nodot' : ''}`} onClick={() => toggleLike(t.id)} aria-label="Like">
          <Heart size={20} fill={liked[t.id] ? 'currentColor' : 'none'} />
        </button>
      </div>
      <LyricsPreview color={color} />
      {pl && pl.questions.length > 0 && (
        <div className="rp-card">
          <div className="rp-card-h">
            Practice this
            <FileQuestion size={18} />
          </div>
          <div className="rp-card-b">
            <p style={{ margin: '0 0 12px' }}>
              {pl.questions.length} questions on {pl.title}, from easy to exam-hard, with full worked solutions.
            </p>
            <button className="pill-btn outline" onClick={() => nav(`/playlist/${pl.id}?tab=questions`)}>
              Open question bank
            </button>
          </div>
        </div>
      )}
      {subj && (
        <div className="rp-card">
          <div className="rp-card-h">About the subject</div>
          <div className="rp-card-b">
            <Link to={`/subject/${subj.id}`} style={{ color: '#fff', fontWeight: 700, fontSize: 16 }}>
              {subj.name}
            </Link>
            {topic && (
              <p style={{ margin: '6px 0 0' }}>
                {topic.code}: {topic.name}
                {pl?.syllabus ? ` · ${pl.syllabus}` : ''}
              </p>
            )}
            {t.description && <p style={{ margin: '8px 0 0' }}>{t.description}</p>}
          </div>
        </div>
      )}
      {nextId && (
        <div className="rp-card">
          <div className="rp-card-h">
            Next in queue
            <button className="small muted" onClick={() => useLibrary.getState().set({ rightPanel: 'queue' })}>
              Open queue
            </button>
          </div>
          <div style={{ padding: '4px 8px 8px' }}>
            <QueueRow id={nextId} />
          </div>
        </div>
      )}
    </div>
  );
}

export function RightPanel() {
  const panel = useLibrary((s) => s.rightPanel);
  const set = useLibrary((s) => s.set);
  const ctx = usePlayer((s) => s.context);
  const currentId = usePlayer((s) => s.currentId);
  const openMenu = useUI((s) => s.openMenu);
  const nav = useNavigate();
  if (panel === 'none') return null;
  return (
    <aside className="right">
      <div className="rp-head">
        <h3>{panel === 'queue' ? 'Queue' : ctx?.title ?? 'Now playing'}</h3>
        <div className="row">
          {panel === 'nowplaying' && currentId && (
            <button className="icon-btn bg" aria-label="More" onClick={(e) => openMenu(e, trackMenu(currentId, nav))}>
              <MoreHorizontal size={18} />
            </button>
          )}
          <button className="icon-btn bg" onClick={() => set({ rightPanel: 'none' })} aria-label="Close">
            <X size={18} />
          </button>
        </div>
      </div>
      {panel === 'queue' ? <Queue /> : <NowPlaying />}
    </aside>
  );
}
