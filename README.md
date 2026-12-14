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

`npm run predeploy` creates a static export in `out/` with the `/trippers` GitHub Pages base path and a `.nojekyll` file. To preview that export from the project directory, serve the export through a matching path.

```sh
mkdir -p /tmp/tripverse-preview
ln -s "$PWD/out" /tmp/tripverse-preview/trippers
python3 -m http.server 4173 --directory /tmp/tripverse-preview
```

Open <http://localhost:4173/trippers/>. To publish, rebuild the export with `npm run predeploy`, then commit the source changes and refreshed `out/` files to `main`. The GitHub Pages workflow publishes the committed export after each push to `main`. You can also rerun it from the Actions tab.

## How the prototype works

- Seven booking services retain their form state and return clearly labeled sample results. The homepage updates nearby getaways and routes when the departure city changes.
- Scene lighting follows the selected city’s time zone, with manual previews. Mumbai uses distinct daylight and Marine Drive night photography. Other lighting treatments and weather shading are illustrative. Current conditions and source time appear separately.
- The Holidays globe loads on demand and uses satellite imagery and Natural Earth boundaries. Country entry remains available through the booking form. The separate discovery map loads near the viewport.
- Seasonal cards describe typical conditions and pass example dates to Holidays. The Swiss winter preview uses an actual photo from Wengen.
- The planner generates editable local demonstration itineraries by default. Users can save their edits to My Trips and pass supported destinations to the Holidays form. The 360° tour in the sample stay details uses a clearly identified museum panorama.
- Sample search results, saved plans, the demo profile, preferences and the newsletter demo are stored on the device. The interface is in English and currency conversion uses illustrative rates.
- Active desktop video scenes pause offscreen and when the tab is hidden. Reduced-motion and small-screen users receive photography. See the [asset manifest](public/asset-manifest.md) for credits and remaining media gaps.

## Provider integration

The default weather adapter reads public forecast data from [Open-Meteo](https://open-meteo.com/). Use it under the provider’s non-commercial terms for this prototype. For commercial use, point `NEXT_PUBLIC_WEATHER_ENDPOINT` to an authorized proxy returning the same shape, or set it to `disabled`. The browser caches city responses for 15 minutes and retains the selected city’s local clock if weather is unavailable.

To connect a concierge, set `NEXT_PUBLIC_ITINERARY_ENDPOINT` to a separately hosted backend URL that accepts `POST { prompt, origin }` and returns `{ place, country?, style?, budget?, activities }`. Each activity is a string representing one day, with up to 14 entries. Allow the deployment origin through CORS. Keep credentials in that backend, validate request size and provider responses, and rate-limit generation. The client validates responses and falls back to the local itinerary generator on failure.

`lib/search.ts` defines the asynchronous `TravelSearchProvider` contract and mock implementation. Live inventory, payment confirmation, authentication and booking storage require authorized services and a backend. Live visa information requires verified official sources. The static export contains no provider secrets.

## Verification

Run `npm run typecheck` and `npm run predeploy`. In a browser, check:

- Mobile menu, city search, manual night preview, and weather success/offline states.
- Traveller counts, room comparisons and seasonal dates.
- Edit and save a generated itinerary, then transfer it to Holidays and run a sample search.
- Open a stay and launch its panorama. Verify the flat image fallback with WebGL unavailable.
- Switch services and check that customized fields persist. Review the same flows in the GitHub Pages preview to catch base-path regressions.

### Optional provider gateway

Use the workspace’s tested Node.js 24 runtime for the gateway. `npm run start:api` reads `.env.local` and listens on loopback port 8787 by default. Configure an exact `TRIPVERSE_ORIGIN` for your frontend. The two routes forward only to the operator-configured HTTPS adapters, keep bearer tokens on the server, and validate returned itineraries and quotes. The travel search adapter accepts `{ service, fields }` and returns an array of `{ name, detail, price }` with prices in INR. The itinerary adapter uses the structured contract above.

For hosted integrations, deploy the gateway behind HTTPS with authentication and rate limits appropriate to the supplier agreement. Origin checks control browser access and do not authenticate clients. Put only public gateway URLs in the `NEXT_PUBLIC_*` variables and rebuild the frontend. The included [Supabase schema](database/schema.sql) defines private per-user itinerary storage for a future Auth integration.

### Automated checks

Run `npm run lint`, `npm run typecheck` and `npm run predeploy`. Install Chromium with `npx playwright install chromium` if needed, then run `npm test`. Run `npm run test:performance` separately against the built export. Its local Chromium results report largest contentful paint, layout shift and the longest observed interaction in the sample. Measure field INP with production traffic.
