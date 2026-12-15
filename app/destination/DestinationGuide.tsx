'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft, ArrowRight, ArrowUpRight, CalendarDays, Check, Compass,
  MapPin, Search, Sparkles, Sun, Utensils, Waves,
} from 'lucide-react';
import { getDestinationPhotos, type DestinationPhoto } from '../../lib/destination-guide';
import { exploreHref, fetchDestination, listDestinations, slugForName, type Destination } from '../../lib/explore';
import { cities } from '../../lib/travel';
import { fetchWeather, localZone, weatherDescription, type Weather } from '../../lib/weather';

type Attraction = { name: string; summary: string };

function parseGuide(destination: Destination) {
  const text = destination.description || destination.full_description || destination.short_description || '';
  const sectionMatch = text.match(/TOP ATTRACTIONS\s*([\s\S]*?)(?=\n\s*THINGS TO EXPERIENCE|\n\s*FOOD AND CULTURE|\n\s*BEST TIME TO VISIT|\n\s*TRAVEL EXPERIENCE|$)/i);
  const attractions: Attraction[] = (sectionMatch?.[1] || '').split(/\r?\n/)
    .map((line) => line.trim().replace(/^[-•]\s*/, ''))
    .filter(Boolean)
    .map((line) => {
      const split = line.match(/^([^:]+):\s*(.*)$/);
      return split ? { name: split[1].trim(), summary: split[2].trim() } : { name: line, summary: '' };
    });
  const take = (title: string, next: string) => {
    const match = text.match(new RegExp(`${title}\\s*([\\s\\S]*?)(?=\\n\\s*${next}|$)`, 'i'));
    return match?.[1]?.trim().replace(/\s+/g, ' ') || '';
  };
  return {
    attractions,
    experiences: take('THINGS TO EXPERIENCE', 'FOOD AND CULTURE|BEST TIME TO VISIT|TRAVEL EXPERIENCE'),
    food: take('FOOD AND CULTURE', 'BEST TIME TO VISIT|TRAVEL EXPERIENCE'),
    visit: destination.best_time_to_visit || take('BEST TIME TO VISIT', 'TRAVEL EXPERIENCE'),
    travel: take('TRAVEL EXPERIENCE', '$'),
  };
}

export default function DestinationGuide() {
  const query = useSearchParams();
  const name = (query.get('city') ?? '').trim().slice(0, 100);
  const slug = query.get('slug') || slugForName(name);
  return <DestinationLoader key={slug} slug={slug} />;
}

function DestinationLoader({ slug }: { slug: string }) {
  const [destination, setDestination] = useState<Destination>();
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!slug) return;
    let active = true;
    fetchDestination(slug).then((d) => { if (active) setDestination(d); }, (e) => {
      if (active) setError(e instanceof Error ? e.message : 'Destination unavailable.');
    });
    return () => { active = false; };
  }, [slug, attempt]);
  if (destination) return <CityExplore destination={destination} />;
  return <main className="destination-guide city-explore"><header className="city-topbar"><div className="city-topbar-inner"><Link href="/explore/" className="city-back"><ArrowLeft size={17} /> All destinations</Link><Link href="/" className="city-brand"><Compass size={20} /> tripverse</Link><span /></div></header><div className="city-state wrap">{!slug ? <p>Choose a destination from Explore.</p> : error ? <div role="alert"><p>{error}</p><button className="secondary" onClick={() => { setError(''); setAttempt((a) => a + 1); }}>Try again</button></div> : <p role="status">Loading destination…</p>}</div></main>;
}

