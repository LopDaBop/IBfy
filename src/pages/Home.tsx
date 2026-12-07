import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, FileQuestion, FileText, Folder, Pin, SlidersHorizontal } from 'lucide-react';
import { playlistMap, subjectMap, subjectQuestions, subjectTracks, subjects } from '../data/catalog';
import { useLibrary } from '../store/library';
import { useAuth } from '../store/auth';
import { useUI } from '../store/ui';
import { playContext } from '../store/player';
import { getTrack } from '../store/imports';
import { Page } from '../components/Page';
import { Card, Shelf } from '../components/Cards';
import { Cover, LikedCover, PlaylistCover, SubjectCover } from '../components/Cover';
import { TourBanner } from '../components/TourBanner';
import { darken, plural } from '../lib/util';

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
  return avail.slice(0, 25);
}

export function playMix(sid: string) {
  const s = subjectMap.get(sid)!;
  playContext({ kind: 'mix', id: sid, title: `${s.short} Mix` }, mixTracks(sid).map((t) => t.id), undefined, { shuffle: true });
}

export function Home() {
  const nav = useNavigate();
  const lib = useLibrary();
  const auth = useAuth();
  const openSubjectPicker = useUI((u) => u.openSubjectPicker);

  const selectedSubjects = subjects.filter((s) => lib.visibleSubjects.includes(s.id));
  const readySelected = selectedSubjects.filter((s) => s.topics.length > 0);

  const inProgress = Object.entries(lib.progress)
    .filter(([id, p]) => !p.done && p.pos > 5 && getTrack(id))
    .sort((a, b) => b[1].at - a[1].at)
    .slice(0, 10);

  const color = readySelected[0]?.color ?? selectedSubjects[0]?.color ?? '#ff8a1f';

  return (
    <Page color={darken(color, 0.35)} title="Home">
      {!auth.user && auth.guestMode && (
        <div className="guest-strip">
          <div className="row" style={{ gap: 8, minWidth: 0 }}>
            <AlertTriangle size={16} style={{ color: 'var(--medium)', flex: 'none' }} />
            <span>
              <b>Guest mode:</b> Your subject choices, pins, and progress are not saved to an account.
            </span>
          </div>
          <button className="pill-btn white" style={{ height: 30, fontSize: 12 }} onClick={() => auth.leaveGuestMode()}>
            Log in / Sign up
          </button>
        </div>
      )}

      <TourBanner />

      <section className="section">
        <div className="section-head" style={{ alignItems: 'center', marginBottom: 14 }}>
          <div>
            <h2>Your subjects</h2>
            <div className="section-sub" style={{ margin: '4px 0 0' }}>
              {selectedSubjects.length
                ? `${plural(selectedSubjects.length, 'subject')} selected — open a subject to view its numbered topics, question banks, and past papers.`
                : 'Pick the IB subjects you take to get started.'}
            </div>
          </div>
          <button className="pill-btn outline" onClick={openSubjectPicker}>
            <SlidersHorizontal size={14} /> Reselect subjects
          </button>
        </div>

        {selectedSubjects.length === 0 ? (
          <div className="card-box" style={{ textAlign: 'center', padding: 36 }}>
            <h3>No subjects selected</h3>
            <p>Choose Chemistry HL, Physics HL, Math AA HL, or any IB subject you take.</p>
            <button className="pill-btn accent" style={{ height: 40 }} onClick={openSubjectPicker}>
              Select subjects
            </button>
          </div>
        ) : (
          <div className="home-subj-grid">
            {selectedSubjects.map((s) => {
              const pinned = lib.pinnedSubjects.includes(s.id);
              const tracks = subjectTracks(s.id);
              const availCount = tracks.filter((t) => t.available).length;
              const subCount = s.topics.reduce((a, t) => a + t.playlists.length, 0);
              const qCount = subjectQuestions(s.id).length;
              return (
                <div
                  key={s.id}
                  className="home-subj-card"
                  style={{ '--subj-color': s.color } as React.CSSProperties}
                  onClick={() => nav(`/subject/${s.id}`)}
                >
                  <div className="home-subj-top">
                    <SubjectCover id={s.id} size={56} square />
                    <div className="home-subj-head">
                      <div className="home-subj-title">{s.short}</div>
                      <div className="home-subj-group">{s.groupName}</div>
                    </div>
                    <button
                      className={`icon-btn ${pinned ? 'on nodot' : ''}`}
                      title={pinned ? 'Unpin from sidebar' : 'Pin in sidebar'}
                      aria-label={pinned ? `Unpin ${s.short}` : `Pin ${s.short}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        lib.togglePinSubject(s.id);
                      }}
                    >
                      <Pin size={16} fill={pinned ? 'currentColor' : 'none'} />
                    </button>
                  </div>
                  <p className="home-subj-desc">
                    {s.description ?? `${s.name} — ready for your own transcripts, notes, or upcoming IBfy playlists.`}
                  </p>
                  <div className="home-subj-stats">
                    {s.topics.length > 0 ? (
                      <>
                        <span>{plural(s.topics.length, 'topic')}</span>
                        <span>·</span>
                        <span>{plural(subCount, 'subtopic')}</span>
                        <span>·</span>
                        <span>{plural(availCount, 'episode')} ready</span>
                        <span>·</span>
                        <span>{qCount}+ questions</span>
                      </>
                    ) : (
                      <span>Coming soon · import your own content anytime</span>
                    )}
                  </div>
                  {s.topics.length > 0 && (
                    <div className="home-subj-actions" onClick={(e) => e.stopPropagation()}>
                      <Link className="chip" to={`/subject/${s.id}`}>
                        <Folder size={13} /> Topics
                      </Link>
                      <Link className="chip" to={`/subject/${s.id}?tab=questions`}>
                        <FileQuestion size={13} /> Question bank
                      </Link>
                      <Link className="chip" to={`/subject/${s.id}?tab=papers`}>
                        <FileText size={13} /> Past papers
                      </Link>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {inProgress.length > 0 && (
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

      {readySelected.length > 0 && (
        <Shelf title="Quick practice & collections" sub="Jump into question banks, past papers, or your liked episodes">
          <Card
            to="/collection/episodes"
            art={<LikedCover size="100%" />}
            title="Liked Episodes"
            subtitle={plural(Object.keys(lib.liked).length, 'episode')}
            kind="liked"
            id="liked"
            onPlay={() => playContext({ kind: 'liked', id: 'liked', title: 'Liked Episodes' }, Object.keys(lib.liked))}
          />
          {readySelected.flatMap((s) => [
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

      <div style={{ height: 40 }} />
    </Page>
  );
}
