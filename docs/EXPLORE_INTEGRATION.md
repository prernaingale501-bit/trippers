# API integration update

Existing 15 Wayline endpoints already have frontend callers and a Next.js proxy in the uploaded project. They remain unchanged. Added public Explore list and detail via that proxy, homepage cards, /explore/ listing, pagination, slug-based destination detail and API cover image. Existing Wikimedia gallery and nearby features remain supplemental. Legacy city links derive a slug; backend must confirm slug conventions. No sample Explore response was provided: adapter accepts common Laravel data/destinations and pagination/meta envelopes; verify against real responses. Image URLs are expected to be browser-accessible absolute URLs. No static fallback for API listing. Existing mock checkout JSON is unchanged.

Copy .env.example to .env.local, set LARAVEL_API_ORIGIN, run npm ci and npm run dev. Requires server-capable Next.js hosting; static GitHub Pages cannot run the proxy. Local backend must be running. Verify all endpoints using the supplied guide; external results remain search-only, local reservations demo-only. No real payment or ticket APIs supplied.

Live API and browser/build verification not performed in this environment.
