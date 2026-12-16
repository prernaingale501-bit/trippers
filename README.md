# TripVerse

TripVerse is a responsive travel discovery and booking prototype built with the Next.js App Router, React, TypeScript, Lucide, Globe.gl and Pannellum.

## Run locally

Use Node.js 20.9 or later.

```sh
npm ci
npm run dev
```

Open <http://localhost:3000>. Copy `.env.example` to `.env.local` to customize the weather or itinerary endpoints. Restart the development server after changing public environment variables.

## Build and deploy

GitHub Actions builds and publishes the static frontend to GitHub Pages on pushes to `main`. In Settings → Pages, use GitHub Actions as the publishing source. The Pages build excludes the server API routes, so Laravel-backed searches, accounts, and bookings require the Node.js deployment.

For the full app, run `npm run build` and `npm start` on a Node.js host. Production keeps the `/trippers` base path. Set `LARAVEL_API_ORIGIN` to the Laravel server address reachable from the Next.js host.

## How the prototype works

- Flight, train, and bus searches read Wayline demo inventory. Other discovery services retain their existing sample-result flows. The homepage updates nearby getaways and routes when the departure city changes.
- Scene lighting follows the selected city’s time zone, with manual previews. Mumbai uses distinct daylight and Marine Drive night photography. Other lighting treatments and weather shading are illustrative. Current conditions and source time appear separately.
- The Holidays globe loads on demand and uses satellite imagery and Natural Earth boundaries. Country entry remains available through the booking form. The separate discovery map loads near the viewport.
- Seasonal cards describe typical conditions and pass example dates to Holidays. The Swiss winter preview uses an actual photo from Wengen.
- The planner generates editable local demonstration itineraries by default. Users can save their edits to My Trips and pass supported destinations to the Holidays form. The 360° tour in the sample stay details uses a clearly identified museum panorama.
- Remaining sample searches, saved plans, preferences, and the newsletter demo are stored on the device. The interface is in English and currency conversion uses illustrative rates.
- Active desktop video scenes pause offscreen and when the tab is hidden. Reduced-motion and small-screen users receive photography. See the [asset manifest](public/asset-manifest.md) for credits and remaining media gaps.

## Backend integration

TripVerse runs as a Next.js server app so browser requests use a same-origin `/api/v1` proxy. Set `LARAVEL_API_ORIGIN=http://127.0.0.1:8000` in the server environment. The proxy adds the Laravel `/api/v1` path, keeps the bearer token in an HttpOnly session cookie, and forwards provider status and rate-limit headers.

Start the Laravel API before searching, for example from the Laravel project directory with `php artisan serve --host=127.0.0.1 --port=8000`. If Laravel runs in a container or on another host, set `LARAVEL_API_ORIGIN` to an address reachable from the Next.js server and restart Next.js.

For local development only, `LARAVEL_API_TOKEN` can supply a server-side fallback Bearer token. Keep it in ignored `.env.local`, never a `NEXT_PUBLIC_*` variable. The fallback is disabled in production. Anyone using the same local development server shares that token's API identity, so do not expose the dev server to other users. Logout disables the fallback in that browser until the next sign-in.

All 15 Laravel endpoints in the supplied frontend guide have UI/client mappings. The endpoint-by-endpoint request and response contract, test status, environment settings, mock endpoints, and future backend requirements are in the [backend integration matrix](docs/BACKEND_INTEGRATION_MATRIX.md).

Homepage flight search shows two separate result groups. FlightAPI prices are search-only and use airport codes. Wayline demo flights use city values and can be reserved. The homepage train and bus searches and My bookings use Wayline inventory. The bookings page also supports accounts, reservation management, FlightAPI comparisons, RailCore train schedules, and Google Routes directions.

The separate Flight checkout demo reads `server/tripverse-flight-api.json`. Set `MOCK_API=true` in development to enable its mock endpoint adapter. Mock seats, checkout, payments, confirmations, tickets, cancellations and refunds are demonstrations. Mock payment simulation is disabled in production. The contract webhook remains server-only. The in-memory mock adapter is for development use.

This integration requires a Node.js Next.js host. GitHub Pages only serves static files and cannot run the API proxy route. Configure hosting to run `npm run build` and `npm start`, then set server-side environment variables.

## Provider integration

The default weather adapter reads public forecast data from [Open-Meteo](https://open-meteo.com/). Use it under the provider’s non-commercial terms for this prototype. For commercial use, point `NEXT_PUBLIC_WEATHER_ENDPOINT` to an authorized proxy returning the same shape, or set it to `disabled`. The browser caches city responses for 15 minutes and retains the selected city’s local clock if weather is unavailable.

To connect a concierge, set `NEXT_PUBLIC_ITINERARY_ENDPOINT` to a separately hosted backend URL that accepts `POST { prompt, origin }` and returns `{ place, country?, style?, budget?, activities }`. Each activity is a string representing one day, with up to 14 entries. Allow the deployment origin through CORS. Keep credentials in that backend, validate request size and provider responses, and rate-limit generation. The client validates responses and falls back to the local itinerary generator on failure.

`lib/search.ts` defines the asynchronous `TravelSearchProvider` contract for the remaining sample discovery services. Keep provider credentials on the server. Live visa information requires verified official sources.

## Verification

Run `npm run lint`, `npm run typecheck`, `npm run build`, and `npm test`. In a browser, check:

- Mobile menu, city search, manual night preview, and weather success/offline states.
- Traveller counts, room comparisons and seasonal dates.
- Edit and save a generated itinerary, then transfer it to Holidays and run a sample search.
- Open a stay and launch its panorama. Verify the flat image fallback with WebGL unavailable.
- Switch services and check that customized fields persist. Review production routes under `/trippers` on the Node host.

### Optional provider gateway

Use the workspace’s tested Node.js 24 runtime for the gateway. `npm run start:api` reads `.env.local` and listens on loopback port 8787 by default. Configure an exact `TRIPVERSE_ORIGIN` for your frontend. The two routes forward only to the operator-configured HTTPS adapters, keep bearer tokens on the server, and validate returned itineraries and quotes. The travel search adapter accepts `{ service, fields }` and returns an array of `{ name, detail, price }` with prices in INR. The itinerary adapter uses the structured contract above.

For hosted integrations, deploy the gateway behind HTTPS with authentication and rate limits appropriate to the supplier agreement. Origin checks control browser access and do not authenticate clients. Put only public gateway URLs in the `NEXT_PUBLIC_*` variables and rebuild the frontend. The included [Supabase schema](database/schema.sql) defines private per-user itinerary storage for a future Auth integration.

### Automated checks

Run `npm run lint`, `npm run typecheck`, `npm run build`, and `npm test`. Install Chromium with `npx playwright install chromium` if needed. The Playwright suite checks responsive layouts, provider-search flows, reservations, and the same-origin session proxy. Run `npm run test:performance` separately against a running Node.js build. Measure field INP with production traffic.
\n\n## Flight results and Explore update\nSee [integration matrix and setup](docs/FLIGHT_UI_INTEGRATION.md).\n