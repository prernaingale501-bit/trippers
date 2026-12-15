'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { ApiError, formatPaise } from '../../lib/wayline';
import { flightMockApi as flightApi } from '../../lib/providers/flight-mock';

type FlightSegment = { segmentId: string; flightNumber: string; airline: string; origin: string; destination: string; departure: string; arrival: string; aircraft: string; durationMinutes: number };
type FlightOffer = { offerId: string; provider: string; expiresAt: string; segments: FlightSegment[]; cabin: string; availableSeats: number; baggage: { checkedKg: number; cabinKg: number }; price: { base: number; tax: number; total: number; currency: string } };
type Passenger = { passengerId: string; type: 'ADULT' | 'CHILD' | 'INFANT'; firstName: string; lastName: string; dateOfBirth: string };
type FlightBooking = { bookingId: string; status: string; ticketStatus: string; pnr: string; isMock: boolean; price: { total: number; currency: string }; passengers: Passenger[]; seats: { passengerId: string; seatNumber: string }[] };
type FlightSession = { sessionId: string; offerId: string; passengers: Passenger[]; contact?: { email: string; phone: string }; quote?: { quoteId: string; price: { total: number } }; paymentId?: string };
type Seat = { number: string; price: number; status: string; seatOfferId: string; row: number; column: string };
type AddOn = { id: string; type: string; name: string; price: number; currency: string };

