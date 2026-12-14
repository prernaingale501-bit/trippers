'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowUpRight, ChevronLeft, ChevronRight, Compass, MapPin } from 'lucide-react';
import {
  getDestinationDetails,
  getDestinationPhotos,
  type DestinationDetails,
  type DestinationPhoto,
} from '../../lib/destination-guide';
import { cities, destinationGuidePath, destinations } from '../../lib/travel';
import { weatherDescription } from '../../lib/weather';
import { useEnvironment } from '../components/Environment';

export default function DestinationGuide() {
  const query = useSearchParams();
  const name = (query.get('city') ?? '').trim().slice(0, 100);
  return <PhotoGallery key={name} name={name} />;
}

function PhotoGallery({ name }: { name: string }) {
  const [photos, setPhotos] = useState<DestinationPhoto[]>();
  const [details, setDetails] = useState<DestinationDetails>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [broken, setBroken] = useState<string[]>([]);
  const visible = photos?.filter((photo) => !broken.includes(photo.source));
  const city = cities.find((city) => city.name.toLowerCase() === name.toLowerCase());
  const destination = destinations.find((item) => item.name.toLowerCase() === name.toLowerCase());
  const nearby = city?.nearby;
  const bookingHref = `/?${new URLSearchParams({ stay: name })}#booking`;

  useEffect(() => {
    if (!name) return;
    const controller = new AbortController();
    const detailsController = new AbortController();
    const detailTimeout = window.setTimeout(() => detailsController.abort(), 12_000);
    void getDestinationDetails(name, detailsController.signal).then(
      (result) => {
        if (!detailsController.signal.aborted) setDetails(result);
      },
      () => {},
    ).finally(() => clearTimeout(detailTimeout));
    const timeout = window.setTimeout(() => {
      controller.abort();
      setFailed(true);
    }, 12_000);
    getDestinationPhotos(name, controller.signal).then(
      (result) => {
        if (!controller.signal.aborted) setPhotos(result);
      },
      () => {
        if (!controller.signal.aborted) setFailed(true);
      },
    ).finally(() => clearTimeout(timeout));
    return () => {
      clearTimeout(timeout);
      clearTimeout(detailTimeout);
      controller.abort();
      detailsController.abort();
    };
  }, [name, attempt]);

  return (
    <main className="destination-guide">
      <header className="guide-header">
        <div className="wrap">
          <Link href="/" className="guide-brand"><Compass size={23} /> TripVerse</Link>
          <Link href="/" className="guide-back"><ArrowLeft size={16} /> Back to home</Link>
        </div>
      </header>
      {name && (
        <nav className="wrap destination-breadcrumb" aria-label="Breadcrumb">
          <Link href="/#destinations">Explore</Link>
          {(city?.country || destination?.country) && <span>{city?.country || destination?.country}</span>}
          <span aria-current="page">{name}</span>
        </nav>
      )}
      {visible && visible.length > 0 && (
        <DestinationCarousel
          name={name}
          photos={visible}
          onError={(source) => setBroken((previous) => [...previous, source])}
        />
      )}
      {name && !failed && !photos && <p className="wrap guide-status" role="status">Loading photos…</p>}
      {failed && (
          <div className="wrap guide-status" role="status">
            <p>The photos couldn’t load right now.</p>
            <button type="button" className="secondary" onClick={() => {
              setFailed(false);
              setAttempt((previous) => previous + 1);
            }}>Try again</button>
          </div>
      )}
      {visible?.length === 0 && <p className="wrap guide-status">No photos are available for {name}.</p>}
      <div className="destination-intro">
        <div className="wrap">
          <div className="destination-heading">
            <div>
              <h1 className="gallery-title">{name || 'Explore a destination'}</h1>
              {destination?.description && <p>{destination.description}</p>}
            </div>
            {name && <Link className="primary" href={bookingHref}>Find stays <ArrowUpRight size={16} /></Link>}
          </div>
          {name && (
            <nav className="destination-nav" aria-label="Destination sections">
              {(details?.overview || city) && <a href="#destination-overview">Overview</a>}
              {!!details?.places.length && <a href="#destination-activities">Things to do</a>}
              <a href="#destination-booking">Book</a>
              {!!nearby?.length && <a href="#destination-nearby">Nearby places</a>}
            </nav>
          )}
        </div>
      </div>
      <div className="wrap guide-content">
        {!name && <p className="guide-status">Choose a destination from the homepage.</p>}
        {(details?.overview || city) && (
          <section className="destination-section destination-copy" id="destination-overview">
            <h2>About {name}</h2>
            {details?.overview && <>
              <p>{details.overview}</p>
              <small>Text from Wikipedia contributors · CC BY-SA 4.0</small>
            </>}
            {city && <DestinationWeather city={city} />}
          </section>
        )}
        {name && (
          <section className="destination-section destination-booking" id="destination-booking">
            <h2>Plan your stay in {name}</h2>
            <Link className="secondary" href={bookingHref}>Search hotels <ArrowUpRight size={16} /></Link>
          </section>
        )}
        {!!details?.places.length && (
          <section className="destination-section" id="destination-activities">
            <h2>Things to do</h2>
            <ul className="destination-list">
              {details.places.map((place) => <li key={place}><MapPin size={17} />{place}</li>)}
            </ul>
            <small>Listings from Wikivoyage contributors · CC BY-SA 4.0</small>
          </section>
        )}
        {!!nearby?.length && (
          <section className="destination-section" id="destination-nearby">
            <h2>Nearby places</h2>
            <ul className="destination-list">
              {nearby.map((place) => (
                <li key={place}><Link href={destinationGuidePath(place)}>{place}<ArrowUpRight size={16} /></Link></li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </main>
  );
}

function DestinationWeather({ city }: { city: (typeof cities)[number] }) {
  const { weather } = useEnvironment(city);
  if (!weather) return null;
  return (
    <div className="destination-weather">
      <h3>Current weather</h3>
      <p>{Math.round(weather.temperature)}°C · {weatherDescription(weather.code)}</p>
    </div>
  );
}

function DestinationCarousel({ name, photos, onError }: {
  name: string;
  photos: DestinationPhoto[];
  onError: (source: string) => void;
}) {
  const track = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState(0);

  function move(direction: number) {
    const element = track.current;
    const slide = element?.firstElementChild;
    if (element && slide) element.scrollBy({ left: direction * slide.getBoundingClientRect().width });
  }

  return (
    <section className="destination-carousel" aria-label={`Photos of ${name}`}>
      <div
        className="destination-gallery"
        ref={track}
        tabIndex={0}
        onScroll={(event) => {
          const element = event.currentTarget;
          const distance = element.scrollWidth - element.clientWidth;
          setPosition(distance ? Math.min(1, Math.max(0, element.scrollLeft / distance)) : 0);
        }}
      >
        {photos.map((photo, index) => (
          <figure key={photo.source}>
            <img
              src={photo.source}
              alt={photo.title.replace(/\.[^.]+$/, '').replaceAll('_', ' ')}
              loading={index < 3 ? 'eager' : 'lazy'}
              onError={() => onError(photo.source)}
            />
            <figcaption className="guide-credit">
              {photo.artist || photo.title}{' · '}
              {photo.licenseUrl ? <a href={photo.licenseUrl}>{photo.license}</a> : photo.license}
            </figcaption>
          </figure>
        ))}
      </div>
      {photos.length > 1 && (
        <div className="destination-carousel-controls">
          <button type="button" aria-label="Previous photos" disabled={position < 0.01} onClick={() => move(-1)}>
            <ChevronLeft size={20} />
          </button>
          <div className="destination-carousel-progress" aria-hidden="true">
            <span style={{ left: `${position * 72}%` }} />
          </div>
          <button type="button" aria-label="Next photos" disabled={position > 0.99} onClick={() => move(1)}>
            <ChevronRight size={20} />
          </button>
        </div>
      )}
    </section>
  );
}
