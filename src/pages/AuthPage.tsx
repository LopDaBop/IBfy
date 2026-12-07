import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowRight, Lock, LogIn, ShieldCheck, UserPlus } from 'lucide-react';
import { Logo } from '../components/Logo';
import { Page } from '../components/Page';
import { ADMIN_EMAIL, useAuth } from '../store/auth';
import { toast } from '../store/ui';

function AuthForm({ onSuccess, showGuestOption = false }: { onSuccess?: () => void; showGuestOption?: boolean }) {
  const auth = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [confirmGuest, setConfirmGuest] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      if (mode === 'login') {
        await auth.login(email, password);
        toast('Welcome back!');
      } else {
        await auth.register({ email, username, displayName, password });
        toast('Account created!');
      }
      onSuccess?.();
    } catch (error) {
      setErr((error as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-card">
      <div className="auth-brand">
        <Logo />
        <span>IBfy</span>
      </div>
      <h1>{mode === 'login' ? 'Log in to IBfy' : 'Create your IBfy account'}</h1>
      <p className="auth-sub">
        Listen to IB playlists, practice topic question banks, and save your progress across sessions.
      </p>

      <div className="auth-tabs">
        <button type="button" className={mode === 'login' ? 'on' : ''} onClick={() => (setMode('login'), setErr(null))}>
          <LogIn size={15} /> Log in
        </button>
        <button type="button" className={mode === 'register' ? 'on' : ''} onClick={() => (setMode('register'), setErr(null))}>
          <UserPlus size={15} /> Sign up
        </button>
      </div>

      {err && <div className="auth-err">{err}</div>}

      <form onSubmit={submit}>
        <div className="field">
          <label>Email</label>
          <input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@domain.com" />
        </div>

        {mode === 'register' && (
          <>
            <div className="field">
              <label>Username</label>
              <input
                className="input"
                required
                value={email.trim().toLowerCase() === ADMIN_EMAIL ? 'YaBoiPolygon' : username}
                disabled={email.trim().toLowerCase() === ADMIN_EMAIL}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="lowercase letters, numbers, _ or -"
              />
              <span className="hint">
                {email.trim().toLowerCase() === ADMIN_EMAIL
                  ? 'Verified creator/admin email — reserves @yaboipolygon.'
                  : 'Your public profile URL will be /u/<username>.'}
              </span>
            </div>
            <div className="field">
              <label>Display name</label>
              <input
                className="input"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder={email.trim().toLowerCase() === ADMIN_EMAIL ? 'YaBoiPolygon' : 'How your name appears'}
              />
            </div>
          </>
        )}

        <div className="field">
          <label>Password</label>
          <input
            className="input"
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 8 characters"
          />
        </div>

        <button className="pill-btn accent auth-submit" disabled={busy}>
          <Lock size={15} /> {busy ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Create account'}
        </button>
      </form>

      {showGuestOption && (
        <>
          <div className="auth-divider">
            <span>or</span>
          </div>
          {!confirmGuest ? (
            <button type="button" className="pill-btn outline auth-guest-btn" onClick={() => setConfirmGuest(true)}>
              Proceed without log in <ArrowRight size={15} />
            </button>
          ) : (
            <div className="auth-warn-box">
              <div className="auth-warn-head">
                <AlertTriangle size={16} />
                <b>Nothing will be saved to an account</b>
              </div>
              <p>
                In guest mode your subject choices, pins, custom images, playlists, and progress are only kept temporarily in this browser and will not sync across devices or logouts.
              </p>
              <div className="row" style={{ justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="pill-btn ghost" onClick={() => setConfirmGuest(false)}>
                  Go back
                </button>
                <button type="button" className="pill-btn white" onClick={() => auth.enterGuestMode()}>
                  Continue anyway
                </button>
              </div>
            </div>
          )}
        </>
      )}

      <div className="auth-foot">
        <ShieldCheck size={14} style={{ flex: 'none', marginTop: 2 }} />
        <span>
          {auth.cloud
            ? 'Secured with Supabase Auth & Row-Level Security.'
            : 'Local PBKDF2-SHA256 account isolation active.'}
        </span>
      </div>
    </div>
  );
}

/** Full-screen Spotify-style authentication gate shown before entering the app or subject picker. */
export function AuthGate() {
  return (
    <div className="auth-gate">
      <AuthForm showGuestOption />
    </div>
  );
}

export function AuthPage() {
  const nav = useNavigate();
  const auth = useAuth();

  if (auth.user) {
    return (
      <Page color="#ff8a1f" title="Account">
        <div className="pad" style={{ maxWidth: 560, paddingTop: 24 }}>
          <div className="card-box">
            <h3>Signed in as {auth.user.displayName}</h3>
            <p>
              @{auth.user.username} {auth.user.role === 'admin' && '· Admin / Creator'}
            </p>
            <div className="row wrap">
              <Link className="pill-btn accent" to={`/u/${auth.user.username}`}>
                View your profile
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
          </div>
        </div>
      </Page>
    );
  }

  return (
    <Page color="#ff8a1f" title="Log in">
      <div className="pad" style={{ display: 'flex', justifyContent: 'center', paddingTop: 16, paddingBottom: 48 }}>
        <AuthForm showGuestOption onSuccess={() => nav('/')} />
      </div>
    </Page>
  );
}
