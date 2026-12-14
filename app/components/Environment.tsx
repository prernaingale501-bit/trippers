import { useEffect, useState } from 'react';
import { CloudSun, Clock3 } from 'lucide-react';
import type { cities } from '../../lib/travel';
import {
  fetchWeather,
  lightAt,
  localZone,
  weatherCacheTime,
  weatherDescription,
  weatherEnabled,
  type Weather,
} from '../../lib/weather';

type City = (typeof cities)[number];
const modes = {
  live: 'Local time',
  morning: 'Morning',
  day: 'Day',
  sunset: 'Sunset',
  night: 'Night',
};
export type EnvironmentMode = keyof typeof modes;

export function useEnvironment(city: City, mode: EnvironmentMode) {
  const [now, setNow] = useState<number>();
  const [report, setReport] = useState<{ code: string; weather?: Weather }>();
  const timeZone = localZone(city.code);
  const { code, lat, lng } = city;
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const timer = window.setInterval(tick, 30_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!weatherEnabled) return;
    const controller = new AbortController();
    const refresh = async () => {
      if (document.hidden) return;
      try {
        const weather = await fetchWeather(
          lat,
          lng,
          timeZone,
          controller.signal,
        );
        if (!controller.signal.aborted) setReport({ code, weather });
      } catch {
        if (!controller.signal.aborted) setReport({ code });
      }
    };
    void refresh();
    const timer = window.setInterval(refresh, weatherCacheTime);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [code, lat, lng, timeZone]);

  const weather = report?.code === code ? report.weather : undefined;
  const lighting =
    mode === 'live' ? (now ? lightAt(now, timeZone, weather) : 'day') : mode;
  const formatter = new Intl.DateTimeFormat('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone,
  });
  return {
    lighting,
    time: now ? formatter.format(now) : undefined,
    weather,
    updated: weather ? formatter.format(weather.observedAt) : undefined,
    sun: weather
      ? [formatter.format(weather.sunrise), formatter.format(weather.sunset)]
      : undefined,
    loading: weatherEnabled && report?.code !== code,
  };
}

export function EnvironmentControl({
  mode,
  setMode,
}: {
  mode: EnvironmentMode;
  setMode: (mode: EnvironmentMode) => void;
}) {
  return (
    <label className="environment-control">
      <span>Scene lighting</span>
      <select
        value={mode}
        onChange={(event) => setMode(event.target.value as EnvironmentMode)}
      >
        {Object.entries(modes).map(([value, label]) => (
          <option key={value} value={value}>
            {value === 'live' ? label : `${label} preview`}
          </option>
        ))}
      </select>
    </label>
  );
}

export function DestinationIntelligence({
  city,
  environment,
}: {
  city: City;
  environment: ReturnType<typeof useEnvironment>;
}) {
  const { weather, time, updated, loading, sun } = environment;
  const day = new Intl.DateTimeFormat('en', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: localZone(city.code),
  });
  return (
    <section
      className="wrap editorial"
      id="intelligence"
      aria-labelledby="intelligence-title"
    >
      <p className="eyebrow">DESTINATION INTELLIGENCE</p>
      <h2 id="intelligence-title">Right now in {city.name}</h2>
      <div className="intelligence-grid">
        <div className="route-card">
          <Clock3 size={21} aria-hidden="true" />
          <div>
            <strong>{time ?? '—'}</strong>
            <p>Local time · {localZone(city.code)}</p>
          </div>
        </div>
        <div className="route-card">
          <CloudSun size={21} aria-hidden="true" />
          <div>
            <strong>
              {weather
                ? `${Math.round(weather.temperature)}°C · ${weatherDescription(weather.code)}`
                : loading
                  ? 'Checking weather…'
                  : 'Weather unavailable'}
            </strong>
            <p>
              {updated ? `Conditions at ${updated} local time · ` : ''}
              <a href="https://open-meteo.com/">Open-Meteo</a>
            </p>
          </div>
        </div>
      </div>
      {(sun || Boolean(weather?.forecast?.length)) && (
        <details className="sample-rooms">
          <summary>Sunrise, sunset and forecast</summary>
          {sun && (
            <p>
              Sunrise {sun[0]} · Sunset {sun[1]} local time
            </p>
          )}
          {weather?.forecast && (
            <ul>
              {weather.forecast.map((forecast) => (
                <li key={forecast.time}>
                  {day.format(forecast.time)} ·{' '}
                  {weatherDescription(forecast.code)} ·{' '}
                  {Math.round(forecast.low)}–{Math.round(forecast.high)}°C
                </li>
              ))}
            </ul>
          )}
        </details>
      )}
    </section>
  );
}
