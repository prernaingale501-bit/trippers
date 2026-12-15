# Flight results and Explore update
Run `npm install`, copy `.env.example` to `.env.local`, set `LARAVEL_API_ORIGIN=http://127.0.0.1:8000` and `MOCK_API=true`, start Laravel separately and run `npm run dev`. Sign in using Laravel before simulator use. Homepage search opens `/flights/` with route/date/count. Backend results show first leg only; provider comparison is explicit, one-way economy only. Full simulator supports one-way, return and two-leg multi-city, adult travellers only. Mock state is in memory and disappears on restart; no real money or ticket. Original `server/tripverse-flight-api.json` unchanged. Multi-city mock search uses optional origin2/destination2/date2 fields (extension, not existing backend contract). Explore filters current page only; pagination requests backend. Print sample ticket via browser.

## Integration matrix
All paths below relative to `/api/v1`. Existing proxy and adapters retained.
| Method and path | Mapping / screen | Live tested |
|---|---|---|
| POST register, login | Laravel account, login token in HttpOnly cookie | No |
| GET me; POST logout | profile / session, 204 logout | No |
| GET locations | routes for local booking form | No |
| GET trips | snake_case query, local fare_paise / 100 | No |
| GET trips/:id | refresh local fare and availability | No |
| POST bookings | trip_id and passenger name array | No |
| GET bookings; GET bookings/:id | paginated Laravel reservations, UUID | No |
| DELETE bookings/:id | cancel demo reservation | No |
| POST flights/offers | airport codes, amount already INR, search only | No |
| POST trains/search | station codes, search only | No |
| GET transit/cities; POST transit/search | public transport planning, login required | No |
| GET explore/destinations; GET explore/destinations/:slug | dynamic listing/detail, cover_image_url | No |
| Mock endpoints | original JSON contract, x-tripverse-adapter: flight-mock | targeted handler test passed |
Missing production functionality: commercial flight offers/repricing, seats, checkout, payment, supplier confirmation, ticketing, refunds. No browser webhook forwarding. Do not deploy static export expecting server API routes to work.

## Verification
TypeScript and ESLint passed. Targeted Node mock handler test passed. Full test suite timed out on first attempt; production build blocked by missing Linux SWC and unavailable npm DNS. No browser E2E or Laravel live verification. Explore response envelope remains based on documented fields and common Laravel pagination, not captured live payload.
