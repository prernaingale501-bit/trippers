import Link from 'next/link';
import { Eye, EyeOff, UserRound } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { api, ApiError, type Session } from '../../lib/wayline';

export default function WaylineAccount({ session, onSessionChange }: {
  session: Session | null;
  onSessionChange: (session: Session | null) => void;
}) {
  const [register, setRegister] = useState(false);
  const [visible, setVisible] = useState(false);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function run(action: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await action();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'The account request failed.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    if (register && fields.password !== fields.password_confirmation) {
      setError('The passwords must match.');
      return;
    }

    void run(async () => {
      const body = { ...fields, email: email.trim() };
      if (register) {
        await api('/register', { method: 'POST', body });
        form.reset();
        setVisible(false);
        setRegister(false);
        setMessage('Account created. Sign in to continue.');
      } else {
        try {
          const next = await api<Session>('/login', { method: 'POST', body });
          onSessionChange(next);
        } catch (problem) {
          if (problem instanceof ApiError && problem.status === 401) {
            throw new Error('That email address and password did not match. Try again.');
          }
          throw problem;
        }
      }
    });
  }

  function signOut() {
    if (!session) return;
    void run(async () => {
      try {
        await api('/logout', { method: 'POST' });
      } catch (problem) {
        if (!(problem instanceof ApiError) || problem.status !== 401) throw problem;
      }
      onSessionChange(null);
      setEmail('');
      setVisible(false);
      setMessage('Signed out.');
    });
  }

  return (
    <section className="wayline-account" aria-label={session ? 'Your account' : 'TripVerse sign-in'}>
      <div className="wayline-account-icon"><UserRound size={22} aria-hidden="true" /></div>
      {session ? (
        <>
          <h2>Your account</h2>
          <p className="muted">{session.user.name} · {session.user.email}</p>
          <Link className="primary" href="/bookings/">Manage bookings</Link>
          <button className="secondary" type="button" disabled={busy} onClick={signOut}>
            {busy ? 'Signing out…' : 'Sign out'}
          </button>
        </>
      ) : (
        <>
          <h2>{register ? 'Create an account' : 'Sign in'}</h2>
          <p className="muted">
            {register ? 'Create your TripVerse account to reserve and manage trips.' : 'Sign in to reserve trips and manage your bookings.'}
          </p>
          <form onSubmit={submit}>
            {register && <label className="dialog-field">Name<input name="name" required maxLength={100} autoComplete="name" /></label>}
            <label className="dialog-field">
              Email address
              <input name="email" type="email" required maxLength={255} autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" />
            </label>
            <div className="wayline-password">
              <label className="dialog-field">
                Password
                <input key={String(register)} name="password" type={visible ? 'text' : 'password'} required minLength={register ? 8 : undefined} maxLength={72} autoComplete={register ? 'new-password' : 'current-password'} />
              </label>
              <button className="wayline-password-toggle" type="button" aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible(!visible)}>
                {visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
              </button>
            </div>
            {register && <label className="dialog-field">Confirm password<input name="password_confirmation" type="password" required minLength={8} maxLength={72} autoComplete="new-password" /></label>}
            {error && <p className="wayline-account-error" role="alert">{error}</p>}
            {message && <p role="status">{message}</p>}
            <button className="primary" disabled={busy}>
              {busy ? (register ? 'Creating account…' : 'Signing in…') : register ? 'Register' : 'Sign in'}
            </button>
            <button className="wayline-account-switch" type="button" disabled={busy} onClick={() => {
              setRegister(!register);
              setVisible(false);
              setError('');
              setMessage('');
            }}>{register ? 'Use existing account' : 'Create account'}</button>
          </form>
        </>
      )}
      {session && error && <p className="wayline-account-error" role="alert">{error}</p>}
    </section>
  );
}
