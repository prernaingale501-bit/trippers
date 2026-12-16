'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  api, formatPaise, formatTripTime, searchWaylineTrips, ApiError,
  type Booking, type BookingPage, type Mode, type Route, type Session, type Trip, type User,
} from '../../lib/wayline';
import ProviderSearch from './ProviderSearch';
import FlightCheckout from './FlightCheckout';
import WaylineAccount from '../components/WaylineAccount';
import './bookings.css';

const modes: Mode[] = ['flight', 'train', 'bus'];
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
const routeName = (route: Route) => `${route.origin} → ${route.destination}`;

export default function BookingsPage() {
  const [tab, setTab] = useState<'search' | 'bookings' | 'compare' | 'flight-demo'>('search');
  const [routes, setRoutes] = useState<Route[]>([]);
  const [mode, setMode] = useState<Mode>('flight');
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [trips, setTrips] = useState<Trip[] | null>(null);
  const [selection, setSelection] = useState<{ trip: Trip; seats: number } | null>(null);
  const [resultsSeats, setResultsSeats] = useState(1);
  const [session, setSession] = useState<Session | null>(null);
  const [restoringSession, setRestoringSession] = useState(true);
  const [showAccount, setShowAccount] = useState(false);
  const [bookings, setBookings] = useState<BookingPage | null>(null);
  const [booking, setBooking] = useState<Booking | null>(null);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  function saveSession(next: Session | null) {
    setSession(next);
    if (!next) {
      setBooking(null);
      setBookings(null);
    }
  }

  useEffect(() => {
    let active = true;
    api<{ routes: Route[] }>('/locations')
      .then((data) => { if (active) setRoutes(data.routes); })
      .catch((problem: Error) => { if (active) setError(problem.message); });
    api<User>('/me').then((user) => {
      if (active) setSession({ user, expires_at: '' });
    }).catch((problem: Error) => {
      if (active && (problem as ApiError).status !== 401) setError(problem.message);
    }).finally(() => {
      if (active) setRestoringSession(false);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const tripId = Number(query.get('trip'));
    const seats = Number(query.get('seats'));
    if (!Number.isSafeInteger(tripId) || tripId < 1 || !Number.isInteger(seats) || seats < 1 || seats > 6) return;
    let active = true;
    api<{ trip: Trip }>(`/trips/${tripId}`).then(({ trip }) => {
      if (active) setSelection({ trip, seats });
    }).catch((problem: Error) => {
      if (active) setError(problem.message);
    });
    return () => { active = false; };
  }, []);

  async function run(action: () => Promise<void>, protectedRequest = false) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await action();
    } catch (problem) {
      if (protectedRequest && problem instanceof ApiError && problem.status === 401) {
        saveSession(null);
        setShowAccount(true);
        setError('Your session ended. Sign in again to continue.');
      } else setError(problem instanceof Error ? problem.message : 'The request failed.');
    } finally {
      setBusy(false);
      pending.current = false;
    }
  }

  const origins = [...new Set(routes.filter((route) => route.mode === mode).map((route) => route.origin))];
  const destinations = routes.filter((route) => route.mode === mode && route.origin === origin);

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const seats = Number(fields.get('seats'));
    void run(async () => {
      setTrips(null);
      setSelection(null);
      const data = await searchWaylineTrips({ mode, origin, destination }, String(fields.get('date')), seats);
      setTrips(data.trips);
      setResultsSeats(seats);
    });
  }

  async function loadBookings(page = 1, currentSession = session) {
    if (!currentSession) return;
    await run(async () => {
      setBookings(await api<BookingPage>(`/bookings?page=${page}`));
    });
  }

  function reserve(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session || !selection) return;
    const passengers = new FormData(event.currentTarget).getAll('passenger').map((name) => String(name).trim());
    if (passengers.some((name) => !name)) {
      setError('Enter a name for each passenger.');
      return;
    }
    void run(async () => {
      const { trip } = await api<{ trip: Trip }>(`/trips/${selection.trip.id}`);
      if (trip.available < passengers.length || trip.fare_paise !== selection.trip.fare_paise) {
        setSelection({ trip, seats: passengers.length });
        throw new Error('The fare or seat availability changed. Review the updated trip.');
      }
      try {
        setBooking(await api<Booking>('/bookings', {
          method: 'POST', body: { trip_id: trip.id, passengers },
        }));
      } catch (problem) {
        setSelection(null);
        if (!(problem instanceof ApiError) || problem.status >= 500) {
          throw new Error('Reservation status is unknown. Check My bookings before trying again.');
        }
        if (problem.status === 409) setTrips(null);
        throw problem;
      }
      setSelection(null);
      setTrips(null);
      setBookings(null);
      setTab('bookings');
      setMessage('Demo reservation created.');
    });
  }

  return (
    <main className="wrap wayline-bookings">
      <header>
        <Link href="/">← TripVerse home</Link>
        <h1>Travel bookings</h1>
        <p>Reserve a demo flight, train or bus trip, or compare provider results.</p>
      </header>
      <div className="chips">
        <button aria-pressed={tab === 'search'} disabled={busy} onClick={() => { setTab('search'); setBooking(null); }}>Find a trip</button>
        <button aria-pressed={tab === 'bookings'} disabled={busy || restoringSession} onClick={() => {
          setTab('bookings');
          if (session) void loadBookings();
          else setShowAccount(true);
        }}>My bookings</button>
        <button aria-pressed={tab === 'flight-demo'} disabled={busy} onClick={() => setTab('flight-demo')}>Flight checkout demo</button>
        <button aria-pressed={tab === 'compare'} disabled={busy || restoringSession} onClick={() => {
          setTab('compare');
          if (!session) setShowAccount(true);
        }}>Compare providers</button>
        {restoringSession ? <span role="status">Checking your session…</span> : session ? (
          <button disabled={busy} onClick={() => void run(async () => {
            await api('/logout', { method: 'POST' });
            saveSession(null);
            setMessage('Signed out.');
          }, true)}>Sign out {session.user.name}</button>
        ) : <button disabled={busy} onClick={() => setShowAccount(!showAccount)}>Sign in or register</button>}
      </div>
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
      {showAccount && !session && !restoringSession && (
        <div className="wayline-card">
          <WaylineAccount session={null} onSessionChange={(next) => {
            saveSession(next);
            setShowAccount(false);
            setError('');
            if (next && tab === 'bookings') void loadBookings(1, next);
            else setMessage('Signed in.');
          }} />
        </div>
      )}
      {tab === 'search' && <>
        {selection && (
          <form className="wayline-card wayline-form" key={selection.trip.id} onSubmit={reserve}>
            <h2>Reserve {routeName(selection.trip)}</h2>
            <p>{formatPaise(selection.trip.fare_paise * selection.seats)} total · {selection.trip.available} seats available</p>
            {session ? <>
              {Array.from({ length: selection.seats }, (_, index) => (
                <label key={index}>Passenger {index + 1}<input name="passenger" required maxLength={100} /></label>
              ))}
              <button className="primary" disabled={restoringSession || busy || selection.trip.available < selection.seats}>Confirm demo reservation</button>
            </> : !restoringSession && <>
              <p>Sign in to enter passenger names and reserve this trip.</p>
              {!showAccount && <button className="secondary" type="button" onClick={() => setShowAccount(true)}>Sign in to reserve</button>}
            </>}
          </form>
        )}
        <form className="wayline-card wayline-form" onSubmit={search}>
          <h2>Find demo trips</h2>
          <label>Transport<select value={mode} onChange={(event) => {
            setMode(event.target.value as Mode);
            setOrigin('');
            setDestination('');
          }}>{modes.map((option) => <option key={option}>{option}</option>)}</select></label>
          <label>Origin<select required value={origin} onChange={(event) => { setOrigin(event.target.value); setDestination(''); }}>
            <option value="">Choose an origin</option>
            {origins.map((option) => <option key={option}>{option}</option>)}
          </select></label>
          <label>Destination<select required value={destination} onChange={(event) => setDestination(event.target.value)}>
            <option value="">Choose a destination</option>
            {destinations.map((route) => <option key={route.destination}>{route.destination}</option>)}
          </select></label>
          <label>Departure date<input name="date" type="date" required min={today()} /></label>
          <label>Seats<input name="seats" type="number" required min={1} max={6} defaultValue={1} /></label>
          <button className="primary" disabled={busy || !routes.length}>Search trips</button>
        </form>
        {trips?.length === 0 && <p role="status">No trips have enough seats for that date.</p>}
        {trips?.map((trip) => (
          <article className="wayline-card wayline-row" key={trip.id}>
            <div><h3>{routeName(trip)}</h3><p>{formatTripTime(trip.departure_utc, trip.origin)} → {formatTripTime(trip.arrival_utc, trip.destination)}</p>
              <p>{formatPaise(trip.fare_paise)} per passenger · {trip.available} seats</p></div>
            <button className="secondary" disabled={busy} onClick={() => void run(async () => {
              const data = await api<{ trip: Trip }>(`/trips/${trip.id}`);
              setSelection({ trip: data.trip, seats: resultsSeats });
              if (!session && !restoringSession) setShowAccount(true);
            })}>Select trip</button>
          </article>
        ))}

      </>}
      {tab === 'bookings' && session && <>
        <h2>My bookings</h2>
        <button className="secondary" disabled={busy} onClick={() => void loadBookings()}>Refresh bookings</button>
        {booking && <article className="wayline-card">
          <h3>{routeName(booking.trip)}</h3>
          <p>{booking.status === 'reserved' ? 'Demo reservation' : 'Cancelled'} · {formatPaise(booking.total_paise)}</p>
          <p>Reference {booking.id}</p>
          <p>Passengers {booking.passengers.join(', ')}</p>
          {booking.status === 'reserved' && <button className="secondary" disabled={busy} onClick={() => {
            if (!window.confirm('Cancel this demo reservation?')) return;
            void run(async () => {
              setBooking(await api<Booking>(`/bookings/${encodeURIComponent(booking.id)}`, { method: 'DELETE' }));
              setBookings(null);
              setMessage('Reservation cancelled.');
            });
          }}>Cancel reservation</button>}
        </article>}
        {bookings?.data.length === 0 && <p>No reservations yet.</p>}
        {bookings?.data.map((item) => <article className="wayline-card wayline-row" key={item.id}>
          <div><h3>{routeName(item)}</h3><p>{formatTripTime(item.departure_utc, item.origin)} · {formatPaise(item.total_paise)} · {item.cancelled_at ? 'Cancelled' : 'Reserved'}</p></div>
          <button className="secondary" disabled={busy} onClick={() => void run(async () => {
            setBooking(await api<Booking>(`/bookings/${encodeURIComponent(item.id)}`));
          }, true)}>View booking</button>
        </article>)}
        {bookings && bookings.last_page > 1 && <div className="dialog-actions">
          <button className="secondary" disabled={busy || bookings.current_page <= 1} onClick={() => void loadBookings(bookings.current_page - 1)}>Previous page</button>
          <span>Page {bookings.current_page} of {bookings.last_page}</span>
          <button className="secondary" disabled={busy || bookings.current_page >= bookings.last_page} onClick={() => void loadBookings(bookings.current_page + 1)}>Next page</button>
        </div>}
      </>}
      {tab === 'compare' && session && <ProviderSearch busy={busy} run={run} />}
      {tab === 'flight-demo' && (session ? <FlightCheckout /> : <p>Sign in to explore the development flight checkout demo.</p>)}
    </main>
  );
}
