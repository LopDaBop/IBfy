import { useNavigate } from 'react-router-dom';
import { X } from 'lucide-react';
import { playlistMap } from '../data/catalog';
import { useLibrary } from '../store/library';
import { playContext } from '../store/player';
import { PlaylistCover } from './Cover';
import { PlayFab } from './Cards';
import { fmtLong, wordsToSeconds } from '../lib/util';

/** "Start here" banner on Home that plays the IBfy tour playlist. */
export function TourBanner() {
  const nav = useNavigate();
  const dismiss = useLibrary((s) => s.set);
  const tourDismissed = useLibrary((s) => s.tourDismissed);
  const progress = useLibrary((s) => s.progress);
  const p = playlistMap.get('ibfy-welcome');
  if (!p) return null;
  const ids = p.tracks.map((t) => t.id);
  const done = p.tracks.filter((t) => progress[t.id]?.done).length;
  const mins = p.tracks.reduce((a, t) => a + wordsToSeconds(t.words), 0);
  const play = () => playContext({ kind: 'playlist', id: p.id, title: p.title }, ids);

  if (tourDismissed) {
    return (
      <div className="pad" style={{ marginBottom: 16 }}>
        <div className="tour-mini" onClick={() => nav(`/playlist/${p.id}`)}>
          <span>
            <b>IBfy Tour:</b> Learn how IBfy works ({p.tracks.length} episodes · {fmtLong(mins)})
          </span>
          <button
            className="pill-btn dark"
            style={{ height: 28, fontSize: 12 }}
            onClick={(e) => {
              e.stopPropagation();
              dismiss({ tourDismissed: false });
            }}
          >
            Expand tour
          </button>
        </div>
      </div>
    );
  }

  return (
    <section className="tour" onClick={() => nav(`/playlist/${p.id}`)}>
      <PlaylistCover id={p.id} size={120} />
      <div className="tour-text">
        <div className="tour-kind">Start here · {p.tracks.length} episodes · {fmtLong(mins)}</div>
        <h2>{done === ids.length ? 'You finished the tour' : done ? 'Continue the IBfy tour' : 'New to IBfy? Take the tour'}</h2>
        <p>Where everything lives, how to study with playlists and question banks, and how to add your own transcripts, audio and past papers.</p>
      </div>
      <PlayFab kind="playlist" id={p.id} onPlay={play} />
      <button
        className="icon-btn bg tour-x"
        aria-label="Minimize the tour"
        title="Minimize tour"
        onClick={(e) => {
          e.stopPropagation();
          dismiss({ tourDismissed: true });
        }}
      >
        <X size={18} />
      </button>
    </section>
  );
}
