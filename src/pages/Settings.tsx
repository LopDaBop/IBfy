import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, Pin } from 'lucide-react';
import { groupNames, subjects, subjectTracks, allTracks, playlistMap, topicMap } from '../data/catalog';
import { useLibrary } from '../store/library';
import { useAuth } from '../store/auth';
import { englishVoices, usePlayer, setRate } from '../store/player';
import { toast } from '../store/ui';
import { Page } from '../components/Page';
import { SubjectCover } from '../components/Cover';
import { Logo } from '../components/Logo';
import { fmtLong, plural } from '../lib/util';

function SubjectPicker({ selected, onToggle }: { selected: string[]; onToggle: (id: string) => void }) {
  const groups = groupNames;
  return (
    <div className="bubbles">
      {groups.map((g) => (
        <div key={g} style={{ display: 'contents' }}>
          <div className="group-title">{g}</div>
          {subjects
            .filter((s) => s.groupName === g)
            .map((s) => {
              const on = selected.includes(s.id);
              return (
                <div key={s.id} className={`bubble ${on ? '' : 'off'}`} onClick={() => onToggle(s.id)}>
                  <div className="ring">
                    <SubjectCover id={s.id} size={120} />
                    {on && (
                      <span className="check">
                        <Check size={18} strokeWidth={3} />
                      </span>
                    )}
                  </div>
                  <span>{s.short}</span>
                  {s.topics.length > 0 ? <span className="tag">Full playlists</span> : <span className="muted small">Coming soon</span>}
                </div>
              );
            })}
        </div>
      ))}
    </div>
  );
}

export function Onboarding() {
  const lib = useLibrary();
  const [sel, setSel] = useState<string[]>(lib.visibleSubjects);
  const toggle = (id: string) => setSel(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]);
  return (
    <div className="onboard">
      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 24 }}>
        <Logo className="" />
      </div>
      <h1>Choose your IB subjects</h1>
      <p>They become folders in Your Library. You can hide or show any of them later.</p>
      <SubjectPicker selected={sel} onToggle={toggle} />
      <div className="onboard-bar">
        <button className="pill-btn white" style={{ height: 48, padding: '0 40px', fontSize: 16 }} onClick={() => lib.setOnboarded(sel)}>
          Done · {plural(sel.length, 'subject')}
        </button>
      </div>
    </div>
  );
}

