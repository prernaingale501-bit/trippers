import { api } from '../wayline';

export type ComparisonProvider = 'flight' | 'train' | 'transit';
export type ComparisonItem = {
  title: string;
  details: string[];
  price?: { amount: number; currency: string };
};
export type ComparisonResult = {
  provider: string;
  searchedAt?: string;
  items: ComparisonItem[];
};

type Value = string | number | string[] | null | undefined;
type Row = Record<string, Value>;
type ResponseShape = {
  provider: string;
  searched_at?: string;
  offers?: Row[];
  trains?: Row[];
  journeys?: { duration?: string; segments: Row[] }[];
};

const label = (value: Value) => Array.isArray(value) ? value.join(', ') : String(value ?? 'Unavailable');
const routeTime = (from: Value, departure: Value, to: Value, arrival: Value) =>
  `${label(from)} ${label(departure)} → ${label(to)} ${label(arrival)}`;

export async function fetchTransitCities() {
  return (await api<{ cities: string[] }>('/transit/cities')).cities;
}

/** Converts each provider's response into UI-neutral comparison rows. */
export async function searchComparison(provider: ComparisonProvider, fields: Record<string, FormDataEntryValue>): Promise<ComparisonResult> {
  const body: Record<string, string | number> = Object.fromEntries(
    Object.entries(fields).map(([key, value]) => [key, String(value)]),
  );
  if (provider !== 'transit') {
    body.origin = String(body.origin).trim().toUpperCase();
    body.destination = String(body.destination).trim().toUpperCase();
  }
  if (provider === 'flight') body.adults = Number(body.adults);
  const paths: Record<ComparisonProvider, string> = {
    flight: '/flights/offers',
    train: '/trains/search',
    transit: '/transit/search',
  };
  const response = await api<ResponseShape>(paths[provider], { method: 'POST', body });

  if (provider === 'flight') {
    return {
      provider: response.provider,
      searchedAt: response.searched_at,
      items: (response.offers ?? []).map((offer) => ({
        title: label(offer.airlines),
        details: [
          `${label(offer.departure)} → ${label(offer.arrival)}`,
          offer.stops === 0 ? 'Direct' : `Stops: ${label(offer.stops)}`,
        ],
        ...(typeof offer.amount === 'number' ? {
          price: { amount: offer.amount, currency: String(offer.currency ?? 'INR') },
        } : {}),
      })),
    };
  }
  if (provider === 'train') {
    return {
      provider: response.provider,
      searchedAt: response.searched_at,
      items: (response.trains ?? []).map((train) => ({
        title: `${label(train.train_name)} · ${label(train.train_number)}`,
        details: [routeTime(train.from_station_code, train.departure_time, train.to_station_code, train.arrival_time),
          ...(typeof train.duration_minutes === 'number' ? [`${train.duration_minutes} min`] : [])],
      })),
    };
  }
  return {
    provider: response.provider,
    searchedAt: response.searched_at,
    items: (response.journeys ?? []).map((journey) => ({
      title: journey.duration ?? 'Transit journey',
      details: journey.segments.map((segment) =>
        `${label(segment.line)} · ${routeTime(segment.from, segment.departure, segment.to, segment.arrival)}`,
      ),
    })),
  };
}
