import type { SearchRequest } from './travel';

export type SearchResult = { name: string; detail: string; price: number };
export interface TravelSearchProvider {
  search(request: SearchRequest): Promise<SearchResult[]>;
}

export const mockTravelSearch: TravelSearchProvider = {
  async search(request) {
    return sampleSearch(request);
  },
};

export function sampleSearch({ service, fields }: SearchRequest) {
  const names = {
    Flights: ['Morning economy', 'Afternoon economy', 'Evening economy'],
    Hotels: [
      'City boutique stay',
      'Signature resort stay',
      'Private residence',
    ],
    Holidays: ['City highlights', 'Scenic discovery', 'Private guided escape'],
    Trains: ['Morning express', 'Daytime express', 'Overnight service'],
    Buses: ['Morning coach', 'Afternoon coach', 'Overnight coach'],
    Cabs: ['Standard sedan', 'Comfort sedan', 'Premium SUV'],
    Visa: [
      'Check the official embassy website',
      'Review the travel purpose',
      'Prepare your questions',
    ],
  };
  const prices = {
    Flights: 4290,
    Hotels: 6800,
    Holidays: 32900,
    Trains: 980,
    Buses: 750,
    Cabs: 1290,
    Visa: 0,
  };
  const destination =
    service === 'Hotels'
      ? fields.destination
      : service === 'Holidays' || service === 'Visa'
        ? fields.country
        : fields.to;
  const route = ['Hotels', 'Visa'].includes(service)
    ? destination
    : [fields.from, destination].filter(Boolean).join(' → ');
  const preferences = {
    Flights: [
      fields.cabin || 'Economy',
      fields.fare || 'Regular',
      fields.type || 'One way',
    ],
    Hotels: [
      fields.property || 'Any property',
      fields.roomType || 'Any room',
      `${fields.rooms || '1'} room(s)`,
    ],
    Holidays: [fields.duration || '3–5 days', fields.mood || 'Any style'],
    Trains: [fields.trainClass || 'AC Chair Car'],
    Buses: [`${fields.travellers || '1'} passenger(s)`],
    Cabs: [fields.vehicle || 'Sedan', fields.time || '09:00'],
    Visa: [],
  };
  const cabin =
    (
      { 'Premium economy': 1.5, Business: 2.4, First: 3.8 } as Record<
        string,
        number
      >
    )[fields.cabin] || 1;
  const amount =
    service === 'Flights'
      ? Math.round(prices.Flights * cabin)
      : prices[service];
  return names[service].map((name, index) => ({
    name,
    detail:
      service === 'Visa'
        ? 'Confirm requirements with the destination’s official immigration authority.'
        : [route, ...preferences[service]].filter(Boolean).join(' · '),
    price: amount ? amount + index * Math.round(amount * 0.25) : 0,
  }));
}

const liveEndpoint = process.env.NEXT_PUBLIC_SEARCH_ENDPOINT;

export async function searchTravel(request: SearchRequest) {
  if (!liveEndpoint)
    return {
      source: 'demo' as const,
      results: await mockTravelSearch.search(request),
    };
  try {
    const response = await fetch(liveEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error('Supplier unavailable');
    const results: unknown = await response.json();
    if (
      !Array.isArray(results) ||
      results.length > 50 ||
      !results.every(
        (result) =>
          result &&
          typeof result.name === 'string' &&
          result.name.length <= 100 &&
          typeof result.detail === 'string' &&
          result.detail.length <= 500 &&
          Number.isFinite(result.price) &&
          result.price >= 0,
      )
    )
      throw new Error('Invalid supplier results');
    return { source: 'provider' as const, results: results as SearchResult[] };
  } catch {
    return {
      source: 'fallback' as const,
      results: await mockTravelSearch.search(request),
    };
  }
}