function CityExplore({ destination }: { destination: Destination }) {
  const [photos, setPhotos] = useState<DestinationPhoto[]>([]);
  const [photoError, setPhotoError] = useState(false);
  const [related, setRelated] = useState<Destination[]>([]);
  const [filter, setFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState(false);
  const [saved, setSaved] = useState(false);
  const [travelView, setTravelView] = useState<'best' | 'weather'>('best');
  const [weather, setWeather] = useState<Weather>();
  const [weatherLoading, setWeatherLoading] = useState(false);
  const guide = useMemo(() => parseGuide(destination), [destination]);
  const weatherCity = cities.find((item) => item.name.toLowerCase() === destination.name.toLowerCase());
  const cover = destination.cover_image_url;
  const bookHref = `/?${new URLSearchParams({ stay: destination.name })}#booking`;
  const photoItems = [
    ...(cover ? [{ source: cover, title: destination.name, artist: '', license: '' }] : []),
    ...photos.filter((photo) => photo.source !== cover),
  ].slice(0, 4);
  const categories = ['All', 'Beaches', 'Heritage', 'Nature'];
  const filteredAttractions = guide.attractions.filter((attraction) => {
    const matchesSearch = `${attraction.name} ${attraction.summary}`.toLowerCase().includes(search.toLowerCase());
    const text = `${attraction.name} ${attraction.summary}`.toLowerCase();
    const matchesCategory = filter === 'All' || (filter === 'Beaches' ? /beach|coast|shore|island/i.test(text) : filter === 'Heritage' ? /fort|temple|church|palace|historic|heritage|basilica/i.test(text) : /waterfall|forest|valley|nature|wildlife|mountain/i.test(text));
    return matchesSearch && matchesCategory;
  });

  useEffect(() => {
    const controller = new AbortController();
    void getDestinationPhotos(destination.name, controller.signal).then(setPhotos, () => setPhotoError(true));
    void listDestinations(1).then((page) => setRelated(page.items.filter((item) => item.slug !== destination.slug).slice(0, 3))).catch(() => {});
    return () => controller.abort();
  }, [destination.name, destination.slug]);

  useEffect(() => {
    if (!weatherCity) return;
    const controller = new AbortController();
    setWeatherLoading(true);
    void fetchWeather(weatherCity.lat, weatherCity.lng, localZone(weatherCity.code), controller.signal)
      .then((report) => { if (!controller.signal.aborted) setWeather(report); })
      .catch(() => {})
      .finally(() => { if (!controller.signal.aborted) setWeatherLoading(false); });
    return () => controller.abort();
  }, [weatherCity]);

  return (
    <main className="destination-guide city-explore">
      <header className="city-topbar">
        <div className="city-topbar-inner">
          <Link href="/explore/" className="city-back"><ArrowLeft size={17} /><span>Explore</span></Link>
          <Link href="/" className="city-brand"><Compass size={20} /><span>tripverse</span></Link>
          <Link href={bookHref} className="city-plan"><CalendarDays size={15} /> Plan a trip</Link>
        </div>
      </header>

      <section className="city-photo-strip" aria-label={`${destination.name} photos`}>
        {photoItems.length ? photoItems.map((photo, index) => (
          <figure key={photo.source} className={index === 0 ? 'city-photo-main' : ''}>
            <img src={photo.source} alt={index === 0 ? `${destination.name} travel view` : photo.title.replace(/\.[^.]+$/, '').replaceAll('_', ' ')} loading={index < 2 ? 'eager' : 'lazy'} onError={(event) => { event.currentTarget.parentElement?.classList.add('photo-missing'); }} />
            {photo.artist && <figcaption>{photo.title} · {photo.artist} · {photo.license}</figcaption>}
          </figure>
        )) : <div className="city-photo-empty"><Compass size={26} /><span>{destination.name}</span></div>}
      </section>

      <div className="city-content">
        <section className="city-title-row">
          <div className="city-breadcrumb"><Link href="/explore/">Explore</Link><span>/</span><span>{destination.country || 'India'}</span><span>/</span><strong>{destination.name}</strong></div>
          <div className="city-title-main">
            <div><p className="city-kicker"><MapPin size={14} /> {[destination.city, destination.state, destination.country].filter(Boolean).join(' · ')}</p><h1>{destination.name}</h1><p className="city-subtitle">{destination.short_description}</p></div>
            <div className="city-title-actions"><span className="city-featured"><Sparkles size={14} /> {destination.is_featured ? 'Featured destination' : 'Destination guide'}</span><button className={`city-save ${saved ? 'is-saved' : ''}`} onClick={() => setSaved((value) => !value)} aria-pressed={saved}>{saved ? <Check size={15} /> : <span>♡</span>} {saved ? 'Saved' : 'Save place'}</button></div>
          </div>
          <nav className="city-tabs" aria-label="Destination sections">
            <a className="active" href="#city-overview">Overview</a><a href="#city-things">Things to do</a><a href="#city-culture">Food & culture</a><a href="#city-stays">Plan your trip</a><a href="#city-nearby">More places</a>
          </nav>
        </section>

        <div className="city-body-grid">
          <div className="city-primary-column">
            <section className="city-panel city-overview" id="city-overview">
              <div className="city-panel-heading"><div><span className="city-kicker">A feel for the place</span><h2>Get to know {destination.name}</h2></div><span className="city-icon"><Compass size={18} /></span></div>
              <p className="city-description">{destination.description?.split(/\n\s*TOP ATTRACTIONS/i)[0]?.trim() || destination.short_description}</p>
              {expanded && guide.travel && <p className="city-description city-extra-copy">{guide.travel}</p>}
              <button className="city-text-button" onClick={() => setExpanded((value) => !value)}>{expanded ? 'Show less' : 'Read more'} <ArrowRight size={14} /></button>
              <div className="city-best-time">
                <div className="city-panel-heading compact"><div><span className="city-kicker"><Sun size={14} /> Make the most of your visit</span><h3>Best time to visit</h3></div><span className="city-season-badge">{travelView === 'best' ? 'Travel guide' : 'Live conditions'}</span></div>
                <div className="city-weather-switch" role="tablist" aria-label="Travel timing information"><button role="tab" aria-selected={travelView === 'best'} className={travelView === 'best' ? 'selected' : ''} onClick={() => setTravelView('best')}>Recommended time</button><button role="tab" aria-selected={travelView === 'weather'} className={travelView === 'weather' ? 'selected' : ''} onClick={() => setTravelView('weather')}>Right now</button></div>
                <div className="city-season-content">{travelView === 'best' ? <><div><CalendarDays size={18} /><strong>{guide.visit || 'Check locally before you go'}</strong></div><p>Based on the destination guide. Conditions can vary by year and region.</p></> : weather ? <><div><Sun size={18} /><strong>{Math.round(weather.temperature)}°C · {weatherDescription(weather.code)}</strong></div><p>Current conditions · Updated {new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: localZone(weatherCity?.code || 'GOI') }).format(weather.observedAt)} local time · Open-Meteo</p></> : <div><Sun size={18} /><strong>{weatherLoading ? 'Checking current conditions…' : 'Current conditions unavailable'}</strong></div>}</div>
              </div>
            </section>

            <section className="city-section" id="city-things">
              <div className="city-section-head"><div><span className="city-kicker">Make it your own</span><h2>Discover sights & experiences</h2><p>Places and ideas from the destination guide.</p></div></div>
              {guide.attractions.length > 0 ? <>
                <div className="city-filters"><div className="city-filter-tabs" aria-label="Filter sights">{categories.map((category) => <button key={category} className={filter === category ? 'selected' : ''} onClick={() => setFilter(category)} aria-pressed={filter === category}>{category}</button>)}</div><label className="city-search"><Search size={15} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find a sight" aria-label="Search sights" /></label></div>
                <div className="city-sights-grid">{filteredAttractions.map((attraction, index) => {
                  const photo = photos[index % Math.max(photos.length, 1)];
                  return <article className="city-sight-card" key={attraction.name}><div className="city-sight-image">{photo ? <img src={photo.source} alt="" loading="lazy" /> : <div className="city-sight-placeholder"><MapPin size={22} /></div>}<span>{filter === 'All' ? 'Local highlight' : filter}</span>{photo?.artist && <small className="city-image-credit">Photo · {photo.artist}</small>}</div><div className="city-sight-copy"><h3>{attraction.name}</h3><p>{attraction.summary}</p></div></article>;
                })}{!filteredAttractions.length && <p className="city-no-results">No sights match that search.</p>}</div>
              </> : <p className="city-description">Explore local landmarks, landscapes and experiences around {destination.name}.</p>}
              {guide.experiences && <div className="city-experience-note"><Waves size={18} /><div><strong>Ideas for your trip</strong><p>{guide.experiences}</p></div></div>}
            </section>

            <section className="city-culture-card" id="city-culture"><span className="city-culture-icon"><Utensils size={20} /></span><div><span className="city-kicker">Local flavour</span><h2>Food & culture</h2><p>{guide.food || `${destination.name} is waiting to be explored through its local food and traditions.`}</p></div></section>
          </div>

          <aside className="city-side-column">
            <section className="city-trip-card" id="city-stays"><span className="city-kicker">Your next getaway</span><h2>Start planning {destination.name}</h2><p>Explore travel options and build your trip around the dates that work for you.</p><Link href={bookHref} className="city-primary-button">Plan your trip <ArrowUpRight size={16} /></Link><small>Availability and prices are shown in the booking flow.</small></section>
            <section className="city-side-facts"><span className="city-kicker">At a glance</span><div><MapPin size={16} /><p><small>Location</small><strong>{[destination.city, destination.state, destination.country].filter(Boolean).join(', ') || destination.name}</strong></p></div><div><Sun size={16} /><p><small>Best time to visit</small><strong>{guide.visit || 'See local conditions'}</strong></p></div><div><Sparkles size={16} /><p><small>Travel style</small><strong>{destination.is_featured ? 'Featured escape' : 'Local discovery'}</strong></p></div></section>
          </aside>
        </div>

        {!!related.length && <section className="city-related" id="city-nearby"><div className="city-section-head"><div><span className="city-kicker">Keep exploring</span><h2>More places to visit</h2><p>Discover more destinations from TripVerse.</p></div><Link href="/explore/">View all <ArrowUpRight size={15} /></Link></div><div className="city-related-grid">{related.map((item) => <Link key={item.slug} href={exploreHref(item.slug)} className="city-related-card">{item.cover_image_url ? <img src={item.cover_image_url} alt="" loading="lazy" /> : <span className="city-related-placeholder"><Compass size={22} /></span>}<span><strong>{item.name}</strong><small>{item.short_description}</small></span><ArrowUpRight size={16} /></Link>)}</div></section>}
        {photoError && <p className="city-photo-credit-note">Some destination photos are temporarily unavailable.</p>}
      </div>
      <footer className="city-footer"><Link href="/" className="city-brand"><Compass size={18} /> tripverse</Link><span>Destination details provided by local travel guides.</span></footer>
    </main>
  );
}
