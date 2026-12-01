import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, Clock3, Heart, MoreHorizontal, Play, Pause } from 'lucide-react';
import type { Track } from '../types';
import { playlistMap } from '../data/catalog';
import { useLibrary } from '../store/library';
import { usePlayer, playContext, togglePlay, type PlayContext } from '../store/player';
import { useUI } from '../store/ui';
import { trackMenu } from './menus';
import { fmtTime, wordsToSeconds, timeAgo } from '../lib/util';
import { PlaylistCover } from './Cover';

export function EqBars() {
  return (
    <span className="eq-bars" aria-label="Playing">
      <i />
      <i />
      <i />
      <i />
    </span>
  );
}

const touch = typeof window !== 'undefined' && window.matchMedia?.('(hover: none)').matches;

export function trackDuration(t: Track, progress?: { dur: number }) {
  if (progress?.dur) return progress.dur;
  return wordsToSeconds(t.words || 0);
}

interface Props {
  tracks: Track[];
  context: PlayContext;
  showAlbum?: boolean;
  showArt?: boolean;
  addedAt?: Record<string, number>;
  userPlaylistId?: string;
}

export function TrackTable({ tracks, context, showAlbum, showArt, addedAt, userPlaylistId }: Props) {
  const nav = useNavigate();
  const [sel, setSel] = useState<string | null>(null);
  const currentId = usePlayer((s) => s.currentId);
  const playing = usePlayer((s) => s.playing);
  const ctx = usePlayer((s) => s.context);
  const liked = useLibrary((s) => s.liked);
  const progress = useLibrary((s) => s.progress);
  const openMenu = useUI((s) => s.openMenu);
  const ids = tracks.map((t) => t.id);
  const inThisContext = ctx?.kind === context.kind && ctx.id === context.id;

  const start = (t: Track) => {
    if (!t.available) return;
    if (currentId === t.id && inThisContext) togglePlay();
    else playContext(context, ids, t.id);
  };

  return (
    <div className={`tt ${showAlbum ? '' : 'no-album'}`}>
      <div className="tt-head">
        <div className="num">#</div>
        <div>Title</div>
        {showAlbum && <div>Playlist</div>}
        <div>{addedAt ? 'Date added' : 'Progress'}</div>
        <div className="dur" style={{ paddingRight: 32 }}>
          <Clock3 size={16} />
        </div>
      </div>
      {tracks.map((t, i) => {
        const isCur = currentId === t.id;
        const pr = progress[t.id];
        const dur = trackDuration(t, pr);
        const pl = playlistMap.get(t.playlistId);
        return (
          <div
            key={t.id + i}
            className={`tt-row ${sel === t.id ? 'sel' : ''} ${isCur ? 'current' : ''} ${t.available ? '' : 'unavailable'}`}
            onClick={() => (touch ? start(t) : setSel(t.id))}
            onDoubleClick={() => start(t)}
            onContextMenu={(e) => openMenu(e, trackMenu(t.id, nav, { userPlaylistId }))}
            title={t.available ? undefined : 'This episode is coming soon'}
          >
            <div className="num">
              <span className="n">{isCur && playing ? <EqBars /> : i + 1}</span>
              <button
                className="play"
                aria-label={`Play ${t.title}`}
                onClick={(e) => {
                  e.stopPropagation();
                  start(t);
                }}
              >
                {isCur && playing ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}
              </button>
            </div>
            <div className="titlecell">
              {showArt && t.playlistId && <PlaylistCover id={t.playlistId} size={40} />}
              <div style={{ minWidth: 0 }}>
                <div className="t1">{t.title}</div>
                <div className="t2">
                  {!t.available && <span className="soon">Coming soon</span>}
                  {pl?.level === 'AHL' && <span className="badge-ahl">HL</span>}
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.description ?? (t.imported ? 'Imported' : '')}</span>
                </div>
              </div>
            </div>
            {showAlbum && (
              <div className="alb">
                {pl ? (
                  <Link to={`/playlist/${pl.id}`} onClick={(e) => e.stopPropagation()}>
                    {pl.title}
                  </Link>
                ) : (
                  'Imported'
                )}
              </div>
            )}
            <div className="added">
              {addedAt ? (
                addedAt[t.id] ? timeAgo(addedAt[t.id]) : ''
              ) : pr?.done ? (
                <span className="row" style={{ color: 'var(--accent)' }}>
                  <Check size={16} /> Played
                </span>
              ) : pr && pr.pos > 5 ? (
                <span className="row">
                  <span className="progress-mini">
                    <div style={{ width: `${Math.min(100, (pr.pos / Math.max(1, pr.dur)) * 100)}%` }} />
                  </span>
                  {fmtTime(Math.max(0, pr.dur - pr.pos))} left
                </span>
              ) : null}
            </div>
            <div className="dur">
              <button
                className={`icon-btn hov ${liked[t.id] ? 'on nodot' : ''}`}
                aria-label="Save to Liked Episodes"
                onClick={(e) => {
                  e.stopPropagation();
                  useLibrary.getState().toggleLike(t.id);
                }}
              >
                <Heart size={16} fill={liked[t.id] ? 'currentColor' : 'none'} />
              </button>
              <span>{t.available ? fmtTime(dur) : '–:––'}</span>
              <button
                className="icon-btn hov"
                aria-label="More options"
                onClick={(e) => {
                  e.stopPropagation();
                  openMenu(e, trackMenu(t.id, nav, { userPlaylistId }));
                }}
              >
                <MoreHorizontal size={16} />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