export default function FlightCheckout() {
  const [airports, setAirports] = useState<{ code: string; city: string; name: string }[]>([]);
  const [origin, setOrigin] = useState('BOM');
  const [destination, setDestination] = useState('DEL');
  const [date, setDate] = useState('');
  const [offers, setOffers] = useState<FlightOffer[]>([]);
  const [offer, setOffer] = useState<FlightOffer | null>(null);
  const [session, setSession] = useState<FlightSession | null>(null);
  const [seats, setSeats] = useState<Seat[]>([]);
  const [passengers, setPassengers] = useState<Passenger[]>([]);
  const [addOns, setAddOns] = useState<AddOn[]>([]);
  const [selectedAddOns, setSelectedAddOns] = useState<string[]>([]);
  const [booking, setBooking] = useState<FlightBooking | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const mockEnabled = process.env.NODE_ENV !== 'production';

  useEffect(() => {
    flightApi<{ data: typeof airports }>('/airports/search?q=').then((result) => setAirports(result.data)).catch((problem: Error) => setError(problem.message));
  }, []);

  async function action(run: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await run();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Flight checkout failed.');
    } finally {
      setBusy(false);
    }
  }

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void action(async () => {
      setOffer(null);
      setSession(null);
      setBooking(null);
      const result = await flightApi<{ data: { offers: FlightOffer[] } }>('/flights/search', {
        method: 'POST',
        body: {
          origin, destination, departureDate: date,
          returnDate: form.get('returnDate') || null,
          adults: Number(form.get('adults')),
          children: Number(form.get('children')),
          infants: Number(form.get('infants')),
          cabin: String(form.get('cabin')).toUpperCase(),
          tripType: form.get('tripType') === 'round' ? 'ROUND_TRIP' : 'ONE_WAY',
        },
      });
      setOffers(result.data.offers);
      if (!result.data.offers.length) setMessage('No matching flight offers. Try another date or route.');
    });
  }

  async function chooseOffer(selected: FlightOffer) {
    await action(async () => {
      const [fresh] = await Promise.all([
        flightApi<{ data: FlightOffer }>(`/flights/offers/${encodeURIComponent(selected.offerId)}`),
        flightApi('/flights/reprice', { method: 'POST', body: { offerId: selected.offerId } }),
      ]);
      const created = await flightApi<{ data: FlightSession }>('/bookings/session', {
        method: 'POST', body: { offerId: selected.offerId },
      });
      const people = Array.from({ length: Number((document.querySelector('[name=adults]') as HTMLInputElement)?.value || 1) }, (_, index) => ({
        passengerId: `pax_${index + 1}`, type: 'ADULT' as const, firstName: '', lastName: '', dateOfBirth: '',
      }));
      setOffer(fresh.data);
      setSession(created.data);
      setPassengers(people);
      const ancillaryResponse = await flightApi<{ data: AddOn[] }>(`/flights/offers/${encodeURIComponent(selected.offerId)}/ancillaries`);
      setAddOns(ancillaryResponse.data);
      const maps = await Promise.all(fresh.data.segments.map((segment) =>
        flightApi<{ data: { segmentId: string; seats: Seat[] } }>(`/flights/offers/${encodeURIComponent(selected.offerId)}/seat-map?segmentId=${encodeURIComponent(segment.segmentId)}`),
      ));
      setSeats(maps.flatMap((map) => map.data.seats));
    });
  }

  async function savePassengerData(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) return;
    const form = new FormData(event.currentTarget);
    const people = passengers.map((passenger, index) => ({
      ...passenger,
      firstName: String(form.get(`firstName${index}`)),
      lastName: String(form.get(`lastName${index}`)),
      dateOfBirth: String(form.get(`dateOfBirth${index}`)),
    }));
    await action(async () => {
      await flightApi('/bookings/passengers', { method: 'POST', body: {
        sessionId: session.sessionId, passengers: people,
        contact: { email: String(form.get('email')), phone: String(form.get('phone')) },
      } });
      const selections = people.map((person, index) => {
        const seatNumber = String(form.get(`seat${index}`) || '');
        if (!seatNumber) return null;
        const seat = seats.find((item) => item.number === seatNumber);
        const segment = offer?.segments[0];
        return seat && segment ? flightApi('/bookings/seat-selection', { method: 'POST', body: {
          sessionId: session.sessionId, passengerId: person.passengerId,
          segmentId: segment.segmentId, seatNumber: seat.number, seatOfferId: seat.seatOfferId,
        } }) : null;
      }).filter(Boolean);
      await Promise.all(selections);
      const items = selectedAddOns.map((addonId) => ({
        id: addonId, passengerId: people[0].passengerId, segmentId: offer!.segments[0].segmentId, quantity: 1,
      }));
      await flightApi('/bookings/ancillaries', { method: 'POST', body: { sessionId: session.sessionId, items } });
      const quote = await flightApi<{ data: FlightSession['quote'] }>('/bookings/review', { method: 'POST', body: { sessionId: session.sessionId } });
      const payment = await flightApi<{ data: { paymentId: string } }>('/payments/create-order', { method: 'POST', body: { sessionId: session.sessionId, quoteId: quote.data!.quoteId } });
      setSession({ ...session, passengers: people, quote: quote.data!, paymentId: payment.data.paymentId });
      setMessage(`Reviewed total ${formatPaise(quote.data!.price.total)}. Payment order created.`);
    });
  }

  async function completePayment() {
    if (!session?.paymentId) return;
    await action(async () => {
      await flightApi('/payments/mock-complete', { method: 'POST', body: { paymentId: session.paymentId, outcome: 'SUCCESS' } });
      const result = await flightApi<{ data: FlightBooking }>('/bookings/confirm', {
        method: 'POST', idempotencyKey: crypto.randomUUID(),
        body: { sessionId: session.sessionId, paymentId: session.paymentId },
      });
      setBooking(result.data);
      setMessage('Development mock booking confirmed. This is not a valid airline ticket.');
    });
  }

  async function refreshBookings() {
    await action(async () => {
      const result = await flightApi<{ data: { items: FlightBooking[] } }>('/bookings');
      const item = result.data.items[0];
      if (!item) return setMessage('No flight checkouts yet.');
      const detail = await flightApi<{ data: FlightBooking }>(`/bookings/${encodeURIComponent(item.bookingId)}`);
      setBooking(detail.data);
    });
  }

  async function cancelAndRefund() {
    if (!booking) return;
    await action(async () => {
      const key = crypto.randomUUID();
      await flightApi(`/bookings/${encodeURIComponent(booking.bookingId)}/cancel`, {
        method: 'POST', idempotencyKey: key, body: { reason: 'CHANGE_OF_PLANS' },
      });
      const refund = await flightApi<{ data: { refundId: string; amount: number } }>(
        `/bookings/${encodeURIComponent(booking.bookingId)}/refund`,
        { method: 'POST', idempotencyKey: crypto.randomUUID(), body: { reason: 'CANCELLATION' } },
      );
      const status = await flightApi<{ data: { status: string } }>(`/refunds/${encodeURIComponent(refund.data.refundId)}`);
      setMessage(`Mock cancellation requested. Refund status: ${status.data.status} · ${formatPaise(refund.data.amount)}`);
    });
  }

  return <section className="wayline-card wayline-flight-checkout">
    <h2>Flight search and checkout demo</h2>
    <p>Development simulation only. Any seats, payment, booking reference or ticket shown here is mock data.</p>
    {error && <p role="alert">{error}</p>}
    {message && <p role="status">{message}</p>}
    <form className="wayline-form" onSubmit={search}>
      <label>From airport<select value={origin} onChange={(event) => setOrigin(event.target.value)}>{airports.map((airport) => <option key={airport.code} value={airport.code}>{airport.city} ({airport.code})</option>)}</select></label>
      <label>To airport<select value={destination} onChange={(event) => setDestination(event.target.value)}>{airports.map((airport) => <option key={airport.code} value={airport.code}>{airport.city} ({airport.code})</option>)}</select></label>
      <label>Trip type<select name="tripType"><option value="one">One way</option><option value="round">Round trip</option></select></label>
      <label>Departure date<input name="departureDate" type="date" required value={date} min={new Date().toISOString().slice(0,10)} onChange={(event) => setDate(event.target.value)} /></label>
      <label>Return date<input name="returnDate" type="date" /></label>
      <label>Adults<input name="adults" type="number" min="1" max="6" defaultValue="1" /></label>
      <label>Children<input name="children" type="number" min="0" max="6" defaultValue="0" /></label>
      <label>Infants<input name="infants" type="number" min="0" max="6" defaultValue="0" /></label>
      <label>Cabin<select name="cabin"><option>Economy</option><option>Premium economy</option><option>Business</option><option>First</option></select></label>
      <button className="primary" disabled={busy}>Search flights</button>
    </form>
    {offers.map((item) => <article className="wayline-card wayline-row" key={item.offerId}>
      <div><strong>{item.segments.map((segment) => `${segment.airline} ${segment.flightNumber}`).join(' · ')}</strong>
        <p>{item.segments.map((segment) => `${segment.origin} → ${segment.destination}`).join(' · ')}</p>
        <p>{formatPaise(item.price.total)} · {item.availableSeats} seats · {item.baggage.checkedKg} kg checked baggage</p></div>
      <button className="secondary" disabled={busy} onClick={() => void chooseOffer(item)}>Select offer</button>
    </article>)}
    {offer && session && <form className="wayline-form" onSubmit={savePassengerData}>
      <h3>Passenger and seat selection</h3>
      {passengers.map((person, index) => <fieldset key={person.passengerId}>
        <legend>Passenger {index + 1}</legend>
        <label>First name<input required name={`firstName${index}`} /></label>
        <label>Last name<input required name={`lastName${index}`} /></label>
        <label>Date of birth<input required type="date" name={`dateOfBirth${index}`} /></label>
        <label>Seat<select name={`seat${index}`}><option value="">Skip seat selection</option>{seats.filter((seat) => seat.status === 'AVAILABLE').map((seat) => <option key={seat.number} value={seat.number}>{seat.number} · {seat.column} · {seat.price ? formatPaise(seat.price) : 'Free'}</option>)}</select></label>
      </fieldset>)}
      <label>Contact email<input required type="email" name="email" /></label>
      <label>Contact phone<input required name="phone" type="tel" /></label>
      <fieldset><legend>Meals and baggage</legend>{addOns.map((item) => <label key={item.id}><input type="checkbox" checked={selectedAddOns.includes(item.id)} onChange={(event) => setSelectedAddOns((current) => event.target.checked ? [...current, item.id] : current.filter((id) => id !== item.id))} /> {item.name} · {formatPaise(item.price)}</label>)}</fieldset>
      <button className="primary" disabled={busy}>Review and create mock payment order</button>
    </form>}
    {session?.paymentId && mockEnabled && !booking && <button className="primary" disabled={busy} onClick={() => void completePayment()}>Simulate development payment</button>}
    {booking && <article className="wayline-card">
      <h3>Mock flight booking · {booking.status}</h3><p>Reference {booking.pnr} · {formatPaise(booking.price.total)}</p>
      <p>Ticket status {booking.ticketStatus}. This sample ticket is not valid for travel.</p>
      <button className="secondary" disabled={busy} onClick={() => void cancelAndRefund()}>Simulate cancellation and refund</button>
    </article>}
    <button className="secondary" disabled={busy} onClick={() => void refreshBookings()}>My flight demo bookings</button>
  </section>;
}
