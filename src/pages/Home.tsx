import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { allPlaylists, playlistMap, subjectMap, subjects, subjectTracks, topicMap, topicTracks } from '../data/catalog';
import { useLibrary, type RecentItem } from '../store/library';
import { playContext } from '../store/player';
import { getTrack } from '../store/imports';
import { Page } from '../components/Page';
import { Card, QuickItem, Shelf } from '../components/Cards';
import { Cover, LikedCover, PlaylistCover, SubjectCover, TopicCover, UserCover } from '../components/Cover';
import { TourBanner } from '../components/TourBanner';
import { dayNumber, greeting, seededShuffle, plural, darken } from '../lib/util';

function recentItemView(r: RecentItem, lib: ReturnType<typeof useLibrary.getState>) {
  switch (r.kind) {
    case 'playlist': {
      const p = playlistMap.get(r.id);
      if (!p) return null;
      return {
        to: `/playlist/${p.id}`,
        title: p.title,
        sub: `Playlist · ${subjectMap.get(p.subjectId)?.short}`,
        art: (s: number | string) => <PlaylistCover id={p.id} size={s} />,
        play: () => playContext({ kind: 'playlist', id: p.id, title: p.title }, p.tracks.map((t) => t.id)),
      };
    }
    case 'topic': {
      const t = topicMap.get(r.id);
      if (!t) return null;
      return {
        to: `/topic/${t.id}`,
        title: t.name,
        sub: `${t.code} · ${subjectMap.get(t.subjectId)?.short}`,
        art: (s: number | string) => <TopicCover id={t.id} size={s} />,
        play: () => playContext({ kind: 'topic', id: t.id, title: t.name }, topicTracks(t.id).map((x) => x.id)),
      };
    }
    case 'subject': {
      const s = subjectMap.get(r.id);
      if (!s) return null;
      return {
        to: `/subject/${s.id}`,
        title: s.short,
        sub: 'Subject',
        art: (sz: number | string) => <SubjectCover id={s.id} size={sz} square />,
        play: () => playContext({ kind: 'subject', id: s.id, title: s.short }, subjectTracks(s.id).map((t) => t.id), undefined, { shuffle: true }),
      };
    }
    case 'liked':
      return {
        to: '/collection/episodes',
        title: 'Liked Episodes',
        sub: 'Playlist',
        art: (s: number | string) => <LikedCover size={s} />,
        play: () => playContext({ kind: 'liked', id: 'liked', title: 'Liked Episodes' }, Object.keys(lib.liked)),
      };
    case 'user': {
      const p = lib.userPlaylists.find((x) => x.id === r.id);
      if (!p) return null;
      return {
        to: `/my/${p.id}`,
        title: p.name,
        sub: 'Your playlist',
        art: (s: number | string) => <UserCover color={p.color} name={p.name} size={s} />,
        play: () => playContext({ kind: 'user', id: p.id, title: p.name }, p.trackIds),
      };
    }
    case 'mix': {
      const s = subjectMap.get(r.id);
      if (!s) return null;
      return {
        to: `/mix/${s.id}`,
        title: `${s.short} Mix`,
        sub: 'Daily mix',
        art: (sz: number | string) => <MixCover sid={s.id} size={sz} />,
        play: () => playMix(s.id),
      };
    }
    default:
      return null;
  }
}

export function MixCover({ sid, size }: { sid: string; size: number | string }) {
  const s = subjectMap.get(sid)!;
  return (
    <Cover
      size={size}
      color={s.color}
      title={`${s.short} Mix`}
      glyph={s.symbol}
      code="Daily"
      background={`linear-gradient(200deg, ${s.color} 0%, ${darken(s.color, 0.3)} 40%, #111 100%)`}
    />
  );
}

export function mixTracks(sid: string) {
  const avail = subjectTracks(sid).filter((t) => t.available);
  return seededShuffle(avail, dayNumber() + sid.length * 7).slice(0, 25);
}
export function playMix(sid: string) {
  const s = subjectMap.get(sid)!;
  playContext({ kind: 'mix', id: sid, title: `${s.short} Mix` }, mixTracks(sid).map((t) => t.id), undefined, { shuffle: false });
}

