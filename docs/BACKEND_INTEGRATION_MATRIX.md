# Backend integration matrix

## Runtime and security

| Setting | Purpose |
| --- | --- |
| `LARAVEL_API_ORIGIN` | Server-only Laravel origin, defaults to `http://127.0.0.1:8000`. The proxy appends `/api/v1`. |
| `LARAVEL_API_TOKEN` | Optional local-development Bearer-token fallback. Loaded only outside production, sent only by the server, and disabled in the browser after logout or an expired-token response. Never set it as a `NEXT_PUBLIC_*` variable. |
| `MOCK_API` | Set to `true` only for development flight checkout mocks. The server disables simulated payments when `NODE_ENV=production`. |
| `NEXT_PUBLIC_BASE_PATH` | Existing Next.js production prefix `/trippers`; the API client includes it for same-origin requests. |
| `NEXT_PUBLIC_WEATHER_ENDPOINT` | Existing weather integration. |
| `NEXT_PUBLIC_ITINERARY_ENDPOINT` | Existing itinerary integration. |
| `NEXT_PUBLIC_SEARCH_ENDPOINT` | Existing optional search adapter. |

The browser calls `/api/v1/*` on TripVerse. The Next.js route handler forwards Laravel requests server-side, puts the bearer token into an HttpOnly, Secure-in-production, SameSite=Lax cookie after login, and does not return the token to browser JavaScript. The optional local token fallback shares one account identity among users of that local development server. Production ignores that fallback. Logout accepts Laravel's empty 204 response and clears the cookie. The browser client handles 401, 404, 409, 422, 429, 502, 503, and 504 responses and retains `Retry-After`.

## Laravel customer endpoints

### Request and response mappings

All URLs in this table are relative to `/api/v1`. UI code uses normalized `Trip`, `Booking`, `User`, and `Session` types from the Wayline adapter in `lib/wayline.ts`. Provider comparison response fields are mapped into UI-neutral rows by `lib/providers/comparison.ts`. Flight checkout uses the separate development adapter in `lib/providers/flight-mock.ts`. The server proxy relays Laravel response fields without UI-level field translation, except it removes the login token after storing it in the session cookie.

| Endpoint | Request shape | Response used by the app |
| --- | --- | --- |
| `POST /register` | `{ name, email, password, password_confirmation }` | `{ user }` and a success message. Registration does not create an authenticated session. |
| `POST /login` | `{ email, password }` | Laravel `{ token, token_type, expires_at, user }`. The browser receives `{ expires_at, user }`, while the token is stored in an HttpOnly cookie. |
| `GET /me` | Bearer token forwarded from the cookie | `{ id, name, email }` user profile. |
| `POST /logout` | Bearer token forwarded from the cookie | Empty `204`. The proxy clears the cookie on success and on a `401` expired session. |
| `GET /locations` | No body | `{ routes: [{ mode, origin, destination }] }`. |
| `GET /trips` | Query `mode`, `origin`, `destination`, `departure_date`, `seats` | `{ demo, currency, trips: [{ id, mode, origin, destination, departure_date, departure_utc, arrival_utc, fare_paise, available }] }`. |
| `GET /trips/{id}` | Numeric trip ID | `{ trip }`, re-read immediately before reservation. |
| `POST /bookings` | `{ trip_id, passengers: string[] }` only | Reservation with UUID `id`, status, `total_paise`, passenger names, and trip. |
| `GET /bookings` | Query `page` | Paginated `{ data, current_page, last_page }`, with UUID booking IDs. |
| `GET /bookings/{id}` | UUID booking ID | `{ id, status, total_paise, passengers, trip }`. |
| `DELETE /bookings/{id}` | UUID booking ID | Updated cancelled booking. |
| `POST /flights/offers` | `{ origin, destination, departure_date, adults }` using IATA codes | Search-only `{ provider, bookable: false, offers }`. Amount is already INR. |
| `POST /trains/search` | `{ origin, destination, quota, match, departure_date }` using station codes | Search-only `{ provider, bookable: false, trains }`. |
| `GET /transit/cities` | No body | `{ cities: string[] }` for the transit provider's accepted city values. |
| `POST /transit/search` | `{ mode, origin, destination, departure_time, departure_date }` using those city values | Search-only `{ provider, bookable: false, journeys }`. |