export function Settings() {
  const lib = useLibrary();
  const auth = useAuth();
  const rate = usePlayer((s) => s.rate);
  const [voices, setVoices] = useState(englishVoices());
  useEffect(() => {
    const upd = () => setVoices(englishVoices());
    window.speechSynthesis?.addEventListener?.('voiceschanged', upd);
    const t = window.setTimeout(upd, 500);
    return () => {
      window.speechSynthesis?.removeEventListener?.('voiceschanged', upd);
      window.clearTimeout(t);
    };
  }, []);
  const preview = (name?: string, text = 'Hi, I am one of your IBfy hosts. Let us learn something.') => {
    const v = voices.find((x) => x.name === name) ?? voices[0];
    const u = new SpeechSynthesisUtterance(text);
    if (v) u.voice = v;
    u.rate = rate;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  };
  return (
    <Page color="#333" title="Settings">
      <div className="pad" style={{ maxWidth: 1100, paddingTop: 16 }}>
        <h1 style={{ fontSize: 48, margin: '0 0 24px', letterSpacing: '-.03em' }}>Settings</h1>

        <div className="card-box">
          <h3>Account &amp; Profile</h3>
          {auth.user ? (
            <>
              <p>
                Signed in as <b>{auth.user.displayName}</b> (@{auth.user.username})
                {auth.user.role === 'admin' ? ' · Admin / Creator' : ''}. Your pins, custom covers, and progress are saved to this account.
              </p>
              <div className="row wrap">
                <Link className="pill-btn white" to={`/u/${auth.user.username}`}>
                  Open my profile
                </Link>
                <button
                  className="pill-btn outline"
                  onClick={async () => {
                    await auth.logout();
                    toast('Signed out');
                  }}
                >
                  Sign out
                </button>
              </div>
            </>
          ) : (
            <>
              <p>Sign in or create an account so your pinned subjects, custom images, and playlists stay synced to your own profile.</p>
              <Link className="pill-btn accent" to="/login">
                Sign in / Create account
              </Link>
            </>
          )}
        </div>

        <div className="card-box">
          <h3>Your Library layout</h3>
          <p>Customize Liked Episodes and pin your active subjects right beneath it in the left sidebar.</p>
          <div className="row wrap" style={{ marginBottom: 16 }}>
            <button
              className={`chip ${!lib.likedHidden ? 'on' : ''}`}
              onClick={() => lib.set({ likedHidden: !lib.likedHidden })}
            >
              {lib.likedHidden ? 'Show Liked Episodes' : 'Hide Liked Episodes'}
            </button>
            {!lib.likedHidden && (
              <button
                className={`chip ${lib.likedPosition === 'bottom' ? 'on' : ''}`}
                onClick={() => lib.set({ likedPosition: lib.likedPosition === 'bottom' ? 'top' : 'bottom' })}
              >
                {lib.likedPosition === 'bottom' ? 'Liked Episodes: at bottom (click to move to top)' : 'Send Liked Episodes to bottom'}
              </button>
            )}
          </div>
          <div className="field" style={{ marginBottom: 0 }}>
            <label>Pinned subjects</label>
            <div className="row wrap">
              {subjects
                .filter((s) => lib.visibleSubjects.includes(s.id))
                .map((s) => {
                  const pinned = lib.pinnedSubjects.includes(s.id);
                  return (
                    <button key={s.id} className={`chip ${pinned ? 'on accent' : ''}`} onClick={() => lib.togglePinSubject(s.id)}>
                      <Pin size={13} fill={pinned ? 'currentColor' : 'none'} /> {s.short}
                    </button>
                  );
                })}
            </div>
          </div>
        </div>

        <div className="card-box">
          <h3>Your subjects</h3>
          <p>Tap to show or hide a subject in Your Library. Hidden subjects are still searchable.</p>
          <div className="onboard" style={{ position: 'static', background: 'none', padding: 0, overflow: 'visible' }}>
            <SubjectPicker selected={lib.visibleSubjects} onToggle={(id) => lib.toggleSubject(id)} />
          </div>
        </div>

        <div className="card-box">
          <h3>Voices</h3>
          <p>
            Episodes without an audio file are read aloud by your browser. Host 1 and Host 2 alternate on two-person transcripts. Voices named "Natural" or "Online" (Edge)
            and "Google" (Chrome) sound best.
          </p>
          {voices.length === 0 && <p className="muted">No voices found yet. Your browser may still be loading them.</p>}
          {(['voiceA', 'voiceB'] as const).map((k, i) => (
            <div className="field" key={k}>
              <label>Host {i + 1}</label>
              <div className="row">
                <select className="select" value={lib[k] ?? ''} onChange={(e) => lib.set({ [k]: e.target.value || undefined } as any)}>
                  <option value="">Automatic</option>
                  {voices.map((v) => (
                    <option key={v.name} value={v.name}>
                      {v.name} ({v.lang})
                    </option>
                  ))}
                </select>
                <button className="pill-btn outline" onClick={() => preview(lib[k])}>
                  Preview
                </button>
              </div>
            </div>
          ))}
          <div className="field">
            <label>Default speed</label>
            <div className="row wrap">
              {[0.75, 1, 1.25, 1.5, 1.75, 2].map((r) => (
                <button key={r} className={`chip ${rate === r ? 'on' : ''}`} onClick={() => setRate(r)}>
                  {r}×
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="card-box">
          <h3>Your data</h3>
          <p>Likes, playlists, progress and question marks are stored in this browser.</p>
          <div className="row wrap">
            <button
              className="pill-btn outline"
              onClick={() => {
                const data = JSON.stringify({ state: useLibrary.getState(), version: 1 }, null, 1);
                const a = document.createElement('a');
                a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
                a.download = 'ibfy-backup.json';
                a.click();
              }}
            >
              Export backup
            </button>
            <label className="pill-btn outline" style={{ cursor: 'pointer' }}>
              Restore backup
              <input
                type="file"
                accept=".json"
                hidden
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  try {
                    const j = JSON.parse(await f.text());
                    useLibrary.setState(j.state ?? j);
                    toast('Backup restored');
                  } catch {
                    toast('That file is not an IBfy backup');
                  }
                }}
              />
            </label>
            <button
              className="pill-btn outline"
              onClick={() => {
                if (confirm('Reset all progress and question marks? Likes and playlists are kept.')) {
                  lib.set({ progress: {}, questions: {}, listenedSeconds: {}, recent: [] });
                  toast('Progress reset');
                }
              }}
            >
              Reset progress
            </button>
            <button className="pill-btn outline" onClick={() => lib.set({ onboarded: false })}>
              Show welcome screen again
            </button>
            <button className="pill-btn outline" onClick={() => lib.set({ tourDismissed: false })}>
              Show the IBfy tour on Home
            </button>
          </div>
        </div>
        <p className="muted small" style={{ paddingBottom: 48 }}>
          IBfy is an independent study tool. It is not affiliated with or endorsed by the International Baccalaureate Organization.
        </p>
      </div>
    </Page>
  );
}

export function Wrapped() {
  const lib = useLibrary();
  const nav = useNavigate();
  const totalSec = Object.values(lib.listenedSeconds).reduce((a, b) => a + b, 0);
  const played = Object.entries(lib.progress).filter(([, p]) => p.done);
  const qs = Object.values(lib.questions);
  const got = qs.filter((q) => q.s === 'got').length;
  const days = [...Array(7)].map((_, i) => {
    const d = new Date(Date.now() - (6 - i) * 86400000);
    const key = d.toISOString().slice(0, 10);
    return { label: d.toLocaleDateString(undefined, { weekday: 'short' }), sec: lib.listenedSeconds[key] ?? 0 };
  });
  const maxDay = Math.max(60, ...days.map((d) => d.sec));
  const streak = (() => {
    let n = 0;
    for (let i = 0; ; i++) {
      const key = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
      if ((lib.listenedSeconds[key] ?? 0) > 60) n++;
      else if (i > 0) break;
      else continue;
      if (i > 365) break;
    }
    return n;
  })();
  // top topic by listened progress
  const topicCount = new Map<string, number>();
  for (const [id, p] of Object.entries(lib.progress)) {
    const t = allTracks.find((x) => x.id === id);
    if (t) topicCount.set(t.topicId, (topicCount.get(t.topicId) ?? 0) + (p.done ? p.dur : p.pos));
  }
  const topTopic = [...topicCount.entries()].sort((a, b) => b[1] - a[1])[0];
  const coverage = subjects
    .filter((s) => s.topics.length && lib.visibleSubjects.includes(s.id))
    .map((s) => {
      const tr = subjectTracks(s.id).filter((t) => t.available);
      const done = tr.filter((t) => lib.progress[t.id]?.done).length;
      return { s, done, total: tr.length };
    });

  return (
    <Page color="#ff8a1f" title="Study Wrapped">
      <div className="pad" style={{ paddingTop: 16 }}>
        <div className="kind" style={{ fontWeight: 700 }}>
          Your study, wrapped
        </div>
        <h1 style={{ fontSize: 'clamp(40px, 6vw, 80px)', fontWeight: 900, letterSpacing: '-.04em', margin: '8px 0 24px' }}>Study Wrapped</h1>
        <div className="stat-grid">
          <div className="stat" style={{ background: '#ff8a1f', color: '#000' }}>
            <span className="lbl">Minutes listened</span>
            <span className="big">{Math.round(totalSec / 60)}</span>
          </div>
          <div className="stat" style={{ background: '#5b2bd6' }}>
            <span className="lbl">Episodes finished</span>
            <span className="big">{played.length}</span>
          </div>
          <div className="stat" style={{ background: '#1c7ed6' }}>
            <span className="lbl">Questions you got</span>
            <span className="big">
              {got}
              <span style={{ fontSize: 20, opacity: 0.7 }}> / {qs.length} tried</span>
            </span>
          </div>
          <div className="stat" style={{ background: '#2f9e44' }}>
            <span className="lbl">Day streak</span>
            <span className="big">{streak}</span>
          </div>
          <div className="stat" style={{ background: '#c2255c' }}>
            <span className="lbl">Top topic</span>
            <span className="big" style={{ fontSize: 28, cursor: topTopic ? 'pointer' : undefined }} onClick={() => topTopic && nav(`/topic/${topTopic[0]}`)}>
              {topTopic ? topicMap.get(topTopic[0])?.name : 'Press play!'}
            </span>
          </div>
        </div>
        <div className="card-box" style={{ marginTop: 24 }}>
          <h3>This week</h3>
          <div className="week">
            {days.map((d) => (
              <div key={d.label}>
                <span>{Math.round(d.sec / 60)}m</span>
                <div className="b" style={{ height: `${(d.sec / maxDay) * 100}%` }} />
                <span>{d.label}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="card-box">
          <h3>Syllabus coverage</h3>
          <p>Episodes finished per subject</p>
          {coverage.map(({ s, done, total }) => (
            <div key={s.id} style={{ marginBottom: 16 }}>
              <div className="row" style={{ justifyContent: 'space-between', marginBottom: 6 }}>
                <b>{s.short}</b>
                <span className="muted">
                  {done} / {total} · {total ? Math.round((done / total) * 100) : 0}%
                </span>
              </div>
              <div className="qbar" style={{ width: '100%', height: 8 }}>
                <div style={{ width: `${total ? (done / total) * 100 : 0}%`, background: s.color }} />
              </div>
            </div>
          ))}
          <p className="muted small" style={{ margin: 0 }}>
            Total library: {plural(allTracks.filter((t) => t.available).length, 'episode')}, roughly{' '}
            {fmtLong(allTracks.filter((t) => t.available).reduce((a, t) => a + (t.words / 160) * 60, 0))} of listening across {plural(playlistMap.size, 'playlist')}.
          </p>
        </div>
      </div>
    </Page>
  );
}
