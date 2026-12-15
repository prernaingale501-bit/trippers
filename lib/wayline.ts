export type Mode = 'flight' | 'train' | 'bus';
export type Route = { mode: Mode; origin: string; destination: string };
export type Trip = Route & {
  id: number;
  departure_date: string;
  departure_utc: string;
  arrival_utc: string;
  fare_paise: number;
  available: number;
};
export type User = { id: number; name: string; email: string };
export type Session = { token?: string; expires_at: string; user: User };
export type Booking = {
  id: string;
  status: 'reserved' | 'cancelled';
  total_paise: number;
  passengers: string[];
  trip: Trip;
};
export type BookingPage = {
  data: (Route & { id: string; departure_utc: string; total_paise: number; cancelled_at: string | null })[];
  current_page: number;
  last_page: number;
};
export class ApiError extends Error {
  constructor(public status: number, message: string, public retryAfter: string | null = null) {
    super(message);
  }
}
const retryAtByPath = new Map<string, number>();

export async function api<T>(
  path: string,
  options: { method?: 'GET' | 'POST' | 'DELETE'; body?: object; idempotencyKey?: string; adapter?: 'flight-mock' } = {},
): Promise<T> {
  const retryAt = retryAtByPath.get(path) ?? 0;
  if (Date.now() < retryAt) {
    throw new ApiError(429, 'Too many requests. Wait before trying again.');
  }
  const headers = new Headers({ Accept: 'application/json' });
  if (options.adapter) headers.set('X-TripVerse-Adapter', options.adapter);
  if (options.body) headers.set('Content-Type', 'application/json');
  if (options.idempotencyKey) headers.set('Idempotency-Key', options.idempotencyKey);
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? '';
  let response: Response;
  try {
    response = await fetch(`${basePath}/api/v1${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body && JSON.stringify(options.body),
      cache: 'no-store',
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new ApiError(0, 'The travel service could not be reached. Try again in a moment.');
  }
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const fields = data?.errors && Object.values(data.errors).flat().filter((message): message is string => typeof message === 'string');
    const retryAfter = response.headers.get('Retry-After');
    if (response.status === 429 && retryAfter) {
      const seconds = Number(retryAfter);
      const retryAt = Number.isFinite(seconds)
        ? Date.now() + seconds * 1000
        : Date.parse(retryAfter);
      if (Number.isFinite(retryAt)) retryAtByPath.set(path, retryAt);
    }
    throw new ApiError(response.status, fields?.join(' ') || data?.message || data?.error?.message || 'The request could not be completed.', retryAfter);
  }
  return data as T;
}
export const searchWaylineTrips = (route: Route, departureDate: string, seats: number) => {
  const city = (value: string) => value.trim().replace(/\s+\([A-Z0-9]{3,4}\)$/i, '').toLowerCase();
  const query = new URLSearchParams({
    mode: route.mode, origin: city(route.origin), destination: city(route.destination),
    departure_date: departureDate, seats: String(seats),
  });
  return api<{ demo: true; currency: 'INR'; trips: Trip[] }>(`/trips?${query}`);
};
const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
export const formatPaise = (paise: number) => rupees.format(paise / 100);
export const formatTripTime = (utc: string, city: string) => {
  const date = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(utc) ? utc : `${utc.replace(' ', 'T')}Z`);
  const timeZone = city === 'dubai' ? 'Asia/Dubai' : city === 'singapore' ? 'Asia/Singapore' : 'Asia/Kolkata';
  return Number.isNaN(date.getTime()) ? utc : new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium', timeStyle: 'short', timeZone,
  }).format(date);
};