| Endpoint | UI / request mapping | Status |
| --- | --- | --- |
| `POST /register` | Account form sends `name`, `email`, `password`, `password_confirmation` | Integrated, proxy configured. Live test blocked because the local Laravel service was unavailable. |
| `POST /login` | Email and password form. Proxy stores token in HttpOnly cookie and strips it from JSON | Integrated, proxy configured. Live test blocked. |
| `GET /me` | Session restore and account profile | Integrated, proxy configured. Live test blocked. |
| `POST /logout` | Profile and bookings sign-out. Handles empty 204 | Integrated, proxy configured. Live test blocked. |
| `GET /locations` | Demo trip origin/destination options | Integrated, proxy configured. Live test blocked. |
| `GET /trips` | Homepage Flights, Trains, Buses and bookings searches with `departure_date`, `mode`, `origin`, `destination`, `seats` | Integrated. Homepage layouts and request mapping covered by browser tests. Live backend test blocked. |
| `GET /trips/{id}` | Refresh selected trip before reservation | Integrated, proxy configured. Live test blocked. |
| `POST /bookings` | Sends only numeric `trip_id` and passenger-name array. Duplicate submits are locked, ambiguous failure is not retried | Integrated, proxy configured. Live test blocked. |
| `GET /bookings` | My bookings pagination | Integrated, proxy configured. Live test blocked. |
| `GET /bookings/{id}` | Booking details use UUID | Integrated, proxy configured. Live test blocked. |
| `DELETE /bookings/{id}` | Confirmed cancellation uses UUID | Integrated, proxy configured. Live test blocked. |
| `POST /flights/offers` | Homepage and provider comparison forms send uppercase IATA codes, date, and adult count | Integrated, search-only and shown separately from bookable demo inventory. Live test blocked because Laravel was unavailable. |
| `POST /trains/search` | Provider comparison form sends station codes, date, quota, match | Integrated, search-only. Live test blocked. |
| `GET /transit/cities` | Populate Google Routes city inputs | Integrated, proxy configured. Live test blocked. |
| `POST /transit/search` | Transit form sends mode, exact backend cities, date and IST time | Integrated, search-only. Live test blocked. |

## Development-only flight contract

The additional contract in `server/tripverse-flight-api.json` describes a distinct mock flight checkout API. It is handled by `server/flight-mock.ts` only when `MOCK_API=true` outside production. It uses the documented `{data,error}` envelope and integer paise. The UI labels this checkout, seat availability, sample tickets, cancellation, and refunds as mock. The backend stores this mock flow in process memory, so it is unsuitable for multi-instance or production use.

| Endpoint group | Implemented mock endpoints | UI coverage |
| --- | --- | --- |
| Airports and offers | `GET /airports/search`, `POST /flights/search`, `GET /flights/offers/{offerId}`, `POST /flights/reprice` | Search form, offer results, offer refresh |
| Seats and add-ons | `GET /flights/offers/{offerId}/seat-map`, `GET /flights/offers/{offerId}/ancillaries`, `POST /bookings/seat-selection`, `POST /bookings/ancillaries` | Passenger seat choices and meal/baggage choices |
| Checkout | `POST /bookings/session`, `GET /bookings/session/{sessionId}`, `POST /bookings/passengers`, `POST /bookings/review` | Offer selection, passenger form, review |
| Payments | `POST /payments/create-order`, `POST /payments/mock-complete`, `GET /payments/{paymentId}` | Payment order and development-only simulated payment |
| Tickets and booking management | `POST /bookings/confirm`, `GET /bookings`, `GET /bookings/{bookingId}`, `GET /bookings/{bookingId}/ticket`, `POST /bookings/{bookingId}/cancel`, `POST /bookings/{bookingId}/refund`, `GET /refunds/{refundId}` | Mock confirmation, list/detail, cancellation and refund |
| Webhook | `POST /payments/webhook` | Not browser exposed. Needs raw-body signature verification in a trusted server integration. |

`POST /bookings/confirm`, cancellation, and refund require `Idempotency-Key`. The mock confirmation path rejects requests without it. Mock checkout state is kept separate from Laravel reservation state.

## Future backend requirements and verification

The Laravel host must run alongside the Next.js server and accept requests from the server host. Frontend browser CORS is not needed for proxied Laravel calls. Configure TLS and server secrets on the hosting environment. For commercial flight booking, replace the development adapter with a persistent authenticated provider and payment implementation, implement verified payment webhooks, ownership and idempotency storage, and production ticket/refund reconciliation.

The local Laravel service at `127.0.0.1:8000` was not running during this integration session. Therefore no claim is made that the 15 Laravel endpoints were tested against a live backend. Start Laravel and run the documented endpoint checks to complete live verification.
