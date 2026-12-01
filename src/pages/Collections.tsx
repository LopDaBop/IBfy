import { Link, useNavigate, useParams } from 'react-router-dom';
import { MoreHorizontal, Shuffle, Pencil, Search as SearchIcon } from 'lucide-react';
import { useState } from 'react';
import { subjectMap, searchAll } from '../data/catalog';
import { getTrack, useImports } from '../store/imports';
import { useLibrary } from '../store/library';
import { playContext, toggleShuffle, usePlayer } from '../store/player';
import { useUI } from '../store/ui';
import { Page } from '../components/Page';
import { LikedCover, UserCover } from '../components/Cover';
import { PlayFab } from '../components/Cards';
import { TrackTable } from '../components/TrackTable';
import { editPlaylistDetails, userPlaylistMenu } from '../components/menus';
import { plural } from '../lib/util';
import { NotFound } from './NotFound';
import { MixCover, mixTracks, playMix } from './Home';
import type { Track } from '../types';

export function LikedPage() {
  const liked = useLibrary((s) => s.liked);
  useImports((s) => s.tracks);
  const shuffle = usePlayer((s) => s.shuffle);
  const ids = Object.entries(liked)
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => id);
  const tracks = ids.map(getTrack).filter(Boolean) as Track[];
  const ctx = { kind: 'liked' as const, id: 'liked', title: 'Liked Episodes' };
  const play = () => playContext(ctx, ids);
  return (
    <Page color="#5b2bd6" title="Liked Episodes" play={{ kind: 'liked', id: 'liked', onPlay: play }}>
      <div className="hero">
        <LikedCover size={232} />
        <div>
          <div className="kind">Playlist</div>
          <h1>Liked Episodes</h1>
          <div className="meta">
            <b>You</b>
            <span className="dot" />
            {plural(tracks.length, 'episode')}
          </div>
        </div>
      </div>
      <div className="actionbar">
        {tracks.length > 0 && <PlayFab kind="liked" id="liked" onPlay={play} />}
        {tracks.length > 0 && (
          <button className={`big-icon ${shuffle ? 'on' : ''}`} onClick={toggleShuffle} aria-label="Shuffle">
            <Shuffle size={30} />
          </button>
        )}
      </div>
      {tracks.length ? (
        <TrackTable tracks={tracks} context={ctx} showAlbum showArt addedAt={liked} />
      ) : (
        <div className="empty">
          <h2>Episodes you like will appear here</h2>
          <p>Save episodes by tapping the heart icon.</p>
          <Link className="pill-btn white" to="/search" style={{ marginTop: 16 }}>
            Find episodes
          </Link>
        </div>
      )}
    </Page>
  );
}

export function MixPage() {
  const { id = '' } = useParams();
  const s = subjectMap.get(id);
  if (!s) return <NotFound />;
  const tracks = mixTracks(id);
  return (
    <Page color={s.color} title={`${s.short} Mix`} play={{ kind: 'mix', id, onPlay: () => playMix(id) }}>
      <div className="hero">
        <MixCover sid={id} size={232} />
        <div>
          <div className="kind">Made for you</div>
          <h1>{s.short} Mix</h1>
          <div className="desc">A daily shuffle across every {s.short} topic. Comes back fresh tomorrow.</div>
          <div className="meta">
            <b>IBfy</b>
            <span className="dot" />
            {plural(tracks.length, 'episode')}
          </div>
        </div>
      </div>
      <div className="actionbar">
        <PlayFab kind="mix" id={id} onPlay={() => playMix(id)} />
      </div>
      <TrackTable tracks={tracks} context={{ kind: 'mix', id, title: `${s.short} Mix` }} showAlbum showArt />
    </Page>
  );
}

export function UserPlaylistPage() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const p = useLibrary((s) => s.userPlaylists.find((x) => x.id === id));
  const add = useLibrary((s) => s.addToPlaylist);
  useImports((s) => s.tracks);
  const openMenu = useUI((s) => s.openMenu);
  const shuffle = usePlayer((s) => s.shuffle);
  const [q, setQ] = useState('');
  if (!p) return <NotFound />;
  const tracks = p.trackIds.map(getTrack).filter(Boolean) as Track[];
  const ctx = { kind: 'user' as const, id: p.id, title: p.name };
  const play = () => playContext(ctx, p.trackIds);
  const results = q ? searchAll(q).tracks.filter((t) => !p.trackIds.includes(t.id)).slice(0, 10) : [];
  return (
    <Page color={p.color} title={p.name} play={{ kind: 'user', id: p.id, onPlay: play }}>
      <div className="hero">
        <div onClick={() => editPlaylistDetails(p.id)} style={{ cursor: 'pointer' }}>
          <UserCover color={p.color} name={p.name} size={232} />
        </div>
        <div>
          <div className="kind">Playlist</div>
          <h1 className={p.name.length > 20 ? 'long' : ''} onClick={() => editPlaylistDetails(p.id)} style={{ cursor: 'pointer' }}>
            {p.name}
          </h1>
          {p.description && <div className="desc">{p.description}</div>}
          <div className="meta">
            <b>You</b>
            <span className="dot" />
            {plural(tracks.length, 'episode')}
          </div>
        </div>
      </div>
      <div className="actionbar">
        {tracks.length > 0 && <PlayFab kind="user" id={p.id} onPlay={play} />}
        {tracks.length > 0 && (
          <button className={`big-icon ${shuffle ? 'on' : ''}`} onClick={toggleShuffle} aria-label="Shuffle">
            <Shuffle size={30} />
          </button>
        )}
        <button className="big-icon" onClick={() => editPlaylistDetails(p.id)} aria-label="Edit details">
          <Pencil size={26} />
        </button>
        <button className="big-icon" onClick={(e) => openMenu(e, userPlaylistMenu(p.id, nav))} aria-label="More">
          <MoreHorizontal size={32} />
        </button>
      </div>
      {tracks.length > 0 && <TrackTable tracks={tracks} context={ctx} showAlbum showArt userPlaylistId={p.id} />}
      <section className="section" style={{ borderTop: tracks.length ? '1px solid var(--line)' : undefined, paddingTop: 24 }}>
        <h2 style={{ fontSize: 24, margin: '0 0 16px' }}>Let's find something for your playlist</h2>
        <div className="searchbar" style={{ maxWidth: 400, height: 40, background: '#2a2a2a' }}>
          <SearchIcon size={18} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search for episodes" />
        </div>
        <div style={{ marginTop: 16 }}>
          {results.map((t) => (
            <div key={t.id} className="queue-item" style={{ cursor: 'default' }}>
              <div className="meta">
                <div className="q1">{t.title}</div>
                <div className="q2">{t.description}</div>
              </div>
              <button className="pill-btn outline" onClick={() => add(p.id, [t.id])}>
                Add
              </button>
            </div>
          ))}
        </div>
      </section>
    </Page>
  );
}
