export type Weather = {
  temperature: number;
  code: number;
  observedAt: number;
  sunrise: number;
  sunset: number;
  forecast?: { time: number; high: number; low: number; code: number }[];
};

const endpoint =
  process.env.NEXT_PUBLIC_WEATHER_ENDPOINT ||
  'https://api.open-meteo.com/v1/forecast';
export const weatherEnabled =
  process.env.NEXT_PUBLIC_WEATHER_ENDPOINT !== 'disabled';
export const weatherCacheTime = 15 * 60_000;
const cache = new Map<string, { weather: Weather; expires: number }>();

export async function fetchWeather(
  lat: number,
  lng: number,
  timeZone: string,
  signal: AbortSignal,
) {
  const key = `${lat},${lng}`;
  const cached = cache.get(key);
  if (cached && cached.expires > Date.now()) return cached.weather;

  const url = new URL(endpoint, window.location.origin);
  url.search = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lng),
    timezone: timeZone,
    current: 'temperature_2m,weather_code',
    daily: 'sunrise,sunset,temperature_2m_max,temperature_2m_min,weather_code',
    timeformat: 'unixtime',
    forecast_days: '3',
  }).toString();
  const response = await fetch(url, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(7000)]),
  });
  if (!response.ok) throw new Error('Weather unavailable');

  const { current, daily } = await response.json();
  const weather = {
    temperature: current?.temperature_2m,
    code: current?.weather_code,
    observedAt: current?.time * 1000,
    sunrise: daily?.sunrise?.[0] * 1000,
    sunset: daily?.sunset?.[0] * 1000,
  };
  if (!Object.values(weather).every(Number.isFinite))
    throw new Error('Incomplete weather data');
  const forecast = Array.isArray(daily?.time)
    ? daily.time.slice(0, 3).flatMap((time: number, index: number) => {
        const high = daily.temperature_2m_max?.[index];
        const low = daily.temperature_2m_min?.[index];
        const code = daily.weather_code?.[index];
        return [time, high, low, code].every(Number.isFinite)
          ? [{ time: time * 1000, high, low, code }]
          : [];
      })
    : [];
  const report: Weather = { ...weather, forecast };
  cache.set(key, { weather: report, expires: Date.now() + weatherCacheTime });
  return report;
}

export function weatherDescription(code: number) {
  if (code === 0) return 'Clear';
  if (code <= 3) return code === 3 ? 'Overcast' : 'Partly cloudy';
  if (code <= 48) return 'Fog';
  if (code <= 57) return 'Drizzle';
  if (code <= 67) return code === 65 ? 'Heavy rain' : 'Rain';
  if (code <= 77) return 'Snow';
  if (code <= 82) return 'Rain showers';
  if (code <= 86) return 'Snow showers';
  return 'Thunderstorms';
}

const cityZones: Record<string, string> = {
  DXB: 'Asia/Dubai',
  CDG: 'Europe/Paris',
  LHR: 'Europe/London',
  SIN: 'Asia/Singapore',
  JFK: 'America/New_York',
  HND: 'Asia/Tokyo',
};

export function localZone(code: string) {
  return cityZones[code] ?? 'Asia/Kolkata';
}

export function lightAt(now: number, timeZone?: string, weather?: Weather) {
  if (weather && Math.abs(now - weather.sunrise) < 86_400_000) {
    if (
      now >= weather.sunrise - 30 * 60_000 &&
      now < weather.sunrise + 60 * 60_000
    )
      return 'morning';
    if (
      now >= weather.sunset - 60 * 60_000 &&
      now < weather.sunset + 30 * 60_000
    )
      return 'sunset';
    return now < weather.sunrise || now >= weather.sunset ? 'night' : 'day';
  }
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      hourCycle: 'h23',
      timeZone,
    }).format(now),
  );
  if (hour < 5 || hour >= 20) return 'night';
  if (hour < 8) return 'morning';
  return hour >= 17 ? 'sunset' : 'day';
}
