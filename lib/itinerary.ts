export type Itinerary = {
  place: string;
  days: number;
  budget?: string;
  style: string;
  country?: string;
  activities: string[];
};

const endpoint = process.env.NEXT_PUBLIC_ITINERARY_ENDPOINT;
export const conciergeConfigured = Boolean(endpoint);

export async function requestItinerary(
  prompt: string,
  origin: string,
): Promise<Itinerary> {
  if (!endpoint) throw new Error('Concierge endpoint is unavailable');
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt, origin }),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error('Concierge request failed');
  const data: unknown = await response.json();
  if (!data || typeof data !== 'object') throw new Error('Invalid itinerary');
  const { place, activities, style, budget, country } =
    data as Partial<Itinerary>;
  if (
    typeof place !== 'string' ||
    !place.trim() ||
    place.length > 100 ||
    !Array.isArray(activities) ||
    !activities.length ||
    activities.length > 14 ||
    !activities.every(
      (value) =>
        typeof value === 'string' && value.trim() && value.length <= 500,
    )
  )
    throw new Error('Invalid itinerary');

  return {
    place,
    days: activities.length,
    activities,
    style: typeof style === 'string' ? style.slice(0, 30) : 'flexible',
    country: typeof country === 'string' ? country.slice(0, 100) : undefined,
    budget: typeof budget === 'string' ? budget.slice(0, 100) : undefined,
  };
}