export function Home() {
  const nav = useNavigate();
  const lib = useLibrary();
  const [chip, setChip] = useState<'all' | 'episodes' | 'practice'>('all');
  const mySubjects = subjects.filter((s) => lib.visibleSubjects.includes(s.id) && s.topics.length);

  const recents = useMemo(() => {
    const view = (r: RecentItem) => {
      const v = recentItemView(r, lib);
      return v && { ...v, kind: r.kind as string, id: r.id };
    };
    const items = lib.recent.map(view).filter(Boolean) as NonNullable<ReturnType<typeof view>>[];
    // pad with starter playlists so the grid is never empty
    const starters = mySubjects.flatMap((s) => s.topics.slice(0, 3).flatMap((t) => t.playlists.slice(0, 1)));
    for (const p of starters) {
      if (items.length >= 8) break;
      if (items.some((i) => i.to === `/playlist/${p.id}`)) continue;
      items.push(view({ kind: 'playlist', id: p.id, at: 0 })!);
    }
    return items.slice(0, 8);
  }, [lib.recent, lib.visibleSubjects]);

  const inProgress = Object.entries(lib.progress)
    .filter(([id, p]) => !p.done && p.pos > 5 && getTrack(id))
    .sort((a, b) => b[1].at - a[1].at)
    .slice(0, 10);

  const color = mySubjects[0]?.color ?? '#ff8a1f';

  return (
    <Page color={darken(color, 0.35)} title="Home">
      <div className="pad" style={{ display: 'flex', gap: 8, marginBottom: 24 }}>
        {(
          [
            ['all', 'All'],
            ['episodes', 'Episodes'],
            ['practice', 'Practice'],
          ] as const
        ).map(([k, l]) => (
          <button key={k} className={`chip ${chip === k ? 'on' : ''}`} onClick={() => setChip(k)}>
            {l}
          </button>
        ))}
      </div>
      {!lib.tourDismissed && <TourBanner />}
      <div className="pad">
        <h1 style={{ fontSize: 32, margin: '0 0 16px', letterSpacing: '-.02em' }}>{greeting()}</h1>
        <div className="quick">
          {recents.map((r, i) => (
            <QuickItem key={r.to + i} to={r.to} art={r.art(56)} title={r.title} kind={r.kind} id={r.id} onPlay={r.play} />
          ))}
        </div>
      </div>

      {chip !== 'practice' && inProgress.length > 0 && (
        <Shelf title="Continue listening">
          {inProgress.map(([id, p]) => {
            const t = getTrack(id)!;
            const pl = playlistMap.get(t.playlistId);
            return (
              <Card
                key={id}
                to={`/episode/${id}`}
                art={
                  <div style={{ position: 'relative' }}>
                    {pl ? <PlaylistCover id={pl.id} size="100%" /> : <Cover size="100%" color="#555" glyph="♪" />}
                    <div style={{ position: 'absolute', left: 8, right: 8, bottom: 8, height: 4, background: 'rgba(0,0,0,.5)', borderRadius: 2 }}>
                      <div style={{ height: '100%', width: `${(p.pos / Math.max(1, p.dur)) * 100}%`, background: 'var(--accent)', borderRadius: 2 }} />
                    </div>
                  </div>
                }
                title={t.title}
                subtitle={pl?.title}
                kind={pl ? 'playlist' : 'track'}
                id={pl?.id ?? id}
                onPlay={() => pl && playContext({ kind: 'playlist', id: pl.id, title: pl.title }, pl.tracks.map((x) => x.id), id)}
              />
            );
          })}
        </Shelf>
      )}

      {chip !== 'practice' && mySubjects.length > 0 && (
        <Shelf title="Made for you" sub="Fresh daily mixes from your subjects">
          {mySubjects.map((s) => (
            <Card key={s.id} to={`/mix/${s.id}`} art={<MixCover sid={s.id} size="100%" />} title={`${s.short} Mix`} subtitle={`A shuffle of ${s.short} episodes, new every day`} kind="mix" id={s.id} onPlay={() => playMix(s.id)} />
          ))}
          <Card
            to="/collection/episodes"
            art={<LikedCover size="100%" />}
            title="Liked Episodes"
            subtitle={plural(Object.keys(lib.liked).length, 'episode')}
            kind="liked"
            id="liked"
            onPlay={() => playContext({ kind: 'liked', id: 'liked', title: 'Liked Episodes' }, Object.keys(lib.liked))}
          />
        </Shelf>
      )}

      <Shelf title="Your subjects" to="/settings">
        {subjects
          .filter((s) => lib.visibleSubjects.includes(s.id))
          .map((s) => (
            <Card
              key={s.id}
              to={`/subject/${s.id}`}
              art={<SubjectCover id={s.id} size="100%" />}
              title={s.short}
              subtitle={s.topics.length ? `${plural(s.topics.length, 'topic')}` : 'Coming soon'}
              kind="subject"
              id={s.id}
              onPlay={s.topics.length ? () => playContext({ kind: 'subject', id: s.id, title: s.short }, subjectTracks(s.id).map((t) => t.id), undefined, { shuffle: true }) : undefined}
            />
          ))}
      </Shelf>

      {(chip === 'all' || chip === 'practice') && mySubjects.length > 0 && (
        <Shelf title="Practice & Past Papers" sub="Subject-wide question banks and full past paper archives">
          {mySubjects.flatMap((s) => [
            <Card
              key={s.id + 'q'}
              to={`/subject/${s.id}?tab=questions`}
              art={<Cover size="100%" color={s.color} title="Question Bank" code={s.short} glyph="?" background={`linear-gradient(135deg, ${darken(s.color, 0.1)}, #111)`} />}
              title={`${s.short} question bank`}
              subtitle="Full subject bank, easy to exam-hard"
            />,
            <Card
              key={s.id + 'p'}
              to={`/subject/${s.id}?tab=papers`}
              art={<Cover size="100%" color={s.color} title="Past Papers" code={s.short} glyph="P1" background={`linear-gradient(135deg, #333, ${darken(s.color, 0.3)})`} />}
              title={`${s.short} past papers`}
              subtitle="Every session, newest first"
            />,
          ])}
        </Shelf>
      )}

      {chip !== 'practice' &&
        mySubjects.map((s) => (
          <Shelf key={s.id} title={`${s.short} topics`} sub="Open a topic folder to browse its subtopic playlists and topic question bank" to={`/subject/${s.id}`} grid>
            {s.topics.map((t, i) => (
              <Card
                key={t.id}
                to={`/topic/${t.id}`}
                art={<TopicCover id={t.id} size="100%" />}
                title={`${i + 1}. ${t.name}`}
                subtitle={`${t.code} · ${plural(t.playlists.length, 'subtopic')}`}
                kind="topic"
                id={t.id}
                onPlay={() => playContext({ kind: 'topic', id: t.id, title: t.name }, topicTracks(t.id).map((x) => x.id))}
              />
            ))}
          </Shelf>
        ))}

      {allPlaylists.length === 0 && (
        <div className="empty">
          <h2>Content is loading in</h2>
          <p>Playlists appear here as soon as they're added to src/content.</p>
        </div>
      )}
      <div style={{ height: 40 }} />
    </Page>
  );
}
