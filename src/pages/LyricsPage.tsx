import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { usePlayer, seekToLine } from '../store/player';
import { getTrack } from '../store/imports';
import { playlistMap } from '../data/catalog';
import { darken } from '../lib/util';
import { PlaylistCover } from '../components/Cover';
import { Mic2 } from 'lucide-react';

export function LyricsPage() {
  const lines = usePlayer((s) => s.lines);
  const active = usePlayer((s) => s.active);
  const currentId = usePlayer((s) => s.currentId);
  const loading = usePlayer((s) => s.loading);
  const mode = usePlayer((s) => s.mode);
  const timed = usePlayer((s) => s.timed);
  const scroller = useRef<HTMLDivElement>(null);
  const [follow, setFollow] = useState(true);
  const programmatic = useRef(false);
  const t = currentId ? getTrack(currentId) : undefined;
  const pl = t ? playlistMap.get(t.playlistId) : undefined;
  const bg = darken(pl?.color ?? '#7a3d12', 0.15);

  useEffect(() => {
    if (!follow || active < 0) return;
    const el = scroller.current?.querySelector<HTMLElement>(`[data-i="${active}"]`);
    if (el && scroller.current) {
      programmatic.current = true;
      const top = el.offsetTop - scroller.current.clientHeight * 0.33;
      scroller.current.scrollTo({ top, behavior: 'smooth' });
      window.setTimeout(() => (programmatic.current = false), 700);
    }
  }, [active, follow]);

  useEffect(() => setFollow(true), [currentId]);

  if (!t)
    return (
      <div className="lyrics" style={{ background: bg, height: '100%' }}>
        <div className="lyrics-empty">
          <div>
            <Mic2 size={48} />
            <p>Play an episode to see its transcript here, line by line.</p>
          </div>
        </div>
      </div>
    );

  return (
    <div
      className="scroll"
      ref={scroller}
      style={{ height: '100%', background: bg }}
      onWheel={() => !programmatic.current && setFollow(false)}
      onTouchMove={() => setFollow(false)}
    >
      <div className="lyrics" style={{ background: bg }}>
        <div className="ly-head">
          {pl && <PlaylistCover id={pl.id} size={64} />}
          <div>
            <div style={{ fontWeight: 800, fontSize: 20 }}>{t.title}</div>
            <div style={{ color: 'rgba(255,255,255,.75)' }}>
              {pl ? <Link to={`/playlist/${pl.id}`}>{pl.title}</Link> : 'Imported'} · {mode === 'audio' ? (timed ? 'Synced to audio' : 'Audio') : 'Read aloud'}
            </div>
          </div>
        </div>
        {loading && !lines.length && <div className="lyric-line">Loading transcript…</div>}
        {lines.map((l, i) => (
          <div key={i}>
            {l.speaker && l.turn && <div className="lyric-speaker">{l.speaker}</div>}
            <p
              data-i={i}
              className={`lyric-line ${i === active ? 'on' : i < active ? 'past' : ''}`}
              onClick={() => {
                setFollow(true);
                seekToLine(i);
              }}
            >
              {l.text}
            </p>
          </div>
        ))}
        {!loading && !lines.length && <div className="lyric-line">No transcript for this episode.</div>}
        {lines.length > 0 && <div className="lyrics-foot">Transcript by IBfy · click any line to jump there</div>}
      </div>
      {!follow && (
        <div className="sync-btn">
          <button className="pill-btn white" style={{ height: 40, padding: '0 20px' }} onClick={() => setFollow(true)}>
            Back to current line
          </button>
        </div>
      )}
    </div>
  );
}
