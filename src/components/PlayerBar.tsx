import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Heart, ListMusic, Mic2, Pause, Play, Repeat, Repeat1, Shuffle, SkipBack, SkipForward, Volume1, Volume2, VolumeX, PanelRight, Loader2 } from 'lucide-react';
import { usePlayer, togglePlay, next, prev, seek, toggleShuffle, cycleRepeat, setVolume, toggleMute, setRate } from '../store/player';
import { useLibrary } from '../store/library';
import { getTrack } from '../store/imports';
import { playlistMap, subjectMap } from '../data/catalog';
import { useUI } from '../store/ui';
import { Slider } from './Slider';
import { PlaylistCover, Cover } from './Cover';
import { fmtTime } from '../lib/util';
import { trackMenu } from './menus';

const RATES = [0.75, 1, 1.25, 1.5, 1.75, 2];

export function PlayerBar() {
  const nav = useNavigate();
  const loc = useLocation();
  const s = usePlayer();
  const lib = useLibrary();
  const openMenu = useUI((x) => x.openMenu);
  const t = s.currentId ? getTrack(s.currentId) : undefined;
  const pl = t ? playlistMap.get(t.playlistId) : undefined;
  const subj = t ? subjectMap.get(t.subjectId) : undefined;
  const liked = t ? !!lib.liked[t.id] : false;
  const onLyrics = loc.pathname === '/lyrics';
  const VolIcon = s.muted || s.volume === 0 ? VolumeX : s.volume < 0.5 ? Volume1 : Volume2;

  return (
    <footer className="player">
      <div className="np" onContextMenu={(e) => t && openMenu(e, trackMenu(t.id, nav))}>
        {t ? (
          <>
            <Link to={onLyrics ? '/lyrics' : '/lyrics'} aria-label="Open lyrics">
              {pl ? <PlaylistCover id={pl.id} size={56} /> : <Cover size={56} color="#555" glyph="♪" />}
            </Link>
            <div className="meta">
              <div className="t1">
                <Link to={t.imported ? `/import` : `/episode/${t.id}`}>{t.title}</Link>
              </div>
              <div className="t2">
                {pl ? (
                  <>
                    <Link to={`/playlist/${pl.id}`}>{pl.title}</Link> · <Link to={`/subject/${pl.subjectId}`}>{subj?.short}</Link>
                  </>
                ) : (
                  'Imported'
                )}
              </div>
            </div>
            <button className={`icon-btn ${liked ? 'on nodot' : ''}`} onClick={() => lib.toggleLike(t.id)} aria-label="Save to Liked Episodes">
              <Heart size={16} fill={liked ? 'currentColor' : 'none'} />
            </button>
          </>
        ) : (
          <div className="muted small">Pick an episode to start listening</div>
        )}
      </div>

      <div className="controls">
        <div className="ctrl-row">
          <button className={`icon-btn hide-sm ${s.shuffle ? 'on' : ''}`} onClick={toggleShuffle} aria-label="Shuffle" title={s.shuffle ? 'Disable shuffle' : 'Enable shuffle'}>
            <Shuffle size={16} />
          </button>
          <button className="icon-btn hide-sm" onClick={prev} aria-label="Previous" title="Previous">
            <SkipBack size={16} fill="currentColor" />
          </button>
          <button className="ctrl-play" onClick={togglePlay} aria-label={s.playing ? 'Pause' : 'Play'} disabled={!s.currentId && !s.order.length}>
            {s.loading ? (
              <Loader2 size={16} className="spin" />
            ) : s.playing ? (
              <Pause size={16} fill="currentColor" strokeWidth={0} />
            ) : (
              <Play size={16} fill="currentColor" strokeWidth={0} style={{ marginLeft: 2 }} />
            )}
          </button>
          <button className="icon-btn hide-sm" onClick={() => next()} aria-label="Next" title="Next">
            <SkipForward size={16} fill="currentColor" />
          </button>
          <button
            className={`icon-btn hide-sm ${s.repeat !== 'off' ? 'on' : ''}`}
            onClick={cycleRepeat}
            aria-label="Repeat"
            title={s.repeat === 'off' ? 'Enable repeat' : s.repeat === 'all' ? 'Enable repeat one' : 'Disable repeat'}
          >
            {s.repeat === 'one' ? <Repeat1 size={16} /> : <Repeat size={16} />}
          </button>
        </div>
        <div className="bar-row">
          <span>{fmtTime(s.position)}</span>
          <Slider value={s.position} max={s.duration || 1} onChange={() => {}} onCommit={seek} label="Change progress" />
          <span>{fmtTime(s.duration)}</span>
        </div>
      </div>

      <div className="extras">
        <button
          className={`rate-btn hide-sm ${s.rate !== 1 ? 'on' : ''}`}
          title="Playback speed"
          onClick={(e) =>
            openMenu(
              e,
              RATES.map((r) => ({ label: `${r === s.rate ? '✓ ' : ''}${r}×`, onClick: () => setRate(r) })),
            )
          }
        >
          {s.rate}×
        </button>
        <button className={`icon-btn ${onLyrics ? 'on' : ''}`} onClick={() => (onLyrics ? nav(-1) : nav('/lyrics'))} aria-label="Lyrics" title="Lyrics">
          <Mic2 size={16} />
        </button>
        <button
          className={`icon-btn hide-sm ${lib.rightPanel === 'queue' ? 'on' : ''}`}
          onClick={() => lib.set({ rightPanel: lib.rightPanel === 'queue' ? 'none' : 'queue' })}
          aria-label="Queue"
          title="Queue"
        >
          <ListMusic size={16} />
        </button>
        <button
          className={`icon-btn hide-sm ${lib.rightPanel === 'nowplaying' ? 'on' : ''}`}
          onClick={() => lib.set({ rightPanel: lib.rightPanel === 'nowplaying' ? 'none' : 'nowplaying' })}
          aria-label="Now playing view"
          title="Now playing view"
        >
          <PanelRight size={16} />
        </button>
        <button className="icon-btn hide-sm" onClick={toggleMute} aria-label={s.muted ? 'Unmute' : 'Mute'}>
          <VolIcon size={16} />
        </button>
        <Slider className="vol hide-sm" value={s.muted ? 0 : s.volume} max={1} onChange={setVolume} label="Volume" />
      </div>
      <div className="mobile-progress">
        <div style={{ width: `${s.duration ? (s.position / s.duration) * 100 : 0}%` }} />
      </div>
    </footer>
  );
}
