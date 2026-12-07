import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Globe } from 'lucide-react';
import { searchAll, subjects, subjectTracks, topicTracks } from '../data/catalog';
import { searchPublicPlaylists, searchUsers, useAuth } from '../store/auth';
import { playContext } from '../store/player';
import { Page } from '../components/Page';
import { Card, Shelf } from '../components/Cards';
import { Cover, PlaylistCover, SubjectCover, TopicCover, UserCover } from '../components/Cover';
import { TrackTable } from '../components/TrackTable';
import { QuestionCard } from '../components/QuestionBank';
import { darken, plural } from '../lib/util';
import { useLibrary } from '../store/library';

export function Search() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const q = params.get('q') ?? '';
  const [chip, setChip] = useState('all');
  const visible = useLibrary((s) => s.visibleSubjects);
  const profiles = useAuth((a) => a.profiles);
  const publicPlaylists = useAuth((a) => a.publicPlaylists);
  const r = useMemo(() => searchAll(q), [q]);
  const users = useMemo(() => searchUsers(q), [q, profiles]);
  const community = useMemo(() => searchPublicPlaylists(q), [q, publicPlaylists]);

  if (!q.trim()) {
    const mains = subjects.filter((s) => s.topics.length);
    const allUsers = Object.values(profiles);
    const allPub = Object.values(publicPlaylists);
    return (
      <Page color="#222" wash={false} title="Browse">
        <section className="section">
          <div className="section-head">
            <h2>Start browsing</h2>
          </div>
          <div className="tiles">
            {mains.map((s) => (
              <div key={s.id} className="tile" style={{ background: s.color }} onClick={() => nav(`/subject/${s.id}`)}>
                {s.short}
                <div className="tile-art" style={{ background: darken(s.color, 0.4) }}>
                  {s.symbol}
                </div>
              </div>
            ))}
            <div className="tile" style={{ background: '#8d67ab' }} onClick={() => nav('/collection/episodes')}>
              Liked Episodes
              <div className="tile-art">♥</div>
            </div>
            <div className="tile" style={{ background: '#e13300' }} onClick={() => nav('/import')}>
              Import your own
              <div className="tile-art">+</div>
            </div>
          </div>
        </section>
        {allUsers.length > 0 && (
          <Shelf title="Creators & Students" grid>
            {allUsers.map((u) => (
              <Card
                key={u.id}
                to={`/u/${u.username}`}
                art={
                  <Cover
                    size="100%"
                    color={u.role === 'admin' ? '#ff8a1f' : '#1c7ed6'}
                    round
                    center={u.displayName.slice(0, 2).toUpperCase()}
                    imageUrl={u.avatarUrl}
                  />
                }
                title={u.displayName}
                subtitle={u.role === 'admin' ? `@${u.username} · Creator` : `@${u.username}`}
              />
            ))}
          </Shelf>
        )}
        {allPub.length > 0 && (
          <Shelf title="Community public playlists" grid>
            {allPub.map((pl) => (
              <Card
                key={pl.id}
                to={`/pub/${pl.id}`}
                art={<UserCover color={pl.color} name={pl.name} size="100%" imageUrl={pl.coverUrl} />}
                title={pl.name}
                subtitle={`by @${pl.ownerUsername} · ${plural(pl.trackIds.length, 'episode')}`}
              />
            ))}
          </Shelf>
        )}
        {mains.map((s) => (
          <section className="section" key={s.id}>
            <div className="section-head">
              <h2>
                <Link to={`/subject/${s.id}`}>{s.short}</Link>
              </h2>
            </div>
            <div className="tiles">
              {s.topics.map((t, i) => (
                <div key={t.id} className="tile" style={{ background: t.color, fontSize: 20 }} onClick={() => nav(`/topic/${t.id}`)}>
                  {i + 1}. {t.name}
                  <div style={{ fontSize: 13, fontWeight: 600, opacity: 0.85, marginTop: 4 }}>{t.code}</div>
                  <div className="tile-art" style={{ background: darken(t.color, 0.4), fontSize: 36 }}>
                    {s.symbol}
                  </div>
                </div>
              ))}
              <div className="tile" style={{ background: '#333', fontSize: 20 }} onClick={() => nav(`/subject/${s.id}?tab=questions`)}>
                Question bank
                <div className="tile-art">?</div>
              </div>
              <div className="tile" style={{ background: '#535353', fontSize: 20 }} onClick={() => nav(`/subject/${s.id}?tab=papers`)}>
                Past papers
                <div className="tile-art">P1</div>
              </div>
            </div>
          </section>
        ))}
        <section className="section">
          <div className="section-head">
            <h2>All IB subjects</h2>
          </div>
          <div className="tiles">
            {subjects
              .filter((s) => !s.topics.length)
              .map((s) => (
                <div key={s.id} className="tile" style={{ background: s.color, fontSize: 18 }} onClick={() => nav(`/subject/${s.id}`)}>
                  {s.short}
                  <div style={{ fontSize: 12, fontWeight: 600, opacity: 0.8, marginTop: 4 }}>{visible.includes(s.id) ? 'In your library' : 'Coming soon'}</div>
                  <div className="tile-art" style={{ background: darken(s.color, 0.4), fontSize: 32 }}>
                    {s.symbol}
                  </div>
                </div>
              ))}
          </div>
        </section>
      </Page>
    );
  }

  const nothing = !r.tracks.length && !r.playlists.length && !r.topics.length && !r.subjects.length && !r.questions.length && !users.length && !community.length;
  const top = r.playlists[0] ? { kind: 'playlist', p: r.playlists[0] } : null;
  const show = (k: string) => chip === 'all' || chip === k;

  return (
    <Page color="#222" wash={false} title={`Results for "${q}"`}>
      <div className="pad row wrap" style={{ marginBottom: 24 }}>
        {[
          ['all', 'All'],
          ['tracks', 'Episodes'],
          ['playlists', 'Subtopics'],
          ['topics', 'Topics'],
          ['subjects', 'Subjects'],
          ['users', 'Users'],
          ['community', 'Public playlists'],
          ['questions', 'Questions'],
        ].map(([k, l]) => (
          <button key={k} className={`chip ${chip === k ? 'on' : ''}`} onClick={() => setChip(k)}>
            {l}
          </button>
        ))}
      </div>
      {nothing && (
        <div className="empty">
          <h2>No results found for "{q}"</h2>
          <p>Check the spelling, or try a syllabus code like 1.9 or a topic like "induction".</p>
        </div>
      )}
      {chip === 'all' && top && (
        <div className="section" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 3fr)', gap: 24 }}>
          <div>
            <div className="section-head">
              <h2>Top result</h2>
            </div>
            <div className="card" style={{ background: '#181818', padding: 20 }} onClick={() => nav(`/playlist/${top.p.id}`)}>
              <PlaylistCover id={top.p.id} size={92} />
              <div style={{ fontSize: 32, fontWeight: 800, margin: '20px 0 6px', letterSpacing: '-.02em' }}>{top.p.title}</div>
              <div className="muted">
                Playlist · {top.p.syllabus} · {plural(top.p.tracks.length, 'episode')}
              </div>
            </div>
          </div>
          <div>
            <div className="section-head">
              <h2>Episodes</h2>
            </div>
            <TrackTable tracks={r.tracks.slice(0, 4)} context={{ kind: 'search', id: q, title: `Search: ${q}` }} showArt />
          </div>
        </div>
      )}
      {show('tracks') && r.tracks.length > 0 && chip !== 'all' && (
        <TrackTable tracks={r.tracks.slice(0, 50)} context={{ kind: 'search', id: q, title: `Search: ${q}` }} showArt showAlbum />
      )}
      {show('playlists') && r.playlists.length > 0 && (
        <Shelf title="Playlists" grid={chip !== 'all'}>
          {r.playlists.slice(0, chip === 'all' ? 8 : 60).map((p) => (
            <Card
              key={p.id}
              to={`/playlist/${p.id}`}
              art={<PlaylistCover id={p.id} size="100%" />}
              title={p.title}
              subtitle={p.description}
              kind="playlist"
              id={p.id}
              onPlay={() => playContext({ kind: 'playlist', id: p.id, title: p.title }, p.tracks.map((t) => t.id))}
            />
          ))}
        </Shelf>
      )}
      {show('topics') && r.topics.length > 0 && (
        <Shelf title="Topics" grid={chip !== 'all'}>
          {r.topics.map((t) => (
            <Card
              key={t.id}
              to={`/topic/${t.id}`}
              art={<TopicCover id={t.id} size="100%" />}
              title={t.name}
              subtitle={t.code}
              kind="topic"
              id={t.id}
              onPlay={() => playContext({ kind: 'topic', id: t.id, title: t.name }, topicTracks(t.id).map((x) => x.id))}
            />
          ))}
        </Shelf>
      )}
      {show('subjects') && r.subjects.length > 0 && (
        <Shelf title="Subjects" grid={chip !== 'all'}>
          {r.subjects.map((s) => (
            <Card
              key={s.id}
              to={`/subject/${s.id}`}
              art={<SubjectCover id={s.id} size="100%" />}
              title={s.short}
              subtitle="Subject"
              kind="subject"
              id={s.id}
              onPlay={s.topics.length ? () => playContext({ kind: 'subject', id: s.id, title: s.short }, subjectTracks(s.id).map((t) => t.id), undefined, { shuffle: true }) : undefined}
            />
          ))}
        </Shelf>
      )}
      {show('users') && users.length > 0 && (
        <Shelf title="Users & Creators" grid={chip !== 'all'}>
          {users.map((u) => (
            <Card
              key={u.id}
              to={`/u/${u.username}`}
              art={
                <Cover
                  size="100%"
                  color={u.role === 'admin' ? '#ff8a1f' : '#1c7ed6'}
                  round
                  center={u.displayName.slice(0, 2).toUpperCase()}
                  imageUrl={u.avatarUrl}
                />
              }
              title={u.displayName}
              subtitle={u.role === 'admin' ? `@${u.username} · Creator` : `@${u.username}`}
            />
          ))}
        </Shelf>
      )}
      {show('community') && community.length > 0 && (
        <Shelf title="Public user playlists" grid={chip !== 'all'}>
          {community.map((pl) => (
            <Card
              key={pl.id}
              to={`/pub/${pl.id}`}
              art={<UserCover color={pl.color} name={pl.name} size="100%" imageUrl={pl.coverUrl} />}
              title={pl.name}
              subtitle={
                <>
                  <Globe size={12} style={{ verticalAlign: -2, marginRight: 4 }} />@{pl.ownerUsername} · {plural(pl.trackIds.length, 'episode')}
                </>
              }
            />
          ))}
        </Shelf>
      )}
      {show('questions') && r.questions.length > 0 && (
        <section className="section">
          <div className="section-head">
            <h2>Questions</h2>
          </div>
          <div className="qlist" style={{ padding: 0 }}>
            {r.questions.slice(0, chip === 'all' ? 3 : 30).map((qq, i) => (
              <QuestionCard key={qq.id} q={qq} n={i + 1} showSource />
            ))}
          </div>
        </section>
      )}
    </Page>
  );
}
