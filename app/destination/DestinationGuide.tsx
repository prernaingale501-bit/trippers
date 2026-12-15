'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowUpRight, Compass, MapPin } from 'lucide-react';
import {
  getDestinationDetails,
  getDestinationPhotos,
  type DestinationDetails,
  type DestinationPhoto,
} from '../../lib/destination-guide';
import { cities, destinationGuidePath } from '../../lib/travel';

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
  const nearby = cities.find((city) => city.name.toLowerCase() === name.toLowerCase())?.nearby;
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
      <div className="wrap guide-content">
        <div className="destination-heading">
          <h1 className="gallery-title">{name || 'Explore a destination'}</h1>
          {name && <Link className="primary" href={bookingHref}>Find stays <ArrowUpRight size={16} /></Link>}
        </div>
        {name && (
          <nav className="destination-nav" aria-label="Destination sections">
            <a href="#destination-photos">Photos</a>
            {details?.overview && <a href="#destination-overview">Overview</a>}
            {!!details?.places.length && <a href="#destination-activities">Things to do</a>}
            {!!nearby?.length && <a href="#destination-nearby">Nearby places</a>}
          </nav>
        )}
        <div id="destination-photos" className="destination-section">
        {!name && <p className="guide-status">Choose a destination from the homepage.</p>}
        {name && !failed && !photos && <p className="guide-status" role="status">Loading photos…</p>}
        {failed && (
          <div className="guide-status" role="status">
            <p>The photos couldn’t load right now.</p>
            <button type="button" className="secondary" onClick={() => {
              setFailed(false);
              setAttempt((previous) => previous + 1);
            }}>Try again</button>
          </div>
        )}
        {visible?.length === 0 && <p className="guide-status">No photos are available for {name}.</p>}
        {visible && visible.length > 0 && (
          <div className="destination-gallery" aria-label={`Photos of ${name}`} data-featured={Math.min(visible.length, 3)}>
            {visible.map((photo, index) => (
              <figure key={photo.source}>
                <img
                  src={photo.source}
                  alt={photo.title.replace(/\.[^.]+$/, '').replaceAll('_', ' ')}
                  loading={index < 3 ? 'eager' : 'lazy'}
                  onError={() => setBroken((previous) => [...previous, photo.source])}
                />
                <figcaption className="guide-credit">
                  {photo.title}
                  {photo.artist && ` · ${photo.artist}`}
                  {' · '}
                  {photo.licenseUrl ? <a href={photo.licenseUrl}>{photo.license}</a> : photo.license}
                </figcaption>
              </figure>
            ))}
          </div>
        )}
        </div>
        {details?.overview && (
          <section className="destination-section destination-copy" id="destination-overview">
            <h2>About {name}</h2>
            <p>{details.overview}</p>
            <small>Text from Wikipedia contributors · CC BY-SA 4.0</small>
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
