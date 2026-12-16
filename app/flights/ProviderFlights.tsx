'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, Plane, Search } from 'lucide-react';
import { api, searchWaylineTrips, formatPaise, formatTripTime, type Trip, type Session, type User } from '../../lib/wayline';
import { searchComparison, type ComparisonResult } from '../../lib/providers/comparison';
import FlightCheckout from '../bookings/FlightCheckout';
import '../bookings/bookings.css';

type FlightQuery = Record<string, string>;
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? '';
const appPath = (path: string) => `${basePath}${path}`;

function resultsPath(query: FlightQuery, additions: Record<string, string> = {}) {
  const next = new URLSearchParams(query);
  Object.entries(additions).forEach(([key, value]) => next.set(key, value));
  return appPath(`/flights/?${next.toString()}`);
}

function loginPath(returnTo: string) {
  return appPath(`/login/?${new URLSearchParams({ returnTo })}`);
}

export default function FlightsPage() {
  const [query, setQuery] = useState<FlightQuery | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [comparison, setComparison] = useState<ComparisonResult | null>(null);
  const [error, setError] = useState('');
  const [providerError, setProviderError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [demo, setDemo] = useState(false);

  useEffect(() => {
    const params = Object.fromEntries(new URLSearchParams(window.location.search));
    setQuery(params);
    if (params.demo === '1') setDemo(true);
    api<User>('/me').then((user) => setSession({ user, expires_at: '' })).catch(() => {}).finally(() => setAuthReady(true));
    if (!params.from || !params.to || !params.date) {
      setLoading(false);
      return;
    }
    searchWaylineTrips({ mode: 'flight', origin: params.from, destination: params.to }, params.date, Number(params.adults || 1))
      .then((result) => setTrips(result.trips))
      .catch((problem) => setError(problem instanceof Error ? problem.message : 'Flights could not load.'))
      .finally(() => setLoading(false));
  }, []);

  async function compare() {
    if (!query || busy) return;
    if (!session) {
      window.location.assign(loginPath(resultsPath(query)));
      return;
    }
    setBusy(true);
    setProviderError('');
    setComparison(null);
    try {
      setComparison(await searchComparison('flight', {
        origin: query.origin,
        destination: query.destination,
        departure_date: query.date,
        adults: query.adults || '1',
      }));
    } catch (problem) {
      setProviderError(problem instanceof Error ? problem.message : 'Price comparison failed.');
    } finally {
      setBusy(false);
    }
  }

  function bookTrip(trip: Trip) {
    if (!query) return;
    if (session) {
      if (process.env.NODE_ENV === 'production') {
        const booking = appPath(`/bookings/?${new URLSearchParams({ trip: String(trip.id), seats: query.adults || '1' })}`);
        window.location.assign(booking);
        return;
      }
      setDemo(true);
      return;
    }
    const returnTo = resultsPath(query, { bookTrip: String(trip.id) });
    window.location.assign(loginPath(returnTo));
  }

  function startDemo() {
    if (!query) return;
    if (session) {
      setDemo(true);
      return;
    }
    window.location.assign(loginPath(resultsPath(query, { demo: '1' })));
  }

  function startUiPreview() {
    if (!query) return;
    setQuery({ ...query, preview: '1' });
    setDemo(true);
  }

  return (
    <main className="flight-page wrap">
      <nav className="flight-nav" aria-label="TripVerse navigation"><Link className="flight-nav-brand" href="/">TripVerse.</Link><div className="flight-nav-links"><Link href="/">Home</Link><Link href="/flights/" aria-current="page">Flights</Link><Link href="/">Explore</Link><Link href="/bookings/">My Trips</Link><Link href="/login/">Log in</Link></div></nav>
      <header className="flight-hero">
        <Link href="/">← TripVerse home</Link>
        <p className="eyebrow">FLIGHT SEARCH</p>
        <h1>{query?.from || 'Find flights'} {query?.to ? `→ ${query.to}` : ''}</h1>
        <p>{query?.date} · {query?.adults || 1} traveller{query?.adults === '1' ? '' : 's'} · {query?.cabin || 'Economy'}</p>
        <Link href="/bookings/">My Trips</Link>
      </header>
      <div className="flight-row flight-result-actions">
        <span><Plane size={17} /> Browse available flights</span>
        <button className="secondary" onClick={startUiPreview}>Preview all booking steps</button>
        {process.env.NODE_ENV !== 'production' && <button className="secondary" onClick={startDemo}>Full checkout simulator</button>}
      </div>

      {query && !query.date && !demo ? <FlightCheckout initial={query} /> : demo ? <>{query?.preview === '1' && query ? <FlightCheckout initial={query} /> : authReady && session && query ? <FlightCheckout initial={query} /> : <p role="status">Returning to checkout…</p>}</> : <>
        <section className="flight-result">
          <div className="flight-result-heading"><div><p className="eyebrow">AVAILABLE TRIPS</p><h2>Choose your flight</h2></div><span>{trips.length} option{trips.length === 1 ? '' : 's'}</span></div>
          <p>Browse flights freely. Sign-in is only needed when you choose to continue with a booking.</p>
          {loading ? <p role="status">Searching flights…</p> : error ? <p role="alert">{error}</p> : !trips.length ? <p>No demo flights are available for this route and date.</p> : trips.map((trip) => {
            const selectedForBooking = query?.bookTrip === String(trip.id);
            return <article className="flight-result flight-row flight-offer" key={trip.id}>
              <div className="flight-offer-route"><span className="flight-offer-icon"><Plane size={18} /></span><div><strong>{trip.origin} <ArrowRight size={14} /> {trip.destination}</strong><p>{formatTripTime(trip.departure_utc, trip.origin)} — {formatTripTime(trip.arrival_utc, trip.destination)}</p><small>{trip.available} seats available · Demo reservation</small></div></div>
              <strong className="flight-offer-price">{formatPaise(trip.fare_paise * Number(query?.adults || 1))}<small> total</small></strong>
              <button className="primary" disabled={!authReady} onClick={() => bookTrip(trip)}>{!authReady ? 'Loading…' : selectedForBooking && session ? 'Continue booking' : 'Book flight'} <ArrowRight size={15} /></button>
            </article>;
          })}
          {query?.bookTrip && !session && authReady && <p className="flight-return-note" role="status">Your flight search is ready. Choose “Book flight” to continue.</p>}
        </section>

        <section className="flight-result flight-comparison">
          <div><p className="eyebrow">MORE FARE OPTIONS</p><h2>Compare external flight prices</h2><p>External offers are for comparison and cannot be reserved here.</p></div>
          <button className="secondary" disabled={busy || !query?.origin} onClick={compare}>{busy ? 'Searching…' : session ? <><Search size={15} /> Compare prices</> : 'Continue to price comparison'}</button>
          {providerError && <p role="alert">{providerError}</p>}
          {comparison && <><p>Checked {comparison.searchedAt || 'just now'}</p>{!comparison.items.length && <p>No matching offers.</p>}{comparison.items.map((item, index) => <article className="flight-result flight-row" key={`${item.title}-${index}`}><div><strong>{item.title}</strong>{item.details.map((detail, detailIndex) => <p key={detailIndex}>{detail}</p>)}</div><strong>{item.price?.currency} {item.price?.amount}</strong><span>Search only</span></article>)}</>}
        </section>
      </>}
    </main>
  );
}
