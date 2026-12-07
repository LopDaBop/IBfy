import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, ShieldCheck, UserPlus, LogIn } from 'lucide-react';
import { Page } from '../components/Page';
import { ADMIN_EMAIL, useAuth } from '../store/auth';
import { toast } from '../store/ui';

export function AuthPage() {
  const nav = useNavigate();
  const auth = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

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
      const me = useAuth.getState().user;
      nav(me ? `/u/${me.username}` : '/');
    } catch (error) {
      setErr((error as Error).message);
    } finally {
      setBusy(false);
    }
  };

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
    <Page color="#ff8a1f" title={mode === 'login' ? 'Sign in' : 'Create account'}>
      <div className="pad" style={{ maxWidth: 520, paddingTop: 20, paddingBottom: 48 }}>
        <div className="row" style={{ marginBottom: 20 }}>
          <button className={`chip ${mode === 'login' ? 'on' : ''}`} onClick={() => (setMode('login'), setErr(null))}>
            <LogIn size={14} /> Sign in
          </button>
          <button className={`chip ${mode === 'register' ? 'on' : ''}`} onClick={() => (setMode('register'), setErr(null))}>
            <UserPlus size={14} /> Create account
          </button>
        </div>

        <form className="card-box" onSubmit={submit}>
          <h2 style={{ margin: '0 0 6px', fontSize: 26, fontWeight: 900 }}>
            {mode === 'login' ? 'Sign in to IBfy' : 'Create your IBfy account'}
          </h2>
          <p className="muted" style={{ marginBottom: 20 }}>
            Your pinned subjects, custom cover images, progress, question marks, and playlists stay saved to your account.
          </p>

          {err && (
            <div style={{ background: 'rgba(242,84,91,.16)', border: '1px solid var(--hard)', color: '#ffd4d6', padding: '10px 12px', borderRadius: 6, marginBottom: 16 }}>
              {err}
            </div>
          )}

          <div className="field">
            <label>Email</label>
            <input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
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
                    ? 'Verified creator/admin email detected — reserves @yaboipolygon.'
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

          <button className="pill-btn accent" style={{ height: 44, padding: '0 28px', width: '100%', justifyContent: 'center' }} disabled={busy}>
            <Lock size={15} /> {busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}
          </button>

          <div className="muted small row" style={{ marginTop: 16, alignItems: 'flex-start', gap: 8 }}>
            <ShieldCheck size={16} style={{ flex: 'none', marginTop: 2 }} />
            <span>
              {auth.cloud
                ? 'Cloud Auth & Row-Level Security active (Supabase): your account, profile, and public/private playlists sync across devices.'
                : 'Local secure mode: passwords are hashed with PBKDF2-SHA256 in your browser and each account has isolated storage. Add VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY to enable cross-device cloud sync.'}
            </span>
          </div>
        </form>
      </div>
    </Page>
  );
}
