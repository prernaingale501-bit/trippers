'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowRight, BadgeCheck, Check, CircleCheck, CreditCard, Luggage, Plane, Utensils, X } from 'lucide-react';
import { formatPaise } from '../../lib/wayline';
import { flightMockApi as api } from '../../lib/providers/flight-mock';
import { cities } from '../../lib/travel';

type Segment = { segmentId: string; airline: string; flightNumber: string; origin: string; destination: string; departure: string; arrival: string; aircraft: string; durationMinutes: number };
type Offer = { offerId: string; segments: Segment[]; price: { total: number; base?: number; tax?: number }; availableSeats: number; baggage: { checkedKg: number; cabinKg: number } };
type Seat = { number: string; row: number; column: string; status: string; price: number; seatOfferId: string };
type Person = { passengerId: string; type: string; firstName: string; lastName: string; dateOfBirth: string };
type Addon = { id: string; name: string; price: number; type: string };
type Quote = { quoteId: string; price: { fare: number; seats: number; ancillaries: number; fee: number; total: number } };
type Booking = { bookingId: string; pnr: string; status: string; ticketStatus: string; price: { total: number }; passengers: Person[] };
type Ticket = { ticketNumber: string; pnr: string; status: string };
type Contact = { email: string; phone: string };

const post = <T,>(path: string, body: object, key?: string) => api<{ data: T }>(path, { method: 'POST', body, idempotencyKey: key }).then((response) => response.data);
const get = <T,>(path: string) => api<{ data: T }>(path).then((response) => response.data);
const stages = ['Flight selection', 'Fare revalidation', 'Passenger details', 'Seat selection', 'Meals & baggage', 'Booking review', 'Payment', 'Booking confirmation', 'E-ticket', 'My Trips'];
const tripType = (type?: string) => type === 'Round trip' ? 'ROUND_TRIP' : type === 'Multi-city' ? 'MULTI_CITY' : 'ONE_WAY';
const dateText = (value: string) => new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(value));

