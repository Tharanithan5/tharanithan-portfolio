import { useEffect, useState, type FormEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import { KeyRound, Lock, LogIn, ShieldAlert } from 'lucide-react';
import { getSupabase, isSupabaseConfigured } from '../lib/supabase';
import { ToastProvider } from './Toast';
import { Dashboard } from './Dashboard';

type Gate = 'loading' | 'signed-out' | 'not-admin' | 'admin' | 'recovery';

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="auth">
      <div className="auth__glow" aria-hidden="true" />
      <div className="auth__card">
        <div className="auth__brand">
          <span className="brand-mark">TT</span>
          <span>Portfolio Admin</span>
        </div>
        {children}
      </div>
    </div>
  );
}

function SetupNotice() {
  return (
    <Shell>
      <h1>Connect Supabase first</h1>
      <p className="muted">
        The dashboard needs your Supabase project. Create a <code>.env</code> file next to <code>package.json</code> with:
      </p>
      <pre className="codeblock">{`VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key`}</pre>
      <p className="muted">
        Then restart <code>npm run dev</code> (or rebuild). Full steps are in <code>README.md</code> → “Admin dashboard”.
      </p>
      <a className="abtn abtn--ghost" href="./">
        ← Back to the portfolio
      </a>
    </Shell>
  );
}

function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [mode, setMode] = useState<'login' | 'reset'>('login');
  const [sent, setSent] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const sb = getSupabase()!;
    setBusy(true);
    setError('');
    if (mode === 'reset') {
      const { error } = await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.href.split('#')[0] });
      setBusy(false);
      if (error) setError(error.message);
      else setSent(true);
      return;
    }
    const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    // Same message for every failure: never reveal whether an email exists.
    if (error) setError(error.status === 429 ? 'Too many attempts. Please wait a minute and try again.' : 'Email or password is incorrect.');
  };

  return (
    <Shell>
      <h1>{mode === 'login' ? 'Sign in' : 'Reset password'}</h1>
      <p className="muted">{mode === 'login' ? 'Manage your projects. Only administrators can sign in here.' : 'We’ll email you a link to choose a new password.'}</p>
      {sent ? (
        <p className="notice">If that address belongs to an admin, a reset link is on its way.</p>
      ) : (
        <form onSubmit={submit} className="auth__form">
          <label className="afield">
            <span>Email</span>
            <input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          {mode === 'login' && (
            <label className="afield">
              <span>Password</span>
              <input type="password" autoComplete="current-password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
            </label>
          )}
          {error && (
            <p className="form-alert" role="alert">
              {error}
            </p>
          )}
          <button className="abtn abtn--primary" type="submit" disabled={busy}>
            {mode === 'login' ? <LogIn size={18} aria-hidden="true" /> : <KeyRound size={18} aria-hidden="true" />}
            {busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Send reset link'}
          </button>
        </form>
      )}
      <button type="button" className="linkish" onClick={() => (setMode(mode === 'login' ? 'reset' : 'login'), setSent(false), setError(''))}>
        {mode === 'login' ? 'Forgot your password?' : '← Back to sign in'}
      </button>
    </Shell>
  );
}

function NewPassword({ onDone }: { onDone: () => void }) {
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (pw.length < 10) return setError('Use at least 10 characters.');
    if (pw !== pw2) return setError('The two passwords don’t match.');
    setBusy(true);
    const { error } = await getSupabase()!.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) setError(error.message);
    else onDone();
  };
  return (
    <Shell>
      <h1>Choose a new password</h1>
      <form onSubmit={submit} className="auth__form">
        <label className="afield">
          <span>New password</span>
          <input type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
        </label>
        <label className="afield">
          <span>Repeat it</span>
          <input type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
        </label>
        {error && (
          <p className="form-alert" role="alert">
            {error}
          </p>
        )}
        <button className="abtn abtn--primary" type="submit" disabled={busy}>
          <Lock size={18} aria-hidden="true" /> Save password
        </button>
      </form>
    </Shell>
  );
}

function NotAdmin({ email }: { email?: string }) {
  return (
    <Shell>
      <ShieldAlert size={32} className="accent" aria-hidden="true" />
      <h1>No admin access</h1>
      <p className="muted">
        {email ? <strong>{email}</strong> : 'This account'} is signed in but isn’t on the admin list. Add it with the SQL in <code>README.md</code> → “Make
        yourself an admin”, then reload.
      </p>
      <button type="button" className="abtn abtn--ghost" onClick={() => getSupabase()!.auth.signOut()}>
        Sign out
      </button>
    </Shell>
  );
}

function Gatekeeper() {
  const [gate, setGate] = useState<Gate>('loading');
  const [session, setSession] = useState<Session | null>(null);

  useEffect(() => {
    const sb = getSupabase()!;
    let alive = true;
    const check = async (s: Session | null) => {
      if (!alive) return;
      setSession(s);
      if (!s) return setGate('signed-out');
      // Server-side check: the same function the database policies use.
      const { data, error } = await sb.rpc('is_admin');
      if (!alive) return;
      setGate(!error && data === true ? 'admin' : 'not-admin');
    };
    sb.auth.getSession().then(({ data }) => check(data.session));
    const { data: sub } = sb.auth.onAuthStateChange((event, s) => {
      if (event === 'PASSWORD_RECOVERY') {
        setSession(s);
        setGate('recovery');
        return;
      }
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') {
        // Defer so we never call Supabase inside its own auth callback.
        window.setTimeout(() => check(s), 0);
      }
    });
    return () => {
      alive = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  if (gate === 'loading')
    return (
      <div className="auth">
        <div className="spinner" role="status" aria-label="Loading" />
      </div>
    );
  if (gate === 'recovery') return <NewPassword onDone={() => setGate('loading')} />;
  if (gate === 'signed-out') return <Login />;
  if (gate === 'not-admin') return <NotAdmin email={session?.user.email} />;
  return <Dashboard email={session?.user.email ?? ''} />;
}

export function AdminApp() {
  if (!isSupabaseConfigured) return <SetupNotice />;
  return (
    <ToastProvider>
      <Gatekeeper />
    </ToastProvider>
  );
}
