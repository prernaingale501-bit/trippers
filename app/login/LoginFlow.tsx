'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowLeft, Compass } from 'lucide-react';
import { api, type Session, type User } from '../../lib/wayline';
import WaylineAccount from '../components/WaylineAccount';

function safeReturnPath() {
  const raw = new URLSearchParams(window.location.search).get('returnTo') || '/';
  try {
    const target = new URL(raw, window.location.origin);
    if (target.origin !== window.location.origin || !target.pathname.startsWith('/') || raw.startsWith('//')) return '/';
    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return '/';
  }
}

export default function LoginFlow() {
  const [checking, setChecking] = useState(true);
  const [returnTo, setReturnTo] = useState('/');

  useEffect(() => {
    const destination = safeReturnPath();
    setReturnTo(destination);
    let active = true;
    api<User>('/me').then(() => {
      if (active) window.location.replace(destination);
    }).catch(() => {
      if (active) setChecking(false);
    });
    return () => { active = false; };
  }, []);

  function signedIn(session: Session | null) {
    if (session) window.location.replace(returnTo);
  }

  return (
    <main className="flight-login-page">
      <header className="flight-login-top"><Link href="/" className="flight-login-brand"><Compass size={21} /> TripVerse</Link><Link href={returnTo} className="flight-login-back"><ArrowLeft size={16} /> Back to search</Link></header>
      <section className="flight-login-card">
        <p className="eyebrow">TRIPVERSE ACCOUNT</p>
        <h1>Sign in to continue</h1>
        <p className="flight-login-copy">Your flight search will be waiting when you return. Sign in when you’re ready to continue booking.</p>
        {checking ? <p className="flight-login-check" role="status">Checking your account…</p> : <WaylineAccount session={null} onSessionChange={signedIn} />}
      </section>
    </main>
  );
}
