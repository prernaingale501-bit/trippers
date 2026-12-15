# Wayline API guide for the frontend team

This guide covers all 15 customer-facing endpoints registered on 15 December 2026. It uses the field names the Laravel backend expects. The admin panel has its own login and pages.

## Which API should I use?

**Only trips from the local trip search can be reserved.** These reservations are for demonstration. They do not charge money, issue tickets or create a real passenger name record (PNR).

| Screen or feature | Data source | What the user can do |
| --- | --- | --- |
| Sign up, sign in and profile | Wayline accounts | Create an account, sign in, view a profile and sign out |
| Search and reserve a trip | Wayline local inventory | Find a bus, train or flight with seats and create a demo reservation |
| My bookings | Wayline reservations | View and cancel the signed-in user's demo reservations |
| Compare flight prices | FlightAPI | View one-way economy offers. Search only |
| Find trains between stations | RailCore | View train schedules for a route and date. Search only |
| Plan a bus or train journey | Google Routes | View public transport routes and stops. Search only |
| Hotels | Hotelbeds | No customer endpoint yet. The latest test rejected the credentials. See [project status](PROJECT_STATUS.md) |
| Payments, refunds and ticket downloads | No integration yet | Leave these actions unavailable |

For example, a traveller looking for Delhi to Mumbai can compare airlines through FlightAPI using **DEL** and **BOM**. To try the demo booking flow, search local trips using **delhi** and **mumbai**. These searches have separate results and prices. Never substitute a local trip for a provider offer.

## How to send requests

- The local base address is `http://127.0.0.1:8000/api/v1`. Append the paths below to it. For example, the full login address is `http://127.0.0.1:8000/api/v1/login`.
- Send `Accept: application/json` on every request. When sending a JSON body, use `Content-Type: application/json`.
- GET reads information. Put filters in the URL. POST sends the fields in the request body. DELETE cancels a booking. Omit optional fields you are not using.
- For **Login required** endpoints, send `Authorization: Bearer <token>`. Replace `<token>` with the token from login. Keep it out of URLs and logs. Provider keys and secrets stay on the backend.
- Replace `{id}` in a path with the actual ID. A trip ID is a number. A booking ID is a UUID, a longer text reference with hyphens. Keep them separate.
- Use dates in `YYYY-MM-DD` format. For example, 5 January 2027 is `2027-01-05`. Choose an eligible date when testing.
- The [Postman collection](postman/TravelBooking.postman_collection.json) has sample requests. Use fictional passenger details for testing.

## 1. Accounts

### POST /register

**Public.** Send all four fields.

| Field | What to send |
| --- | --- |
| `name` | Person's name, up to 100 characters |
| `email` | Valid, unused email address, up to 255 characters |
| `password` | 8 to 72 characters |
| `password_confirmation` | The same password again |

Success returns **201**. The `user` object contains `id`, `name` and `email`. Registration does not start a session. Continue to login. A duplicate email returns **422**.

### POST /login

**Public.** Send `email` and `password`. Success returns **200** with `token`, `token_type` (Bearer), `expires_at` and `user`. The user object contains the same three fields as registration.

A token lasts 24 hours. Signing in again replaces the earlier token for that account, including on another device. Incorrect credentials return **401**.

### GET /me

**Login required.** No input fields. Use this when reopening the app to check the current session. The response contains `id`, `name` and `email` directly. There is no surrounding `user` object.

### POST /logout

**Login required.** No input fields. Success returns **204** with an empty body. Clear the saved session without trying to read JSON. The user's bookings remain available after the next login.

## 2. Find a demo trip

The following three endpoints are public. A traveller can browse before signing in.

### GET /locations

Use this to populate the departure and destination choices. It returns `routes`, a list of combinations of `mode`, `origin` and `destination` with upcoming seats.

After the user chooses a mode and origin, show matching destinations. A listed route may have no seats on the selected date. Check with the next endpoint.

### GET /trips

| Query field | Required? | Meaning |
| --- | --- | --- |
| `departure_date` | Yes | Calendar date in the departure city |
| `mode` | No | `flight`, `train` or `bus` |
| `origin` | No | Departure city from the route list, up to 64 characters |
| `destination` | No | A different city, up to 64 characters |
| `seats` | No | Number of passengers, 1 to 6. Defaults to 1 |

Success returns `demo` set to true, `currency` set to INR and a list named `trips`. The earliest departures appear first. Only upcoming trips with enough seats appear.

Each trip includes its numeric `id`, `mode`, `origin`, `destination`, `departure_date`, `departure_utc`, `arrival_utc`, `fare_paise` and `available` seats. Treat both fields ending in `_utc` as UTC before converting for display. Keep the original departure date when searching.

**Price example.** A `fare_paise` of 450000 means ₹4,500 per passenger. Two passengers would cost ₹9,000 at that fare. Divide paise by 100 when displaying rupees.

### GET /trips/{id}

Use the selected trip's numeric ID. The response has `demo`, `currency` and one `trip` with the fields above. Refresh it before confirming, since fare and seat counts may have changed. A sold-out trip can still appear here with zero available seats. A missing or departed trip returns **404**.

## 3. Create and manage demo bookings

All four endpoints require login. The backend identifies the customer from the token.

### POST /bookings

| Required field | Meaning |
| --- | --- |
| `trip_id` | Numeric ID from the local trip search |
| `passengers` | A list of 1 to 6 passenger names. Each name must contain 1 to 100 characters |

For two passengers, send two separate names in the list. The server calculates the total using that count and the current fare. Do not send a user ID, fare or payment information.

Success returns **201** with the booking details described below. Save the returned booking `id` for the confirmation page. Label it as a demo reservation.