export default function FlightCheckout({ initial, onDuration }: { initial?: Record<string, string>; onDuration?: (minutes:number)=>void }) {
  const [cabin3d, setCabin3d] = useState(false); const [angle,setAngle]=useState(18);
  const [step, setStep] = useState(initial?.date ? 1 : 0);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [offer, setOffer] = useState<Offer | null>(null);
  const [priceChanged, setPriceChanged] = useState(false);
  const [sessionId, setSessionId] = useState('');
  const [people, setPeople] = useState<Person[]>([]);
  const [contact, setContact] = useState<Contact>({ email: '', phone: '' });
  const [seatMaps, setSeatMaps] = useState<Record<string, Seat[]>>({});
  const [extras, setExtras] = useState<Addon[]>([]);
  const [chosenSeats, setChosenSeats] = useState<Record<string, Seat>>({});
  const [chosenAddons, setChosenAddons] = useState<Record<string, boolean>>({});
  const [passengerIndex, setPassengerIndex] = useState(0);
  const [segmentIndex, setSegmentIndex] = useState(0);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [paymentId, setPaymentId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [booking, setBooking] = useState<Booking | null>(null);
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [history, setHistory] = useState<Booking[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sort, setSort] = useState('price');
  const [trip, setTrip] = useState('ONE_WAY');
  const [previewMode, setPreviewMode] = useState(false);
  const lock = useRef(false);
  const confirmationKey = useRef('');
  const initialSearchStarted = useRef(false);
  const passengerCount = useRef(1);

  async function run(action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try { await action(); }
    catch (problem) { setError(problem instanceof Error ? problem.message : 'The request could not be completed.'); }
    finally { lock.current = false; setBusy(false); }
  }

  async function searchFlights(fields: Record<string, FormDataEntryValue | string>, selectedTrip: string) {
    await run(async () => {
      setOffers([]); setOffer(null); setBooking(null); setTicket(null);
      const adults = Number(fields.adults || 1);
      passengerCount.current = adults;
      const result = await post<{ offers: Offer[] }>('/flights/search', {
        origin: fields.origin, destination: fields.destination,
        departureDate: fields.departureDate, adults, children: 0, infants: 0,
        tripType: selectedTrip,
        returnDate: selectedTrip === 'ROUND_TRIP' ? fields.returnDate : null,
        ...(selectedTrip === 'MULTI_CITY' ? { origin2: fields.origin2, destination2: fields.destination2, date2: fields.date2 } : {}),
      });
      setOffers(result.offers);
      if (!result.offers.length) setError('No sample flights were returned for these dates.');
      setStep(1);
    });
  }

  function previewAllSteps(targetStep = 1) {
    const adults = Math.max(1, Math.min(6, Number(initial?.adults || 1)));
    const origin = initial?.origin || 'DEL';
    const destination = initial?.destination || 'BLR';
    const departureDate = initial?.date || new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);
    const currentTrip = tripType(initial?.type);
    const legs = [{ origin, destination, date: departureDate }];
    if (currentTrip === 'ROUND_TRIP' && initial?.returnDate) legs.push({ origin: destination, destination: origin, date: initial.returnDate });
    if (currentTrip === 'MULTI_CITY' && initial?.origin2 && initial.destination2 && initial.date2) legs.push({ origin: initial.origin2, destination: initial.destination2, date: initial.date2 });
    const segments: Segment[] = legs.map((leg, index) => ({
      segmentId: `preview-segment-${index + 1}`,
      airline: index ? 'Air India' : 'IndiGo',
      flightNumber: index ? 'AI 505' : '6E 2134',
      origin: leg.origin, destination: leg.destination,
      departure: `${leg.date}T${index ? '19:40' : '06:15'}:00+05:30`,
      arrival: `${leg.date}T${index ? '22:25' : '09:00'}:00+05:30`,
      aircraft: index ? 'A321' : 'A320', durationMinutes: index ? 165 : 165,
    }));
    const sample: Offer = {
      offerId: 'preview-offer', segments, price: { base: 842_000 * adults, tax: 222_000 * adults, total: 1_064_000 * adults },
      availableSeats: 9, baggage: { checkedKg: 15, cabinKg: 7 },
    };
    const passengers = Array.from({ length: adults }, (_, index) => ({
      passengerId: `preview-passenger-${index + 1}`, type: 'ADULT',
      firstName: index ? `Traveller ${index + 1}` : 'Aarav', lastName: 'Sharma', dateOfBirth: '1990-05-14',
    }));
    const addons: Addon[] = [
      { id: 'meal1', name: 'Paneer tikka wrap + juice', price: 35_000, type: 'MEAL' },
      { id: 'bag1', name: 'Extra 5 kg baggage', price: 75_000, type: 'BAGGAGE' },
    ];
    const maps = Object.fromEntries(segments.map((flight) => [flight.segmentId, Array.from({ length: 18 }, (_, seatIndex) => {
      const row = Math.floor(seatIndex / 6) + 11;
      const column = ['A', 'B', 'C', 'D', 'E', 'F'][seatIndex % 6];
      const number = `${row}${column}`;
      const occupied = number === '11E' || number === '13C';
      return { number, row, column, status: occupied ? 'OCCUPIED' : 'AVAILABLE', price: ['A', 'F'].includes(column) ? 45_000 : ['C', 'D'].includes(column) ? 25_000 : 0, seatOfferId: `preview-${flight.segmentId}-${number}` } satisfies Seat;
    })]));
    const selectedSeats = Object.fromEntries(segments.map((flight) => {
      const seat = maps[flight.segmentId].find((item) => item.number === '12A')!;
      return [`${flight.segmentId}:${passengers[0].passengerId}`, seat];
    }));
    const selectedAddons = Object.fromEntries(segments.map((flight) => [`${flight.segmentId}:${passengers[0].passengerId}:meal1`, true]));
    const fare = sample.price.total;
    const seatPrice = Object.values(selectedSeats).reduce((sum, seat) => sum + seat.price, 0);
    const addonPrice = segments.length * addons[0].price;
    const previewQuote: Quote = { quoteId: 'preview-quote', price: { fare, seats: seatPrice, ancillaries: addonPrice, fee: 10_000, total: fare + seatPrice + addonPrice + 10_000 } };
    const sampleBooking: Booking = { bookingId: 'preview-booking', pnr: 'TRP84K2M', status: 'PREVIEW', ticketStatus: 'PREVIEW', price: { total: previewQuote.price.total }, passengers };
    setPreviewMode(true); setError(''); setBusy(false); setTrip(currentTrip);
    setOffers([sample]); setOffer(sample); setPriceChanged(false); setSessionId('preview-session');
    setPeople(passengers); setContact({ email: 'aarav.sharma@example.test', phone: '+91 98112 45670' });
    setSeatMaps(maps); setExtras(addons); setChosenSeats(selectedSeats); setChosenAddons(selectedAddons);
    setPassengerIndex(0); setSegmentIndex(0); setQuote(previewQuote); setPaymentId('preview-payment');
    setBooking(sampleBooking); setTicket({ ticketNumber: 'SAMPLE-TICKET-001', pnr: sampleBooking.pnr, status: 'PREVIEW' }); setHistory([sampleBooking]);
    setStep(targetStep);
  }

  useEffect(() => {
    if (initial?.preview === '1') {
      initialSearchStarted.current = true;
      previewAllSteps();
      return;
    }
    if (!initial?.date || !initial.origin || !initial.destination || initialSearchStarted.current) return;
    initialSearchStarted.current = true;
    const selectedTrip = tripType(initial.type);
    setTrip(selectedTrip);
    void searchFlights({
      origin: initial.origin, destination: initial.destination,
      departureDate: initial.date, returnDate: initial.returnDate || '',
      adults: initial.adults || '1', origin2: initial.origin2 || '',
      destination2: initial.destination2 || '', date2: initial.date2 || '',
    }, selectedTrip);
    // The initial search is intentionally run once when checkout opens from flight results.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initial]);

  useEffect(()=>{const list=offer?[offer]:offers;if(list.length)onDuration?.(Math.round(list.reduce((sum,item)=>sum+item.segments.reduce((a,b)=>a+b.durationMinutes,0),0)/list.length));},[offers,offer,onDuration]);
  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void searchFlights(Object.fromEntries(new FormData(event.currentTarget)), trip);
  }

  async function selectOffer(selected: Offer) {
    if (previewMode) { setOffer(selected); setStep(2); return; }
    await run(async () => {
      const revalidated = await post<{ offer: Offer; priceChanged: boolean }>('/flights/reprice', { offerId: selected.offerId });
      const freshOffer = await get<Offer>(`/flights/offers/${encodeURIComponent(selected.offerId)}`);
      const session = await post<{ sessionId: string }>('/bookings/session', { offerId: selected.offerId });
      const seats = await Promise.all(freshOffer.segments.map(async (segment) => {
        const result = await get<{ seats: Seat[] }>(`/flights/offers/${encodeURIComponent(selected.offerId)}/seat-map?segmentId=${encodeURIComponent(segment.segmentId)}`);
        return [segment.segmentId, result.seats] as const;
      }));
      const addOns = await get<Addon[]>(`/flights/offers/${encodeURIComponent(selected.offerId)}/ancillaries`);
      setOffer(revalidated.offer || freshOffer);
      setPriceChanged(revalidated.priceChanged);
      setSessionId(session.sessionId);
      setSeatMaps(Object.fromEntries(seats));
      setExtras(addOns);
      setPeople(Array.from({ length: passengerCount.current }, (_, index) => ({ passengerId: `pax_${index + 1}`, type: 'ADULT', firstName: '', lastName: '', dateOfBirth: '' })));
      setChosenSeats({}); setChosenAddons({}); setPassengerIndex(0); setSegmentIndex(0); setQuote(null); setPaymentId('');
      confirmationKey.current = crypto.randomUUID();
      setStep(2);
    });
  }

  function submitPassengers(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const list = people.map((person, index) => ({
      ...person,
      firstName: String(fields.get(`first${index}`)).trim(),
      lastName: String(fields.get(`last${index}`)).trim(),
      dateOfBirth: String(fields.get(`dob${index}`)),
    }));
    const nextContact = { email: String(fields.get('email')), phone: String(fields.get('phone')) };
    if (previewMode) { setPeople(list); setContact(nextContact); setStep(4); return; }
    void run(async () => {
      await post('/bookings/passengers', { sessionId, passengers: list, contact: nextContact });
      setPeople(list); setContact(nextContact); setStep(3);
    });
  }

  const segment = offer?.segments[segmentIndex];
  const passenger = people[passengerIndex];
  const seatKey = segment && passenger ? `${segment.segmentId}:${passenger.passengerId}` : '';

  async function chooseSeat(seat: Seat | null) {
    if (!segment || !passenger) return;
    if (previewMode) {
      setChosenSeats((old) => { const next = { ...old }; if (seat) next[seatKey] = seat; else delete next[seatKey]; return next; });
      return;
    }
    await run(async () => {
      await post('/bookings/seat-selection', { sessionId, segmentId: segment.segmentId, passengerId: passenger.passengerId, seatNumber: seat?.number ?? null, seatOfferId: seat?.seatOfferId ?? null });
      setChosenSeats((old) => {
        const next = { ...old };
        if (seat) next[seatKey] = seat; else delete next[seatKey];
        return next;
      });
    });
  }

  function submitExtras() {
    if (previewMode) {
      const seats = Object.values(chosenSeats).reduce((sum, seat) => sum + seat.price, 0);
      const ancillaryPrice = Object.entries(chosenAddons).filter(([, chosen]) => chosen).reduce((sum, [key]) => sum + (extras.find((extra) => key.endsWith(`:${extra.id}`))?.price || 0), 0);
      const fare = offer?.price.total || 0;
      setQuote({ quoteId: 'preview-quote', price: { fare, seats, ancillaries: ancillaryPrice, fee: 10_000, total: fare + seats + ancillaryPrice + 10_000 } });
      setStep(6);
      return;
    }
    void run(async () => {
      const items = Object.entries(chosenAddons).filter(([, chosen]) => chosen).map(([key]) => {
        const [segmentId, passengerId, id] = key.split(':');
        return { id, segmentId, passengerId, quantity: 1 };
      });
      await post('/bookings/ancillaries', { sessionId, items });
      setQuote(await post<Quote>('/bookings/review', { sessionId }));
      setStep(6);
    });
  }

  function createPayment() {
    if (!quote) return;
    if (previewMode) { setPaymentId('preview-payment'); setStep(7); return; }
    void run(async () => {
      const payment = await post<{ paymentId: string }>('/payments/create-order', { sessionId, quoteId: quote.quoteId });
      setPaymentId(payment.paymentId); setStep(7);
    });
  }

  function finishPayment() {
    if (previewMode && quote) {
      const sampleBooking: Booking = { bookingId: 'preview-booking', pnr: 'TRP84K2M', status: 'PREVIEW', ticketStatus: 'PREVIEW', price: { total: quote.price.total }, passengers: people };
      setBooking(sampleBooking); setHistory([sampleBooking]); setStep(8);
      return;
    }
    void run(async () => {
      await post('/payments/mock-complete', { paymentId, outcome: 'SUCCESS', method: paymentMethod });
      const status = await get<{ status: string }>(`/payments/${paymentId}`);
      if (status.status !== 'PAID') throw new Error('Payment verification failed.');
      setBooking(await post<Booking>('/bookings/confirm', { sessionId, paymentId }, confirmationKey.current));
      setStep(8);
    });
  }

  function loadTrips() {
    if (previewMode) { if (booking) setHistory([booking]); setStep(10); return; }
    void run(async () => {
      const result = await get<{ items: Booking[] }>('/bookings');
      setHistory(result.items); setStep(10);
    });
  }

  function viewTicket(selectedBooking: Booking) {
    if (previewMode) {
      setBooking(selectedBooking);
      setTicket({ ticketNumber: 'SAMPLE-TICKET-001', pnr: selectedBooking.pnr, status: 'PREVIEW' });
      setStep(9);
      return;
    }
    void run(async () => {
      setBooking(await get<Booking>(`/bookings/${encodeURIComponent(selectedBooking.bookingId)}`));
      setTicket(await get<Ticket>(`/bookings/${encodeURIComponent(selectedBooking.bookingId)}/ticket`));
      setStep(9);
    });
  }

  function cancelBooking(selectedBooking: Booking) {
    if (previewMode) {
      const updated = { ...selectedBooking, status: 'CANCELLED · PREVIEW' };
      setHistory((current) => current.map((item) => item.bookingId === updated.bookingId ? updated : item));
      setBooking(updated); setError('Preview only. No booking or refund was created.');
      return;
    }
    if (!window.confirm('Cancel this simulated booking?')) return;
    void run(async () => {
      await post(`/bookings/${selectedBooking.bookingId}/cancel`, { reason: 'CHANGE_OF_PLANS' }, crypto.randomUUID());
      const refund = await post<{ refundId: string }>(`/bookings/${selectedBooking.bookingId}/refund`, { reason: 'CANCELLATION' }, crypto.randomUUID());
      const refundStatus = await get<{ status: string }>(`/refunds/${refund.refundId}`);
      setBooking(await get<Booking>(`/bookings/${selectedBooking.bookingId}`));
      setError(`Simulated refund status: ${refundStatus.status}`);
    });
  }

  const fare = quote?.price.fare ?? offer?.price.total ?? 0;
  const seatTotal = quote?.price.seats ?? Object.values(chosenSeats).reduce((sum, seat) => sum + seat.price, 0);
  const addonTotal = quote?.price.ancillaries ?? extras.reduce((sum, extra) => sum + (Object.keys(chosenAddons).filter((key) => key.endsWith(`:${extra.id}`) && chosenAddons[key]).length * extra.price), 0);
  const total = quote?.price.total ?? fare + seatTotal + addonTotal + (quote ? quote.price.fee : 0);

  return (
    <section className="flight-workspace checkout-workspace">
      <div className={`flight-banner ${previewMode ? 'flight-preview-mode' : ''}`}><div><strong>{previewMode ? 'UI preview mode' : 'Flight booking preview'}</strong><span>{previewMode ? 'Sample details only · no flight, booking or payment API is called.' : 'Demo checkout · no real ticket or payment is issued.'}</span></div><button className="secondary" type="button" onClick={()=>previewAllSteps()}>{previewMode ? 'Reset preview' : 'Preview all 10 steps'}</button><button type="button" className="secondary" onClick={()=>{setCabin3d(true);previewAllSteps(4)}}>Preview 3D seats</button></div>
      {step > 0 && <nav className="flight-steps checkout-steps" aria-label="Flight booking progress">{stages.map((label, index) => {
        const stage = index + 1;
        return <button key={label} type="button" className={step === stage ? 'active' : step > stage ? 'done' : ''} disabled={busy || (!previewMode && stage >= step)} onClick={() => setStep(stage)} aria-current={step === stage ? 'step' : undefined}>{step > stage ? <Check size={12} /> : <span>{stage}</span>} {label}</button>;
      })}</nav>}
      {error && <p role="alert" className="flight-error">{error}</p>}
      {busy && <p role="status">Updating your trip…</p>}

      {step === 0 && <div className="flight-layout"><div className="flight-main"><form id="demo-flight-search" className="flight-form" onSubmit={submitSearch}>
        <div className="checkout-section-heading"><span className="checkout-step-number">Start</span><div><p className="eyebrow">FLIGHT SEARCH</p><h2>Find your flight</h2></div></div>
        <label>From<select name="origin" defaultValue={initial?.origin || 'BOM'}>{cities.map((city) => <option key={city.code} value={city.code}>{city.name} ({city.code})</option>)}</select></label>
        <label>To<select name="destination" defaultValue={initial?.destination || 'DEL'}>{cities.map((city) => <option key={city.code} value={city.code}>{city.name} ({city.code})</option>)}</select></label>
        <label>Trip type<select value={trip} onChange={(event) => setTrip(event.target.value)}><option value="ONE_WAY">One way</option><option value="ROUND_TRIP">Round trip</option><option value="MULTI_CITY">Multi-city</option></select></label>
        <label>Departure<input type="date" name="departureDate" required defaultValue={initial?.date} min={new Date().toISOString().slice(0, 10)} /></label>
        {trip === 'ROUND_TRIP' && <label>Return<input type="date" name="returnDate" required defaultValue={initial?.returnDate} /></label>}
        {trip === 'MULTI_CITY' && <><label>Second origin<input name="origin2" required defaultValue={initial?.origin2} pattern="[A-Z]{3}" /></label><label>Second destination<input name="destination2" required defaultValue={initial?.destination2} pattern="[A-Z]{3}" /></label><label>Second departure<input type="date" name="date2" required defaultValue={initial?.date2} /></label></>}
        <label>Adults<input type="number" name="adults" min="1" max="6" required defaultValue={initial?.adults || 1} /></label>
        <label>Cabin<select name="cabin" defaultValue={(initial?.cabin || 'Economy').toUpperCase().replace(' ', '_')}><option value="ECONOMY">Economy</option><option value="PREMIUM_ECONOMY">Premium economy</option><option value="BUSINESS">Business</option><option value="FIRST">First</option></select></label>
        <button className="primary" disabled={busy}>Search sample flights <ArrowRight size={16} /></button>
      </form></div><aside className="flight-summary"><h3>Trip summary</h3><p>Select your route and travel dates to see sample offers.</p></aside></div>}

      {step > 0 && <div className="flight-layout">
        <div className="flight-main">
          {step === 1 && <>
            <div className="checkout-section-heading"><span className="checkout-step-number">01</span><div><p className="eyebrow">CHOOSE YOUR ITINERARY</p><h2>Available flights</h2><p>Select an itinerary for all requested flight legs.</p></div><label className="checkout-sort">Sort by<select value={sort} onChange={(event) => setSort(event.target.value)}><option value="price">Lowest fare</option><option value="time">Departure time</option></select></label></div>
            {!offers.length && !busy && <p>No sample flights found. Search again with different dates.</p>}
            {[...offers].sort((a, b) => sort === 'price' ? a.price.total - b.price.total : a.segments[0].departure.localeCompare(b.segments[0].departure)).map((item) => <article className="checkout-offer" key={item.offerId}>
              {item.segments.map((flight, index) => <div className="checkout-leg" key={flight.segmentId}><div className="checkout-leg-label">{item.segments.length > 1 ? (index ? 'RETURN' : 'OUTBOUND') : 'FLIGHT'} · {dateText(flight.departure)}</div><div className="checkout-route"><div><strong>{flight.departure.slice(11, 16)}</strong><b>{flight.origin}</b><small>{flight.airline} · {flight.flightNumber}</small></div><div className="checkout-route-line"><span>{Math.floor(flight.durationMinutes / 60)}h {flight.durationMinutes % 60}m</span><i /><small>Non-stop</small></div><div><strong>{flight.arrival.slice(11, 16)}</strong><b>{flight.destination}</b><small>{flight.aircraft}</small></div></div></div>)}
              <div className="checkout-offer-bottom"><span>{item.baggage.checkedKg} kg check-in · {item.baggage.cabinKg} kg cabin</span><strong>{formatPaise(item.price.total)}<small> per traveller</small></strong><button className="primary" disabled={busy} onClick={() => void selectOffer(item)}>Select flight <ArrowRight size={15} /></button></div>
            </article>)}
          </>}

          {step === 2 && offer && <><div className="checkout-section-heading"><span className="checkout-step-number">02</span><div><p className="eyebrow">PRICE CHECK</p><h2>Fare revalidation</h2><p>We checked the itinerary and current demo fare.</p></div></div><div className={`checkout-validation ${priceChanged ? 'changed' : ''}`}><BadgeCheck size={21} /><div><strong>{priceChanged ? 'The fare has been updated' : 'Fare verified and held'}</strong><p>{priceChanged ? 'Review the refreshed total before you continue.' : 'No price change detected for this sample itinerary.'}</p></div><span>Hold · 14:59</span></div><div className="checkout-leg-cards">{offer.segments.map((flight, index) => <article className="checkout-leg-card" key={flight.segmentId}><p>{offer.segments.length > 1 ? (index ? 'Return' : 'Outbound') : 'Selected flight'} · {flight.origin} → {flight.destination}</p><strong>{flight.airline} · {flight.flightNumber}</strong><span>{dateText(flight.departure)} · {flight.departure.slice(11, 16)} → {flight.arrival.slice(11, 16)}</span></article>)}</div><div className="checkout-inline-total"><span>Verified fare for {people.length} traveller{people.length === 1 ? '' : 's'}</span><strong>{formatPaise(offer.price.total)}</strong></div><button className="primary" disabled={busy} onClick={() => setStep(3)}>Continue to passenger details <ArrowRight size={16} /></button></>}

          {step === 3 && <form className="checkout-form" onSubmit={submitPassengers}><div className="checkout-section-heading"><span className="checkout-step-number">03</span><div><p className="eyebrow">TRAVELLERS</p><h2>Passenger details</h2><p>Enter each traveller’s name as shown on their travel document.</p></div></div>{people.map((person, index) => <fieldset className="checkout-passenger" key={person.passengerId}><legend>Adult {index + 1}</legend><label>First name<input required name={`first${index}`} defaultValue={person.firstName} autoComplete="given-name" /></label><label>Last name<input required name={`last${index}`} defaultValue={person.lastName} autoComplete="family-name" /></label><label>Date of birth<input required type="date" name={`dob${index}`} defaultValue={person.dateOfBirth} max={new Date().toISOString().slice(0, 10)} /></label></fieldset>)}<div className="checkout-contact"><h3>Contact information</h3><p>Your demo itinerary details will be associated with this contact.</p><label>Email address<input required type="email" name="email" defaultValue={contact.email} autoComplete="email" /></label><label>Mobile number<input required type="tel" name="phone" defaultValue={contact.phone} autoComplete="tel" /></label></div><button className="primary" disabled={busy}>Save passenger details <ArrowRight size={16} /></button></form>}

          {step === 4 && segment && passenger && <><div className="checkout-section-heading"><span className="checkout-step-number">04</span><div><p className="eyebrow">PERSONALISE YOUR SEAT</p><h2>Select seats</h2><p>Choose a seat for each traveller and each flight leg.</p></div></div><div className="checkout-seat-controls"><label>Flight leg<select value={segmentIndex} onChange={(event) => setSegmentIndex(Number(event.target.value))}>{offer?.segments.map((flight, index) => <option key={flight.segmentId} value={index}>{flight.origin} → {flight.destination}</option>)}</select></label><label>Traveller<select value={passengerIndex} onChange={(event) => setPassengerIndex(Number(event.target.value))}>{people.map((person, index) => <option key={person.passengerId} value={index}>{person.firstName} {person.lastName}</option>)}</select></label></div><div className="checkout-seat-key"><span><i className="seat-available" /> Available</span><span><i className="seat-selected" /> Selected</span><span><i className="seat-paid" /> Extra charge</span><span><i className="seat-taken" /> Occupied</span></div><div className="view-switch"><button type="button" aria-pressed={!cabin3d} onClick={()=>setCabin3d(false)}>2D seat map</button><button type="button" aria-pressed={cabin3d} onClick={()=>setCabin3d(true)}>3D cabin view</button>{cabin3d&&<label>Viewing angle <input type="range" min="0" max="35" value={angle} onChange={e=>setAngle(Number(e.target.value))}/></label>}</div><div style={{"--cabin-angle":`${angle}deg`} as React.CSSProperties} className={`aircraft checkout-aircraft ${cabin3d ? "cabin-3d" : ""}`}><div className="aircraft-nose">FRONT OF AIRCRAFT</div>{[...new Set((seatMaps[segment.segmentId] || []).map((seat) => seat.row))].map((row) => <div className="seat-row" key={row}><small>{row}</small>{(seatMaps[segment.segmentId] || []).filter((seat) => seat.row === row).map((seat) => { const selected = chosenSeats[seatKey]?.number === seat.number; const reservedByOther = Object.entries(chosenSeats).some(([key, chosen]) => key !== seatKey && key.startsWith(`${segment.segmentId}:`) && chosen.number === seat.number); const unavailable = reservedByOther || seat.status !== 'AVAILABLE'; return <button type="button" key={seat.number} className={`seat ${selected ? 'selected' : unavailable ? 'unavailable' : seat.price ? 'paid' : ''}`} disabled={busy || unavailable} title={`${seat.number} · ${formatPaise(seat.price)}`} aria-label={`Seat ${seat.number}, ${formatPaise(seat.price)}${unavailable ? ', occupied' : ''}`} aria-pressed={selected} onClick={() => void chooseSeat(selected ? null : seat)}>{seat.column}</button>; })}</div>)}</div><p className="checkout-selection-note">{chosenSeats[seatKey] ? `Selected ${chosenSeats[seatKey].number} · ${formatPaise(chosenSeats[seatKey].price)}` : 'No seat selected. You can continue with an unassigned seat.'}</p><button className="primary" disabled={busy} onClick={() => setStep(5)}>Continue to meals & baggage <ArrowRight size={16} /></button></>}

          {step === 5 && <><div className="checkout-section-heading"><span className="checkout-step-number">05</span><div><p className="eyebrow">OPTIONAL EXTRAS</p><h2>Meals & baggage</h2><p>Choose add-ons per traveller and flight leg. You can skip extras.</p></div></div>{offer?.segments.map((flight, segmentNumber) => <section className="checkout-extra-leg" key={flight.segmentId}><h3>{flight.origin} → {flight.destination} <small>{segmentNumber ? 'Return' : 'Outbound'}</small></h3>{people.map((person) => <div className="checkout-extra-passenger" key={person.passengerId}><strong>{person.firstName} {person.lastName}</strong><div className="checkout-extra-options">{extras.map((extra) => { const key = `${flight.segmentId}:${person.passengerId}:${extra.id}`; const Icon = extra.type === 'BAGGAGE' ? Luggage : Utensils; return <label className={`checkout-extra-option ${chosenAddons[key] ? 'selected' : ''}`} key={key}><input type="checkbox" checked={!!chosenAddons[key]} onChange={(event) => setChosenAddons((old) => ({ ...old, [key]: event.target.checked }))} /><Icon size={17} /><span><strong>{extra.name}</strong><small>{extra.type === 'BAGGAGE' ? 'Additional checked baggage' : 'Pre-booked in-flight meal'}</small></span><b>{formatPaise(extra.price)}</b></label>; })}</div></div>)}</section>)}<button className="primary" disabled={busy} onClick={submitExtras}>Continue to booking review <ArrowRight size={16} /></button></>}

          {step === 6 && quote && <><div className="checkout-section-heading"><span className="checkout-step-number">06</span><div><p className="eyebrow">FINAL CHECK</p><h2>Booking review</h2><p>Check your itinerary and details before creating a payment order.</p></div></div><div className="checkout-review-card"><h3>Your itinerary</h3>{offer?.segments.map((flight, index) => <div className="checkout-review-leg" key={flight.segmentId}><span>{offer.segments.length > 1 ? (index ? 'Return' : 'Outbound') : 'Flight'} · {dateText(flight.departure)}</span><strong>{flight.origin} → {flight.destination}</strong><p>{flight.airline} · {flight.flightNumber} · {flight.departure.slice(11, 16)} — {flight.arrival.slice(11, 16)}</p><p>Travellers: {people.map((person) => `${person.firstName} ${person.lastName}`).join(', ')}</p></div>)}<div className="checkout-review-leg"><span>Contact information</span><strong>{contact.email}</strong><p>{contact.phone}</p></div></div><div className="checkout-review-card"><h3>Fare summary</h3><div className="checkout-price-row"><span>Flights & taxes</span><strong>{formatPaise(quote.price.fare)}</strong></div><div className="checkout-price-row"><span>Seat selection</span><strong>{formatPaise(quote.price.seats)}</strong></div><div className="checkout-price-row"><span>Meals & baggage</span><strong>{formatPaise(quote.price.ancillaries)}</strong></div><div className="checkout-price-row"><span>Booking fee</span><strong>{formatPaise(quote.price.fee)}</strong></div><div className="checkout-price-row total"><span>Total payable</span><strong>{formatPaise(quote.price.total)}</strong></div></div><button className="primary" disabled={busy} onClick={createPayment}>Proceed to payment <ArrowRight size={16} /></button></>}

          {step === 7 && quote && <><div className="checkout-section-heading"><span className="checkout-step-number">07</span><div><p className="eyebrow">{previewMode ? 'PAYMENT SCREEN PREVIEW' : 'SECURE PAYMENT'}</p><h2>Choose payment method</h2><p>{previewMode ? 'Visual preview only. No payment is created or collected.' : 'Payment is simulated in this preview. No money will be collected.'}</p></div></div><div className="checkout-payment-methods">{['UPI', 'Credit / debit card', 'Net banking', 'Wallet'].map((method) => <button type="button" key={method} className={paymentMethod === method ? 'selected' : ''} onClick={() => setPaymentMethod(method)}><CreditCard size={18} />{method}{paymentMethod === method && <Check size={15} />}</button>)}</div><div className="checkout-payment-demo"><strong>{previewMode ? `${paymentMethod} screen` : `${paymentMethod} demo`}</strong><p>{previewMode ? 'Payment fields are inactive in preview mode.' : 'Select “Complete demo payment” to verify this checkout flow. No card, bank or UPI credentials are requested.'}</p><div><span>Amount payable</span><strong>{formatPaise(quote.price.total)}</strong></div></div><button className="primary" disabled={busy || (!previewMode && !paymentId)} onClick={finishPayment}>{previewMode ? 'Preview confirmation screen' : 'Complete demo payment'} <ArrowRight size={16} /></button></>}

          {step === 8 && booking && <div className="checkout-confirmation"><span className="checkout-confirm-icon"><CircleCheck size={29} /></span><p className="eyebrow">{previewMode ? 'CONFIRMATION SCREEN PREVIEW' : 'BOOKING CONFIRMED · DEMO'}</p><h2>{previewMode ? 'Booking confirmation' : 'Your trip is booked'}</h2><p>Confirmation reference <strong>{booking.pnr}</strong></p><p className="checkout-confirm-copy">{previewMode ? 'Sample screen only. No reservation or ticket has been created.' : `A sample confirmation has been created for ${people.map((person) => `${person.firstName} ${person.lastName}`).join(', ')}. This is a simulated booking and is not valid for travel.`}</p><div className="checkout-inline-total"><span>{previewMode ? 'Sample total' : 'Total paid in simulation'}</span><strong>{formatPaise(booking.price.total)}</strong></div><button className="primary" disabled={busy} onClick={() => void viewTicket(booking)}>View e-ticket <ArrowRight size={16} /></button></div>}

          {step === 9 && booking && ticket && <div className="checkout-ticket"><div className="checkout-ticket-head"><span><Plane size={18} /> TRIPVERSE · {previewMode ? 'TICKET PREVIEW' : 'E-TICKET'}</span><strong>PREVIEW ONLY</strong></div><div className="checkout-ticket-title"><p>{previewMode ? 'Sample e-ticket screen' : 'Electronic ticket and itinerary receipt'}</p><h2>{offer?.segments.map((flight) => `${flight.origin} → ${flight.destination}`).join(' · ')}</h2><span>Sample booking reference <b>{ticket.pnr}</b></span></div>{offer?.segments.map((flight, index) => <div className="checkout-ticket-leg" key={flight.segmentId}><span>{index ? 'RETURN FLIGHT' : 'FLIGHT'} · {dateText(flight.departure)}</span><div><strong>{flight.departure.slice(11, 16)}<small>{flight.origin}</small></strong><ArrowRight size={18} /><strong>{flight.arrival.slice(11, 16)}<small>{flight.destination}</small></strong></div><p>{flight.airline} · {flight.flightNumber} · {flight.aircraft}</p></div>)}<div className="checkout-ticket-passenger"><div><small>Passenger</small><strong>{booking.passengers.map((person) => `${person.firstName} ${person.lastName}`).join(', ')}</strong></div><div><small>Sample ticket number</small><strong>{ticket.ticketNumber}</strong></div><span>NOT VALID FOR TRAVEL</span></div><div className="checkout-ticket-actions"><button className="secondary" onClick={() => window.print()}>Print sample layout</button><button className="primary" disabled={busy} onClick={loadTrips}>Go to My Trips <ArrowRight size={15} /></button></div></div>}

          {step === 10 && <><div className="checkout-section-heading"><span className="checkout-step-number">10</span><div><p className="eyebrow">YOUR JOURNEYS</p><h2>My Trips</h2><p>Manage your demo bookings and view sample e-tickets.</p></div><button className="secondary" onClick={() => { setOffers([]); setOffer(null); setBooking(null); setTicket(null); setStep(0); }}>Book a new flight</button></div>{!history.length && <div className="checkout-empty"><Plane size={23} /><strong>No demo trips yet</strong><span>Complete a sample booking and it will appear here.</span></div>}{history.map((item) => <article className="checkout-trip-card" key={item.bookingId}><div className="checkout-trip-icon"><Plane size={18} /></div><div><strong>{item.pnr} · {item.status}</strong><p>{item.passengers.map((person) => `${person.firstName} ${person.lastName}`).join(', ')}</p><small>{formatPaise(item.price.total)} · Sample reservation</small></div><button className="secondary" disabled={busy} onClick={() => void viewTicket(item)}>View E-ticket</button>{item.status === 'CONFIRMED' && <button className="checkout-cancel" disabled={busy} onClick={() => cancelBooking(item)}><X size={15} /> Cancel demo trip</button>}</article>)}</>}
        </div>

        <aside className="flight-summary checkout-summary"><p className="eyebrow">TRIP SUMMARY</p><h3>{offer ? 'Selected itinerary' : 'Your trip'}</h3>{offer?.segments.map((flight, index) => <div className="checkout-summary-leg" key={flight.segmentId}><span>{offer.segments.length > 1 ? (index ? 'Return' : 'Outbound') : 'Flight'}</span><strong>{flight.origin} → {flight.destination}</strong><small>{dateText(flight.departure)} · {flight.departure.slice(11, 16)}</small></div>)}{offer && <><div className="checkout-summary-row"><span>Flights & taxes</span><strong>{formatPaise(fare)}</strong></div><div className="checkout-summary-row"><span>Seats</span><strong>{formatPaise(seatTotal)}</strong></div><div className="checkout-summary-row"><span>Meals & baggage</span><strong>{formatPaise(addonTotal)}</strong></div><div className="checkout-summary-row checkout-summary-total"><span>Total{quote ? ' payable' : ' so far'}</span><strong>{formatPaise(total)}</strong></div><small className="checkout-demo-note">Sample pricing · no real ticket issued</small></>}</aside>
      </div>}
    </section>
  );
}
