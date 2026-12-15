import contract from './tripverse-flight-api.json';

type FlightState = {
  offers: Map<string, Record<string, any>>;
  sessions: Map<string, Record<string, any>>;
  payments: Map<string, Record<string, any>>;
  bookings: Map<string, Record<string, any>>;
  refunds: Map<string, Record<string, any>>;
  idempotency: Map<string, Record<string, any>>;
  seatMaps: Record<string, Record<string, any>[]>;
};
const globalState = globalThis as typeof globalThis & { tripVerseFlightMock?: FlightState };
const state = globalState.tripVerseFlightMock ??= {
  offers: new Map(),
  sessions: new Map(),
  payments: new Map(),
  bookings: new Map(),
  refunds: new Map(),
  idempotency: new Map(),
  seatMaps: contract.fixtures.seatMaps as Record<string, Record<string, any>[]> ,
};
const fixtureOffer = contract.fixtures.offers[0] as Record<string, any>;
const id = (prefix: string) => `${prefix}_${crypto.randomUUID()}`;
const json = (data: unknown, status = 200) => Response.json({ data, error: null }, { status });
const failure = (status: number, code: string, message: string) =>
  Response.json({ data: null, error: { code, message, details: {} } }, { status });

export async function handleFlightMock(request: Request, path: string, ownerId: string): Promise<Response> {
  const url = new URL(request.url);
  const method = request.method;
  const body = method === 'GET' ? {} : await request.json().catch(() => ({}));
  const pathParts = path.split('/').filter(Boolean);
  const offerId = pathParts[2];
  const sessionId = pathParts[2];
  const bookingId = pathParts[1];
  const getOffer = (value: string) => state.offers.get(value) ?? (value === fixtureOffer.offerId ? fixtureOffer : undefined);
  const getSession = (value: string) => {
    const session = state.sessions.get(value);
    return session?.ownerId === ownerId && Date.parse(session.expiresAt) > Date.now() ? session : undefined;
  };

  if (path === 'airports/search' && method === 'GET') {
    const q = (url.searchParams.get('q') ?? '').toLowerCase();
    const airports = [
      { code: 'BOM', city: 'Mumbai', name: 'Chhatrapati Shivaji Maharaj International Airport' },
      { code: 'DEL', city: 'New Delhi', name: 'Indira Gandhi International Airport' },
      { code: 'BLR', city: 'Bengaluru', name: 'Kempegowda International Airport' },
      { code: 'MAA', city: 'Chennai', name: 'Chennai International Airport' },
    ].filter((airport) => `${airport.code} ${airport.city} ${airport.name}`.toLowerCase().includes(q));
    return json(airports);
  }
  if (path === 'flights/search' && method === 'POST') {
    if (!/^[A-Z]{3}$/.test(body.origin) || !/^[A-Z]{3}$/.test(body.destination) || body.origin === body.destination || !/^\d{4}-\d{2}-\d{2}$/.test(body.departureDate) || !Number.isInteger(body.adults) || body.adults < 1 || body.adults > 6) return failure(422,'VALIDATION_ERROR','Check route, date and travellers');
    const legs = [{ origin: body.origin, destination: body.destination, date: body.departureDate }];
    if (body.tripType === 'ROUND_TRIP' && body.returnDate) {
      legs.push({ origin: body.destination, destination: body.origin, date: body.returnDate });
    }
    if (body.tripType === 'MULTI_CITY') {
      if (!/^[A-Z]{3}$/.test(body.origin2) || !/^[A-Z]{3}$/.test(body.destination2) || body.origin2===body.destination2 || !/^\d{4}-\d{2}-\d{2}$/.test(body.date2)) return failure(422,'VALIDATION_ERROR','Check second flight');
      legs.push({origin:body.origin2,destination:body.destination2,date:body.date2});
    }
    if (legs.some(leg=>!/^\d{4}-\d{2}-\d{2}$/.test(leg.date)||leg.date<new Date().toISOString().slice(0,10)) || legs.some((leg,i)=>i>0&&leg.date<legs[i-1].date)) return failure(422,'VALIDATION_ERROR','Choose valid travel dates');
    const offers = [0,1,2].map(variant=>{
    const offerId = id('offer');
    const segments = legs.map((leg, index) => ({
      ...fixtureOffer.segments[0],
      segmentId: `seg_${crypto.randomUUID()}`,
      flightNumber: index ? '6E 205' : fixtureOffer.segments[0].flightNumber,
      origin: leg.origin,
      destination: leg.destination,
      departure: `${leg.date}T${['06','11','17'][variant]}:00:00+05:30`,
      arrival: `${leg.date}T${['08','13','19'][variant]}:15:00+05:30`,
    }));
    const offer = {
      ...fixtureOffer,
      offerId,
      segments,
      cabin: body.cabin,
      expiresAt: new Date(Date.now() + 30 * 60_000).toISOString(),
      price: { ...fixtureOffer.price, base: (fixtureOffer.price.base + variant*25000)*segments.length*body.adults, tax: fixtureOffer.price.tax*segments.length*body.adults, total: (fixtureOffer.price.total+variant*25000)*segments.length*body.adults },
      passengerCount: body.adults,
    };
    state.offers.set(offerId, offer);
    return offer; });
    return json({ offers, nextCursor: null });
  }
  if (path === 'flights/reprice' && method === 'POST') {
    const offer = getOffer(body.offerId);
    return offer ? json({ offer, priceChanged: false }) : failure(404, 'NOT_FOUND', 'Offer not found');
  }
  if (pathParts[0] === 'flights' && pathParts[1] === 'offers' && method === 'GET') {
    const offer = getOffer(offerId);
    if (!offer) return failure(404, 'NOT_FOUND', 'Offer not found');
    if (pathParts[3] === 'seat-map') {
      const segmentId = url.searchParams.get('segmentId') ?? offer.segments[0].segmentId;
      const seats = state.seatMaps[segmentId] ?? state.seatMaps.seg1;
      return json({ segmentId, aircraft: offer.segments[0].aircraft, columns: ['A','B','C','AISLE','D','E','F'], seats });
    }
    if (pathParts[3] === 'ancillaries') return json([
      { id: 'meal1', type: 'MEAL', name: 'Vegetarian meal', price: 35000, currency: 'INR' },
      { id: 'bag1', type: 'BAGGAGE', name: 'Extra 5 kg', price: 75000, currency: 'INR' },
    ]);
    return json(offer);
  }
  if (path === 'bookings/session' && method === 'POST') {
    if (!getOffer(body.offerId)) return failure(404, 'NOT_FOUND', 'Offer not found');
    const session = { sessionId: id('sess'), offerId: body.offerId, status: 'DRAFT', ownerId, expiresAt: new Date(Date.now() + 30 * 60_000).toISOString(), passengers: [], selections: [], items: [] };
    state.sessions.set(session.sessionId, session);
    return json(session, 201);
  }
  if (pathParts[0] === 'bookings' && pathParts[1] === 'session' && method === 'GET') {
    const session = getSession(sessionId);
    return session ? json(session) : failure(404, 'NOT_FOUND', 'Session not found');
  }
  if (path === 'bookings/passengers' && method === 'POST') {
    const session = getSession(body.sessionId);
    if (!session) return failure(409, 'SESSION_EXPIRED', 'Checkout session expired');
    if (!Array.isArray(body.passengers) || body.passengers.length !== getOffer(session.offerId)?.passengerCount || body.passengers.some((p:any)=>!p.firstName||!p.lastName||!p.dateOfBirth)) return failure(422,'VALIDATION_ERROR','Enter all passenger details');
    session.passengers = body.passengers;
    session.contact = body.contact;
    return json({ sessionId: session.sessionId, passengers: session.passengers });
  }
  if (path === 'bookings/seat-selection' && method === 'POST') {
    const session = getSession(body.sessionId);
    if (!session) return failure(409, 'SESSION_EXPIRED', 'Checkout session expired');
    if (!session.passengers.some((p:any)=>p.passengerId===body.passengerId) || !getOffer(session.offerId)?.segments.some((s:any)=>s.segmentId===body.segmentId)) return failure(422,'VALIDATION_ERROR','Invalid passenger or segment');
    if (body.seatNumber === null) {
      session.selections = session.selections.filter((seat: any) => seat.passengerId !== body.passengerId || seat.segmentId !== body.segmentId);
      return json({ status: 'CLEARED', seatNumber: null, price: 0, currency: 'INR', holdExpiresAt: null });
    }
    const seat = Object.values(state.seatMaps).flat().find((item) => item.number === body.seatNumber && item.seatOfferId === body.seatOfferId);
    if (!seat || seat.status !== 'AVAILABLE') return failure(409, 'SEAT_UNAVAILABLE', 'Choose another seat');
    if (session.selections.some((s:any)=>s.segmentId===body.segmentId&&s.seatNumber===body.seatNumber&&s.passengerId!==body.passengerId)) return failure(409,'SEAT_UNAVAILABLE','Seat already selected');
    session.selections = [...session.selections.filter((item: any) => item.passengerId !== body.passengerId || item.segmentId !== body.segmentId), { ...body, price: seat.price }];
    return json({ status: 'SELECTED', seatNumber: seat.number, price: seat.price, currency: seat.currency, holdExpiresAt: null });
  }
  if (path === 'bookings/ancillaries' && method === 'POST') {
    const session = getSession(body.sessionId);
    if (!session) return failure(409, 'SESSION_EXPIRED', 'Checkout session expired');
    session.items = body.items ?? [];
    return json({ sessionId: session.sessionId, items: session.items });
  }
  if (path === 'bookings/review' && method === 'POST') {
    const session = getSession(body.sessionId);
    if (!session) return failure(409, 'SESSION_EXPIRED', 'Checkout session expired');
    const offer = getOffer(session.offerId);
    const seats = session.selections.reduce((sum: number, item: any) => sum + item.price, 0);
    const addOns = session.items.reduce((sum: number, item: any) => {
      const price = item.id === 'meal1' ? 35000 : 75000;
      return sum + price * item.quantity;
    }, 0);
    const price = { fare: offer.price.total, seats, ancillaries: addOns, fee: 29900, total: offer.price.total + seats + addOns + 29900, currency: 'INR' };
    session.quote = { quoteId: id('quote'), price, expiresAt: new Date(Date.now() + 10 * 60_000).toISOString() };
    return json(session.quote);
  }
  if (path === 'payments/create-order' && method === 'POST') {
    const session = getSession(body.sessionId);
    if (!session || session.quote?.quoteId !== body.quoteId) return failure(409, 'SESSION_EXPIRED', 'Review your trip again');
    const payment = { ownerId, sessionId:session.sessionId, paymentId: id('pay'), gateway: 'MOCK', gatewayOrderId: id('mock_order'), amount: session.quote.price.total, currency: 'INR', status: 'PENDING' };
    state.payments.set(payment.paymentId, payment);
    return json(payment, 201);
  }
  if (path === 'payments/mock-complete' && method === 'POST') {
    const payment = state.payments.get(body.paymentId);
    if (!payment || payment.ownerId !== ownerId) return failure(404, 'NOT_FOUND', 'Payment not found');
    payment.status = body.outcome === 'SUCCESS' ? 'PAID' : 'FAILED';
    return json({ paymentId: payment.paymentId, status: payment.status });
  }
  if (path === 'bookings/confirm' && method === 'POST') {
    const key = request.headers.get('Idempotency-Key');
    if (!key) return failure(400, 'VALIDATION_ERROR', 'Idempotency-Key is required');
    if (state.idempotency.has(ownerId + ':' + key)) return json(state.idempotency.get(ownerId + ':' + key));
    const session = getSession(body.sessionId);
    const payment = state.payments.get(body.paymentId);
    if (!session || payment?.status !== 'PAID' || payment.ownerId!==ownerId || payment.sessionId!==session.sessionId) return failure(409, 'PAYMENT_NOT_VERIFIED', 'Payment not verified');
    const existing = [...state.bookings.values()].find(b=>b.sessionId===session.sessionId&&b.ownerId===ownerId); if(existing)return json(existing);
    const booking = { ownerId, bookingId: id('book'), sessionId: session.sessionId, status: 'CONFIRMED', ticketStatus: 'ISSUED', pnr: 'DEMO01', isMock: true, price: session.quote.price, passengers: session.passengers, seats: session.selections.map((seat: any) => ({ passengerId: seat.passengerId, segmentId: seat.segmentId, seatNumber: seat.seatNumber, status: 'CONFIRMED' })) };
    state.bookings.set(booking.bookingId, booking);
    state.idempotency.set(ownerId + ':' + key, booking);
    return json(booking);
  }
  if (path === 'bookings' && method === 'GET') return json({ items: [...state.bookings.values()].filter((booking) => booking.ownerId === ownerId), nextCursor: null });
  if (pathParts[0] === 'bookings' && method === 'GET') {
    const booking = state.bookings.get(bookingId);
    if (!booking || booking.ownerId !== ownerId) return failure(404, 'NOT_FOUND', 'Booking not found');
    if (pathParts[2] === 'ticket') return json({ bookingId, pnr: booking.pnr, ticketNumber: 'DEMO-TICKET-001', status: booking.ticketStatus, isMock: true, passengers: booking.passengers });
    return json(booking);
  }
  if (pathParts[0] === 'bookings' && pathParts[2] === 'cancel' && method === 'POST') {
    const booking = state.bookings.get(bookingId);
    if (!booking || booking.ownerId !== ownerId) return failure(404, 'NOT_FOUND', 'Booking not found');
    booking.status = 'CANCEL_PENDING';
    return json({ bookingId, status: booking.status }, 202);
  }
  if (pathParts[0] === 'bookings' && pathParts[2] === 'refund' && method === 'POST') {
    if (state.bookings.get(bookingId)?.ownerId !== ownerId) return failure(404, 'NOT_FOUND', 'Booking not found');
    const refund = { ownerId, refundId: id('refund'), status: 'PENDING', amount: state.bookings.get(bookingId)?.price.total ?? 0, currency: 'INR' };
    state.refunds.set(refund.refundId, refund);
    return json(refund, 202);
  }
  if (pathParts[0] === 'refunds' && method === 'GET') {
    const refund = state.refunds.get(pathParts[1]);
    return refund?.ownerId === ownerId ? json(refund) : failure(404, 'NOT_FOUND', 'Refund not found');
  }
  if (pathParts[0] === 'payments' && method === 'GET') {
    const payment = state.payments.get(pathParts[1]);
    return payment?.ownerId === ownerId ? json(payment) : failure(404, 'NOT_FOUND', 'Payment not found');
  }
  return failure(404, 'NOT_FOUND', 'Mock flight endpoint not found');
}