**Avoid duplicate bookings.** Each successful submission creates a new booking. Disable repeated submissions while waiting. If the connection drops after submitting, check My bookings before trying again. A **409** means the trip departed or too few seats remain. Refresh the search.

### GET /bookings

Shows the current user's bookings, including cancellations, newest first. The `data` list holds up to 20 records. Use `page` to request another page, for example `/bookings?page=2`. Read `current_page`, `last_page` and `total` for navigation.

Each row includes `id`, `trip_id`, `mode`, `origin`, `destination`, `departure_utc`, `total_paise`, `created_at` and `cancelled_at`. A non-empty `cancelled_at` means cancelled. Passenger names are available in the detail request.

### GET /bookings/{id}

Use the booking UUID. Success returns `demo`, `id`, `status` (reserved or cancelled), `currency`, `total_paise`, `passengers` and `trip`. The total covers everyone on the booking. Use that saved amount even if the current trip fare changes. A missing booking or one belonging to another user returns **404**.

### DELETE /bookings/{id}

Ask the traveller to confirm before cancelling. Use the booking UUID. Success returns **200** with the updated booking and `status` set to cancelled. Seats are restored once. Cancelling an active reservation after departure returns **409**. No money is refunded because no payment was taken.

## 4. Search external providers

All four endpoints below require login. Send requests to Wayline. The backend contacts the provider. The three search responses have `bookable` set to false. Show results for comparison and journey planning only.

### POST /flights/offers — FlightAPI

Use this for one-way economy fares in INR.

| Field | Required? | Meaning |
| --- | --- | --- |
| `origin`, `destination` | Yes | Two different three-letter uppercase airport codes, such as DEL and BOM |
| `departure_date` | Yes | Tomorrow or later |
| `adults` | No | 1 to 6, default 1 |

The response includes `provider`, `bookable`, `adults`, `searched_at` and `offers`. Each offer includes the route, `departure`, `arrival`, `airlines`, `stops`, `amount` and `currency`. Zero stops means direct. A missing stop count means unknown.

**FlightAPI amounts are already in INR.** Display the returned offer amount for the search as supplied. Do not divide it by 100 or multiply it by the adult count. Identical searches can reuse results for 10 minutes. Show the search time so the customer knows when the price was checked.

### POST /trains/search — RailCore

Use this for trains between stations. For example, try NDLS to MMCT with a future date.

| Field | Required? | Meaning |
| --- | --- | --- |
| `origin`, `destination` | Yes | Two different station codes, each 2 to 5 uppercase letters or digits |
| `departure_date` | Yes | Today or later |
| `quota` | No | `GN` for General (default) or `TQ` for Tatkal |
| `match` | No | `station` for exact stations (default) or `city` to include other stations in the same cities |

The response includes `provider`, `bookable`, the requested route and date, `trains` and optional provider information in `meta`. The backend passes each train record through from RailCore.

Look for `train_number`, `train_name`, `from_station_code`, `to_station_code`, `departure_time`, `arrival_time` and `duration_minutes`. Show the actual stations on each row when using city matching. Leave missing details blank or show “Unavailable”. An empty train list is a successful search with no matches. Try another date or city matching.

### GET /transit/cities — supported city list

No input fields. Read the `cities` list and use its exact lowercase values for the next search. This list is separate from local booking routes, airport codes and railway station codes.

### POST /transit/search — Google Routes

Use this for public bus or train directions within India. All fields are required.

| Field | Meaning |
| --- | --- |
| `mode` | `bus` or `train` |
| `origin`, `destination` | Different cities from the transit city list |
| `departure_date` | A date within the next 100 days |
| `departure_time` | 24-hour Indian Standard Time, such as 14:30. The combined date and time must be in the future |

The response includes `provider` (Google Maps), `mode`, `bookable` and `journeys`. Each journey contains a `duration` and a list of `segments`. A segment is one leg of the journey. It contains `line`, `agencies`, `from`, `to`, `departure` and `arrival`. Walking steps are omitted. A journey can include transfers. This endpoint does not provide ticket inventory.

## 5. What to show when something goes wrong

| HTTP result | What it means | Suggested action |
| --- | --- | --- |
| 200 with an empty list | The search worked but found no matches | Offer another date or route |
| 401 | Invalid login or expired or replaced token | On login, ask the user to check credentials. On protected screens, ask them to sign in again |
| 404 | Trip or booking unavailable to this user | Return to the relevant list and refresh |
| 409 | Seats or departure time changed | Refresh the trip or booking before continuing |
| 422 | One or more input fields failed validation | Read `errors` and show each message beside its field |
| 429 | Too many requests or provider limit reached | Pause requests. Respect the Retry-After header when present |
| 502 | Provider rejected the request or returned an unexpected result | Show a temporary search problem. Report it to the backend team if it persists |
| 503 | A provider is missing server configuration | Mark that search unavailable and notify the backend team |
| 504 | The provider could not be reached in time | Let the traveller retry the search |

The general limit is 60 requests per minute. Registration and login each have a 10-per-minute limit. Each external search endpoint has a 5-per-minute limit. Run provider searches when the user submits a complete form. Avoid triggering them on each keystroke.

## 6. Suggested integration checks

1. Register a test user, sign in and confirm that the profile shows the same account.
2. Select a local route and future date. Search for two seats and check the price in rupees.
3. Reserve for two fictional passengers. Confirm the booking appears in My bookings and opens by its UUID.
4. Cancel it and check the updated status and seat count.
5. Try the three provider searches. Verify that empty results and service errors look different and that provider results have no booking action.
6. Sign out. Confirm that private screens require login again.
