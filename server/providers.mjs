export const services = new Set([
  'Flights',
  'Hotels',
  'Holidays',
  'Trains',
  'Buses',
  'Cabs',
  'Visa',
]);

export function validateItinerary(value) {
  if (
    !value ||
    typeof value.place !== 'string' ||
    !value.place.trim() ||
    value.place.length > 100 ||
    !Array.isArray(value.activities) ||
    value.activities.length < 1 ||
    value.activities.length > 14 ||
    !value.activities.every(
      (item) => typeof item === 'string' && item.trim() && item.length <= 500,
    )
  ) {
    throw new Error('Invalid upstream itinerary');
  }
  return {
    place: value.place,
    activities: value.activities,
    ...(typeof value.country === 'string' && {
      country: value.country.slice(0, 100),
    }),
    ...(typeof value.style === 'string' && { style: value.style.slice(0, 30) }),
    ...(typeof value.budget === 'string' && {
      budget: value.budget.slice(0, 100),
    }),
  };
}

export function validateQuotes(value) {
  if (!Array.isArray(value) || value.length > 50)
    throw new Error('Invalid upstream quotes');
  return value.map(({ name, detail, price }) => {
    if (
      typeof name !== 'string' ||
      !name.trim() ||
      name.length > 100 ||
      typeof detail !== 'string' ||
      detail.length > 500 ||
      !Number.isFinite(price) ||
      price < 0
    ) {
      throw new Error('Invalid upstream quote');
    }
    return { name, detail, price };
  });
}

export function validateSearchRequest(value) {
  return Boolean(
    value &&
    services.has(value.service) &&
    value.fields &&
    typeof value.fields === 'object' &&
    !Array.isArray(value.fields) &&
    Object.keys(value.fields).length <= 32 &&
    Object.values(value.fields).every(
      (field) => typeof field === 'string' && field.length <= 250,
    ),
  );
}

export async function requestProvider(
  endpoint,
  secret,
  body,
  validate,
  fetchProvider = fetch,
) {
  const url = new URL(endpoint);
  if (url.protocol !== 'https:') throw new Error('Provider requires HTTPS');
  const response = await fetchProvider(url, {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
    headers: {
      'Content-Type': 'application/json',
      ...(secret ? { Authorization: `Bearer ${secret}` } : {}),
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error('Provider unavailable');
  return validate(await response.json());
}
