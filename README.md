# TripVerse

TripVerse is a responsive travel discovery and booking prototype built with Next.js App Router, React, TypeScript, Lucide and Globe.gl.

## Development

Use Node.js 20.9 or later.

```sh
npm ci
npm run dev
```

Open <http://localhost:3000>. For a production build, run `npm run build` and `npm start`. Run `npm run typecheck` to check TypeScript.

## How the prototype works

- The home city changes the photography, nearby trips, popular routes and suggested departure locations. The booking categories keep their form state as you switch between them.
- Flights, hotels, holidays, trains, buses, cabs and visas all have their own form and demonstration results. Saved ideas, the demo profile, preferences and the newsletter demo are stored on this device.
- The Holidays globe is loaded when selected and uses local satellite imagery and Natural Earth boundaries. The country field provides a keyboard alternative. The separate discovery map loads near the viewport and uses the same geographic data.
- The site uses photo fallbacks on small screens, with reduced motion, or with data saving enabled. Active desktop video scenes stop offscreen or in a hidden browser tab and include a pause control. City photography and remaining scene footage gaps are documented in the [asset manifest](public/asset-manifest.md).
- Date inputs use native browser calendars. The language selector stores a preference. The prototype currently renders in English and uses illustrative currency conversions.

## Provider integration

`lib/travel.ts` defines the shared booking request, category, city and destination data. `lib/search.ts` defines the asynchronous `TravelSearchProvider` contract and its mock implementation. For a live provider, add a Next.js route handler, validate the selected service and fields on the server, map provider responses to the shared result shape and call that handler from the UI. Keep supplier credentials and payment secrets in server-only environment variables. Provider authorization, coverage, error responses and confirmation states belong in the respective adapters.

The planner is a local, prompt-aware itinerary demonstration. A future server-side planner can accept the prompt and return a structured itinerary without changing the planner’s surrounding UI. Live payments, reservations, authentication, newsletter delivery, visa eligibility checks and app downloads are outside the prototype.
