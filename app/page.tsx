'use client';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  CalendarDays,
  ChevronDown,
  Compass,
  Globe2,
  MapPin,
  Menu,
  Plane,
  Search,
  X,
} from 'lucide-react';
import { BookingPanel, initialBooking } from './components/BookingPanel';
import {
  DestinationIntelligence,
  useEnvironment,
} from './components/Environment';
import SceneVideo from './components/SceneVideo';
import { HomeSections, type Detail } from './components/HomeSections';
import {
  airports,
  cities,
  countries,
  destinations,
  destinationGuidePath,
  dateIn,
  localDate,
  media,
  mediaFile,
  scenes,
  services,
  type Booking,
  type Category,
  type SearchRequest,
  type Service,
} from '../lib/travel';

import { sampleRooms } from '../lib/stays';
import { searchTravel, type SearchResult } from '../lib/search';
import { api, formatPaise, formatTripTime, searchWaylineTrips, type Mode, type Session, type Trip, ApiError } from '../lib/wayline';
import { searchComparison, type ComparisonResult } from '../lib/providers/comparison';
import WaylineAccount from './components/WaylineAccount';

const Panorama = dynamic(() => import('./components/Panorama'), { ssr: false });
const Earth = dynamic(() => import('./components/Earth'), { ssr: false });
const currencies = { INR: 1, USD: 0.012, EUR: 0.011, GBP: 0.0095 };
type Currency = keyof typeof currencies;
type Dialog = 'cities' | 'preferences' | 'account' | 'trips' | 'results' | 'detail';
type Saved = { name: string; detail: string };
type LiveLeg = {
  origin: string;
  destination: string;
  date: string;
  trips: Trip[];
  tripsError?: string;
  flightOffers?: ComparisonResult;
  flightOffersError?: string;
  flightOffersStatus?: number;
};
const liveModes: Partial<Record<Service, Mode>> = { Flights: 'flight', Trains: 'train', Buses: 'bus' };
const inventoryCity = (value: string) => (findRouteCity(value)?.name ?? value.trim()).toLowerCase();
const airportCode = (value: string) => (findRouteCity(value)?.code ?? value.trim()).toUpperCase();
const getStored = <T,>(key: string, fallback: T): T => {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback;
  } catch {
    return fallback;
  }
};
function findRouteCity(value: string) {
  const name = value.trim().toLowerCase();
  return cities.find(
    (candidate) =>
      name === candidate.name.toLowerCase() ||
      name === candidate.code.toLowerCase() ||
      name === `${candidate.name} (${candidate.code})`.toLowerCase(),
  );
}

function routePhoto(city: (typeof cities)[number]) {
  if (city.code === 'BOM') return 'mumbai-night';
  return city.code === 'DEL' ? 'delhi-hero' : city.image;
}

function useLoadedRouteImage(
  requestedCity: ReturnType<typeof findRouteCity>,
  initialCity: (typeof cities)[number],
) {
  const [loaded, setLoaded] = useState({
    city: initialCity,
    image: routePhoto(initialCity),
  });
  const image = requestedCity && routePhoto(requestedCity);

  useEffect(() => {
    if (!requestedCity || !image || image === loaded.image) return;

    const next = new Image();
    let current = true;
    next.src = media(image);
    void next.decode().then(
      () => {
        if (current) setLoaded({ city: requestedCity, image });
      },
      () => {
        // Keep the current image if the replacement can't be loaded.
      },
    );
    return () => {
      current = false;
    };
  }, [requestedCity, image, loaded.image]);

  return loaded;
}

export default function Home() {
  const router = useRouter();
  const [active, setActive] = useState<Category>('Home');
  const [today, setToday] = useState('');
  const [service, setService] = useState<Service>('Flights');
  const [city, setCity] = useState(cities[0]);
  const [forms, setForms] = useState(
    () =>
      Object.fromEntries(services.map((s) => [s, initialBooking(s)])) as Record<
        Service,
        Booking
      >,
  );
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [tourOpen, setTourOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [detail, setDetail] = useState<Detail | null>(null);
  const [request, setRequest] = useState<SearchRequest | null>(null);
  const [resultSource, setResultSource] = useState<
    'demo' | 'provider' | 'fallback'
  >('demo');
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [liveResults, setLiveResults] = useState<{ legs: LiveLeg[]; seats: number } | null>(null);
  const [account, setAccount] = useState<Session | null>(null);
  const [error, setError] = useState('');
  const [scrolled, setScrolled] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [currency, setCurrency] = useState<Currency>('INR');
  const [theme, setTheme] = useState('system');
  const [language, setLanguage] = useState('EN');
  const [saved, setSaved] = useState<Saved[]>([]);
  const [mediaKey, setMediaKey] = useState('mumbai-waterfront');
  const [previousMedia, setPreviousMedia] = useState<string | null>(null);
  const modal = useRef<HTMLDialogElement>(null);
  const hotelPosters: Record<string, string> = {
    Mumbai: 'resort',
    Goa: 'hotels',
    Maldives: 'maldives',
    Bali: 'resort',
    Dubai: 'dubai',
    Switzerland: 'switzerland',
  };
  const hotelPoster = hotelPosters[forms.Hotels.destination] || 'resort';
  const environment = useEnvironment(city);
  const fromCity = findRouteCity(forms.Flights.from);
  const toCity = findRouteCity(forms.Flights.to);
  const guideCity = toCity?.name || forms.Flights.to.trim() || city.name;
  const fromSkyline = useLoadedRouteImage(
    fromCity,
    cities[0],
  );
  const toSkyline = useLoadedRouteImage(
    toCity,
    cities[1],
  );
  const weatherCode = environment.weather?.code;
  const weatherShade =
    weatherCode !== undefined && weatherCode >= 3
      ? 'weather-muted'
      : '';
  const background =
    active === 'Home'
      ? null
      : active === 'Hotels'
        ? hotelPoster
        : scenes[active].image;
  useEffect(() => {
    setToday(localDate());
    const stay = new URLSearchParams(window.location.search).get('stay')?.trim().slice(0, 100);
    if (stay) {
      setActive('Hotels');
      setService('Hotels');
    }
    setForms((previous) => {
      const departure = dateIn(7);
      const end = dateIn(10);
      const next = { ...previous };
      for (const category of services) {
        const booking = previous[category];
        next[category] = {
          ...booking,
          departure: booking.departure || departure,
          return: booking.return || end,
          departure2: booking.departure2 || end,
          ...(category === 'Hotels' && stay ? { destination: stay } : {}),
        };
      }
      return next;
    });
    setSaved(getStored('tripverse-saved', []));
    setCurrency(getStored('tripverse-currency', 'INR'));
    setLanguage(getStored('tripverse-language', 'EN'));
    setTheme(getStored('tripverse-theme', 'system'));
    const onScroll = () => setScrolled(window.scrollY > 44);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  useEffect(() => {
    if (dialog && !modal.current?.open) modal.current?.showModal();
    if (!dialog && modal.current?.open) modal.current.close();
  }, [dialog]);
  useEffect(() => {
    if (!background || background === mediaKey) return;
    const next = new Image();
    let current = true;
    next.onload = () => {
      if (!current) return;
      setPreviousMedia(mediaKey);
      setMediaKey(background);
    };
    next.src = media(background);
    return () => {
      current = false;
    };
  }, [background, mediaKey]);
  const price = (amount: number) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(amount * currencies[currency]);
  const update = (fields: Booking) => {
    setForms((prev) => ({
      ...prev,
      [service]: { ...prev[service], ...fields },
    }));
    setError('');
  };
  const select = (category: Category, fields?: Booking, scroll = false) => {
    setActive(category);
    setError('');
    setMobile(false);
    if (category !== 'Home') {
      setService(category);
      if (fields)
        setForms((prev) => ({
          ...prev,
          [category]: { ...prev[category], ...fields },
        }));
    } else setService('Flights');
    if (scroll)
      document
        .getElementById('booking')
        ?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  };
  const chooseCity = (c: typeof city) => {
    setCity(c);
    setActive('Home');
    setService('Flights');
    setDialog(null);
    setForms((prev) =>
      services.reduce(
        (next, s) => {
          const from = s === 'Flights' ? `${c.name} (${c.code})` : c.name;
          const old = prev[s];
          const changeOrigin = s === 'Flights' || old.from === city.name;
          const sameDestination =
            s === 'Flights' ? findRouteCity(old.to) === c : from === old.to;
          next[s] = {
            ...old,
            from: changeOrigin ? from : old.from,
            to:
              changeOrigin && sameDestination
                ? s === 'Flights'
                  ? airports.find((airport) => airport !== from)!
                  : cities.find((candidate) => candidate.name !== from)!.name
                : old.to,
            destination:
              old.destination === city.name ? c.name : old.destination,
          };
          return next;
        },
        { ...prev },
      ),
    );
  };
  const openDetail = (item: Detail) => {
    setTourOpen(false);
    setDetail(item);
    setDialog('detail');
  };
  const save = (item: Saved) => {
    if (saved.some((s) => s.name === item.name && s.detail === item.detail))
      return;
    const next = [...saved, item];
    setSaved(next);
    localStorage.setItem('tripverse-saved', JSON.stringify(next));
  };
  const submit = async () => {
    if (searching) return;
    const fields = forms[service];
    if (
      ['Flights', 'Trains', 'Buses', 'Cabs'].includes(service) &&
      fields.from.trim().toLowerCase() === fields.to.trim().toLowerCase()
    ) {
      setError('Choose different departure and arrival locations.');
      return;
    }
    if (
      service === 'Flights' &&
      (!airports.includes(fields.from) ||
        !airports.includes(fields.to) ||
        (fields.type === 'Multi-city' &&
          (!airports.includes(fields.from2) ||
            !airports.includes(fields.to2) ||
            fields.from2 === fields.to2)))
    ) {
      setError('Choose two different airports from the list for each flight.');
      return;
    }
    if (
      (['Visa', 'Hotels', 'Holidays'].includes(service) ||
        (service === 'Flights' && fields.type === 'Round trip')) &&
      fields.return <= fields.departure
    ) {
      setError('Choose an end date after the start date.');
      return;
    }
    if (
      (service === 'Holidays' || service === 'Visa') &&
      !countries.includes(fields.country) &&
      fields.globeCountry !== fields.country
    ) {
      setError('Choose a destination country from the list or globe.');
      return;
    }
    if (['Flights'].includes(service)) {
      const count = Number(fields.travellers || 1);
      if (!Number.isInteger(count) || count < 1 || count > 6) { setError('Choose between 1 and 6 travellers.'); return; }
      const query = new URLSearchParams({ origin: airportCode(fields.from), destination: airportCode(fields.to), from: inventoryCity(fields.from), to: inventoryCity(fields.to), date: fields.departure, adults: String(count), cabin: fields.cabin || 'Economy', type: fields.type || 'One way', returnDate: fields.return || '', origin2: airportCode(fields.from2 || ''), destination2: airportCode(fields.to2 || ''), date2: fields.departure2 || '' });
      router.push(`/flights/?${query}`);
      return;
    }
    if (service === "Trains") { router.push(`/trains/?${new URLSearchParams({from: fields.from, to: fields.to, date: fields.departure})}`); return; }
    if (["Hotels","Holidays","Buses","Cabs","Visa"].includes(service)) { router.push(`/${service.toLowerCase()}/?${new URLSearchParams(fields)}`); return; }
    const nextRequest = { service, fields: { ...fields } };
    setSearching(true);
    try {
      const mode = liveModes[service];
      if (mode) {
        const seats = Number(fields.travellers || 1);
        if (!Number.isInteger(seats) || seats < 1 || seats > 6) {
          setError('Choose between 1 and 6 travellers.');
          return;
        }
        const legs = [{
          origin: inventoryCity(fields.from),
          destination: inventoryCity(fields.to),
          originCode: airportCode(fields.from),
          destinationCode: airportCode(fields.to),
          date: fields.departure,
        }];
        if (service === 'Flights' && fields.type === 'Round trip') {
          legs.push({
            origin: legs[0].destination,
            destination: legs[0].origin,
            originCode: legs[0].destinationCode,
            destinationCode: legs[0].originCode,
            date: fields.return,
          });
        } else if (service === 'Flights' && fields.type === 'Multi-city') {
          legs.push({
            origin: inventoryCity(fields.from2),
            destination: inventoryCity(fields.to2),
            originCode: airportCode(fields.from2),
            destinationCode: airportCode(fields.to2),
            date: fields.departure2,
          });
        }
        const results = await Promise.all(legs.map(async (leg) => {
          const tripSearch = searchWaylineTrips({ mode, origin: leg.origin, destination: leg.destination }, leg.date, seats);
          if (service !== 'Flights') {
            const tripResult = await Promise.allSettled([tripSearch]);
            return tripResult[0].status === 'fulfilled'
              ? { ...leg, trips: tripResult[0].value.trips }
              : { ...leg, trips: [], tripsError: tripResult[0].reason instanceof Error ? tripResult[0].reason.message : 'Demo inventory is unavailable.' };
          }
          const offersSearch = searchComparison('flight', {
            origin: leg.originCode,
            destination: leg.destinationCode,
            adults: String(seats),
            departure_date: leg.date,
          });
          const [tripResult, offersResult] = await Promise.allSettled([tripSearch, offersSearch]);
          return {
            ...leg,
            trips: tripResult.status === 'fulfilled' ? tripResult.value.trips : [],
            ...(tripResult.status === 'rejected' ? { tripsError: tripResult.reason instanceof Error ? tripResult.reason.message : 'Demo inventory is unavailable.' } : {}),
            ...(offersResult.status === 'fulfilled' ? { flightOffers: offersResult.value } : {
              flightOffersError: offersResult.reason instanceof Error ? offersResult.reason.message : 'FlightAPI search is unavailable.',
              flightOffersStatus: offersResult.reason instanceof ApiError ? offersResult.reason.status : undefined,
            }),
          };
        }));
        setLiveResults({ legs: results, seats });
      } else {
        const response = await searchTravel(nextRequest);
        setLiveResults(null);
        setResults(response.results);
        setResultSource(response.source);
      }
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'The search could not be completed.');
      return;
    } finally {
      setSearching(false);
    }
    setRequest(nextRequest);
    setDialog('results');
  };
  const scene = active === 'Home' ? null : scenes[active];
  const holidayCountry = forms.Holidays.country;
  const holidaySpotlight = destinations.find(
    (destination) =>
      destination.name === holidayCountry ||
      destination.country === holidayCountry ||
      (destination.name === 'Tokyo' && holidayCountry === 'Japan'),
  );
  const holidayMonth = Number(forms.Holidays.departure.split('-')[1]);
  const holidayWinter =
    holidayCountry === 'Switzerland' && [12, 1, 2, 3].includes(holidayMonth);

  const caption =
    active === 'Hotels'
      ? forms.Hotels.destination === 'Mumbai'
        ? 'Featured resort scenery'
        : `Stays in ${forms.Hotels.destination || city.name}`
      : scene?.caption;
  return (
    <>
      <a className="skip" href="#booking">
        Skip to booking
      </a>
      <header className={`header ${scrolled ? 'solid' : ''}`}>
        <div className="header-inner">
          <a className="brand" href="#" onClick={() => select('Home')}>
            <span className="brand-icon">
              <Compass size={23} />
            </span>
            Trip<span>Verse</span>
            <b>.</b>
          </a>
          <nav
            aria-label="Main navigation"
            className={`top-nav ${mobile ? 'is-open' : ''}`}
          >
            {services.map((category) => (
              <button
                key={category}
                type="button"
                aria-current={(active === 'Home' ? 'Flights' : active) === category ? 'page' : undefined}
                onClick={() => {
                  select(category);
                  window.scrollTo({ top: 0 });
                }}
              >
                {category}
              </button>
            ))}
            <a href="#planner" onClick={() => setMobile(false)}>
              Concierge
            </a>
            <a href="#offers" onClick={() => setMobile(false)}>
              Offers
            </a>
          </nav>
          <div className="header-actions">
            <button
              className="prefs"
              onClick={() => setDialog('preferences')}
              aria-label="Currency and language"
            >
              <Globe2 size={16} />
              <span>
                {currency} · {language}
              </span>
              <ChevronDown size={12} />
            </button>
            <button
              className="trips"
              aria-label="My Trips"
              onClick={() => setDialog('trips')}
            >
              <Bookmark size={16} />
              <span>My Trips</span>
            </button>
            <button className="login" aria-label={account ? 'Account' : 'Log in'} onClick={() => {
              if (account) {
                setDialog('account');
                return;
              }
              api<{ id: number; name: string; email: string }>('/me').then((user) => {
                setAccount({ user, expires_at: '' });
                setDialog('account');
              }).catch(() => setDialog('account'));
            }}>
              <span>{account ? 'Account' : 'Log in'}</span>
            </button>
            <button
              className="menu"
              aria-label="Toggle navigation"
              aria-expanded={mobile}
              onClick={() => setMobile(!mobile)}
            >
              {mobile ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>
      </header>
      <main>
        <section
          className={`hero scene-${active.toLowerCase()}`}
          aria-label={
            active === 'Home' ? `${city.name} travel` : `${active} travel`
          }
        >
          <div
            className={
              active === 'Home'
                ? `hero-media light-${environment.lighting} ${weatherShade}`
                : 'hero-media'
            }
          >
            {(active === 'Home' || active === 'Flights') ? (
              <div className="route-skyline">
                <div className="route-skyline-panel">
                  <img
                    className="hero-photo"
                    src={media(fromSkyline.image)}
                    alt={fromSkyline.image === 'mumbai-night' ? 'Marine Drive' : fromSkyline.city.landmark}
                    fetchPriority="high"
                  />
                </div>
                <div className="route-skyline-panel route-skyline-arrival">
                  <img
                    className="hero-photo"
                    src={media(toSkyline.image)}
                    alt={toSkyline.image === 'mumbai-night' ? 'Marine Drive' : toSkyline.city.landmark}
                  />
                </div>
              </div>
            ) : (
              <>
                {previousMedia && (
                  <img className="old-photo" src={media(previousMedia)} alt="" />
                )}
                {mediaKey !== 'earth' && (
                  <picture key={mediaKey}>
                    {mediaKey === 'mumbai-waterfront' && (
                      <source
                        media="(max-width: 700px)"
                        srcSet={media('mumbai-mobile')}
                      />
                    )}
                    <img
                      className="hero-photo"
                      src={media(mediaKey)}
                      alt=""
                      fetchPriority="high"
                    />
                  </picture>
                )}
                {(active === 'Trains' ||
                  (active === 'Hotels' &&
                    forms.Hotels.destination === 'Maldives')) && (
                  <SceneVideo
                    key={active}
                    source={mediaFile(`${active.toLowerCase()}.mp4`)}
                  />
                )}
              </>
            )}
            <div className="hero-shade" />
          </div>
          {(active === 'Flights' || active === 'Home') && (
            <svg
              key={forms.Flights.from + forms.Flights.to}
              className="flight-route"
              aria-hidden="true"
              viewBox="0 0 680 220"
            >
              <path d="M24 180 Q330 -110 654 160" />
              <circle cx="24" cy="180" r="5" />
              <circle cx="654" cy="160" r="5" />
              <text className="flight-route-aircraft" x="24" y="180" textAnchor="middle" aria-hidden="true">✈<animateMotion dur="7s" repeatCount="indefinite" path="M0 0 Q306 -290 630 -20" /></text>
              <text x="24" y="206" textAnchor="middle">
                {forms.Flights.from.match(/\(([A-Z]{3})\)/)?.[1]}
              </text>
              <text x="654" y="186" textAnchor="middle">
                {forms.Flights.to.match(/\(([A-Z]{3})\)/)?.[1]}
              </text>
            </svg>
          )}
          {active === 'Holidays' && (
            <Earth
              country={forms.Holidays.country}
              onPick={(country) =>
                setForms((prev) => ({
                  ...prev,
                  Holidays: {
                    ...prev.Holidays,
                    country,
                    globeCountry: country,
                  },
                }))
              }
            />
          )}
          <div className="wrap hero-inner">
            <div className="hero-copy" key={active + city.name}>
              <div className="hero-eyebrow">
                <span />
                {active === 'Home'
                  ? 'THE WORLD IS CLOSER THAN YOU THINK'
                  : active.toUpperCase()}
              </div>
              <h1>
                {scene?.headline ||
                  (city.code === 'BOM' ? 'Every journey' : 'A new journey')}
                <br />
                <em>
                  {scene?.accent ||
                    (city.code === 'BOM'
                      ? 'begins somewhere.'
                      : `starts in ${city.name}.`)}
                </em>
              </h1>
              <p>
                {scene?.description ||
                  `From ${fromCity?.name ?? city.name} to anywhere in the world. Discover your next extraordinary journey.`}
              </p>
              <div className="hero-city-actions">
                {(active === 'Home' || active === 'Flights') && (
                  <Link className="city-button explore-city-button" href={destinationGuidePath(guideCity)}>
                    Explore {guideCity}
                    <ArrowUpRight size={16} />
                  </Link>
                )}
                <button
                  className="city-button"
                  onClick={() => {
                    setQuery('');
                    setDialog('cities');
                  }}
                >
                  <MapPin size={16} />
                  From {city.name}
                  <ChevronDown size={14} />
                </button>
              </div>
            </div>
            {active === 'Holidays' && holidaySpotlight && (
              <Link
                className="holiday-spotlight"
                href={destinationGuidePath(holidaySpotlight.name)}
              >
                <img
                  src={media(
                    holidayWinter
                      ? 'switzerland-winter'
                      : holidaySpotlight.image,
                  )}
                  alt=""
                />
                <span>
                  {holidaySpotlight.name}
                  {holidayWinter ? ' · Winter preview' : ''}
                </span>
                <ArrowUpRight size={16} />
              </Link>
            )}
            {active === 'Home' ? (
              <div className="route-skyline-labels">
                <span>
                  From <Link className="skyline-guide-link" href={destinationGuidePath(fromSkyline.city.name)}>{fromSkyline.city.name} <ArrowUpRight size={14} /></Link>
                  {fromSkyline.city === city && environment.time && (
                    <small>{environment.time} local · Illustrative scene</small>
                  )}
                </span>
                <span>To <Link className="skyline-guide-link" href={destinationGuidePath(toSkyline.city.name)}>{toSkyline.city.name} <ArrowUpRight size={14} /></Link></span>
              </div>
            ) : (
              <div className="hero-location">
                <span>
                  <MapPin size={16} />
                </span>
                <div>
                  <strong>{caption}</strong>
                  <small>TRIPVERSE</small>
                </div>
              </div>
            )}
          </div>
        </section>
        <div className="wrap booking-wrap">
          <BookingPanel
            service={service}
            data={forms[service]}
            set={update}
            submit={submit}
            error={error}
            searching={searching}
            today={today}
          />
        </div>
        <HomeSections
          city={city}
          price={price}
          book={(s, fields) => select(s, fields, true)}
          open={openDetail}
          preferences={() => setDialog('preferences')}
          intelligence={
            <DestinationIntelligence city={city} environment={environment} />
          }
          save={save}
          saved={saved}
        />
      </main>
      <dialog
        className="modal"
        aria-label={
          dialog === 'results'
            ? 'Search results'
            : dialog === 'trips'
              ? 'My Trips'
              : dialog === 'account'
                ? 'Sign in to TripVerse'
              : dialog === 'detail'
                ? detail?.title
                : 'TripVerse settings and discovery'
        }
        ref={modal}
        onCancel={() => setDialog(null)}
        onClick={(e) => {
          if (e.target === e.currentTarget) setDialog(null);
        }}
      >
        {dialog && (
          <div className="dialog-content">
            <button
              className="close"
              onClick={() => setDialog(null)}
              aria-label="Close"
            >
              <X size={22} />
            </button>
            {dialog === 'cities' && (
              <>
                <p className="eyebrow">YOUR STARTING POINT</p>
                <h2>Explore from a city</h2>
                <label className="dialog-search">
                  <Search size={18} />
                  <input
                    autoFocus
                    placeholder="Search cities or airport codes"
                    aria-label="Search cities"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </label>
                <div className="city-results">
                  {cities
                    .filter((c) =>
                      `${c.name} ${c.country} ${c.code}`
                        .toLowerCase()
                        .includes(query.trim().toLowerCase()),
                    )
                    .map((c) => (
                      <div className="city-choice-row" key={c.code}>
                        <button onClick={() => chooseCity(c)}>
                          <MapPin size={17} />
                          <span><strong>{c.name}</strong><small>{c.country}</small></span>
                          <b>{c.code}</b>
                        </button>
                        <Link href={destinationGuidePath(c.name)} className="city-choice-explore" onClick={() => setDialog(null)} aria-label={`Explore ${c.name}`}>Explore <ArrowUpRight size={14} /></Link>
                      </div>
                    ))}
                  {!cities.some((c) =>
                    `${c.name} ${c.country} ${c.code}`
                      .toLowerCase()
                      .includes(query.trim().toLowerCase()),
                  ) && <p>No matching cities.</p>}
                </div>
              </>
            )}
            {dialog === 'preferences' && (
              <>
                <h2>Travel preferences</h2>
                <label className="dialog-field">
                  Currency
                  <select
                    value={currency}
                    onChange={(e) => {
                      const value = e.target.value as Currency;
                      setCurrency(value);
                      localStorage.setItem(
                        'tripverse-currency',
                        JSON.stringify(value),
                      );
                    }}
                  >
                    {Object.keys(currencies).map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <label className="dialog-field">
                  Preferred language
                  <select
                    value={language}
                    onChange={(e) => {
                      setLanguage(e.target.value);
                      localStorage.setItem(
                        'tripverse-language',
                        JSON.stringify(e.target.value),
                      );
                    }}
                  >
                    <option value="EN">English</option>
                    <option value="HI">Hindi</option>
                    <option value="FR">French</option>
                  </select>
                </label>
                <label className="dialog-field">
                  Appearance
                  <select
                    value={theme}
                    onChange={(event) => {
                      setTheme(event.target.value);
                      localStorage.setItem(
                        'tripverse-theme',
                        JSON.stringify(event.target.value),
                      );
                    }}
                  >
                    <option value="system">System</option>
                    <option value="light">Light</option>
                    <option value="dark">Dark</option>
                  </select>
                </label>
                <p className="muted">
                  The prototype interface is available in English. Currency
                  conversions are illustrative.
                </p>
                <button className="primary" onClick={() => setDialog(null)}>
                  Done
                </button>
              </>
            )}
            {dialog === 'account' && (
              <WaylineAccount session={account} onSessionChange={(next) => {
                setAccount(next);
                setDialog(next ? 'account' : null);
              }} />
            )}
            {dialog === 'trips' && (
              <>
                <h2>My Trips</h2>
                <p className="muted">Ideas saved on this device.</p>
                {saved.length ? (
                  saved.map((item, i) => (
                    <div className="result-row" key={i}>
                      <div>
                        <strong>{item.name}</strong>
                        <p>{item.detail}</p>
                      </div>
                      <button
                        aria-label={`Remove ${item.name}`}
                        className="secondary"
                        onClick={() => {
                          const next = saved.filter((_, index) => i !== index);
                          setSaved(next);
                          localStorage.setItem(
                            'tripverse-saved',
                            JSON.stringify(next),
                          );
                        }}
                      >
                        <X size={16} />
                      </button>
                    </div>
                  ))
                ) : (
                  <p>
                    Save a destination or sample search result to start a trip
                    list.
                  </p>
                )}
              </>
            )}
            {dialog === 'results' && request && liveResults && (
              <>
                <p className="eyebrow">WAYLINE DEMO INVENTORY</p>
                <h2>{request.service} search</h2>
                {liveResults.legs.map((leg, index) => (
                  <section key={index}>
                    <h3 className="live-trip-route">{leg.origin} → {leg.destination}</h3>
                    <p className="muted">{leg.date} · {liveResults.seats} {liveResults.seats === 1 ? 'traveller' : 'travellers'}</p>
                    {request.service === 'Flights' && <div className="flightapi-results">
                      <h4>FlightAPI price comparison</h4>
                      <p className="muted">Search-only prices. These offers cannot be booked as demo trips.</p>
                      {leg.flightOffersError && <div role="status">
                        <p>FlightAPI search unavailable. {leg.flightOffersError}</p>
                        {leg.flightOffersStatus === 401 && <button className="text-link" onClick={() => setDialog('account')}>Sign in to search FlightAPI</button>}
                      </div>}
                      {leg.flightOffers && <>
                        <p className="muted">Prices checked {leg.flightOffers.searchedAt ? new Date(leg.flightOffers.searchedAt).toLocaleString() : 'just now'}. Price is for this search.</p>
                        {leg.flightOffers.items.length === 0 && <p>No FlightAPI offers were returned.</p>}
                        {leg.flightOffers.items.map((offer, offerIndex) => <article className="result-row" key={offerIndex}>
                          <div><strong>{offer.title}</strong>
                            {offer.details.map((detail, detailIndex) => <p key={detailIndex}>{detail}</p>)}</div>
                          {offer.price && <strong>{new Intl.NumberFormat('en-IN', { style: 'currency', currency: offer.price.currency, maximumFractionDigits: 2 }).format(offer.price.amount)}</strong>}
                        </article>)}
                      </>}
                    </div>}
                    <h4>{request.service === 'Flights' ? 'Wayline demo flights' : 'Wayline demo inventory'}</h4>
                    {leg.tripsError && <p role="status">Demo inventory unavailable. {leg.tripsError}</p>}
                    {!leg.tripsError && leg.trips.length === 0 && <p>No trips with enough seats for this route and date.</p>}
                    {leg.trips.map((trip) => (
                      <div className="result-row" key={trip.id}>
                        <div>
                          <strong>{formatTripTime(trip.departure_utc, trip.origin)} → {formatTripTime(trip.arrival_utc, trip.destination)}</strong>
                          <p>{formatPaise(trip.fare_paise)} per traveller · {trip.available} seats available</p>
                        </div>
                        <Link className="button button-small" href={`/bookings/?trip=${trip.id}&seats=${liveResults.seats}`}>
                          Select trip
                        </Link>
                      </div>
                    ))}
                  </section>
                ))}
                <button className="text-link" onClick={() => setDialog(null)}>
                  <ArrowLeft size={16} /> Edit search
                </button>
              </>
            )}
            {dialog === 'results' && request && !liveResults && (
              <>
                <p className="eyebrow">
                  {resultSource === 'provider'
                    ? 'SUPPLIER RESULTS'
                    : 'DEMONSTRATION RESULTS'}
                </p>
                {resultSource === 'fallback' && (
                  <p role="status">
                    The supplier is unavailable. Showing sample results.
                  </p>
                )}
                {resultSource === 'provider' && results.length === 0 && (
                  <p>No matching offers were returned.</p>
                )}
                <h2>{request.service} search</h2>
                <p className="muted">
                  <CalendarDays size={15} /> {request.fields.departure} ·{' '}
                  {request.service === 'Visa'
                    ? 'Planning checklist only'
                    : resultSource === 'provider'
                      ? 'Supplier quotes · subject to availability'
                      : 'Sample pricing and availability'}
                </p>
                {results.map((result) => (
                  <div className="result-row" key={result.name}>
                    <div>
                      <strong>{result.name}</strong>
                      <p>{result.detail}</p>
                    </div>
                    {result.price > 0 && (
                      <div className="result-price">
                        <strong>{price(result.price)}</strong>
                        <button
                          className="secondary"
                          onClick={() => save(result)}
                        >
                          {saved.some(
                            (s) =>
                              s.name === result.name &&
                              s.detail === result.detail,
                          )
                            ? 'Saved'
                            : 'Save'}
                        </button>
                      </div>
                    )}
                  </div>
                ))}
                <button className="text-link" onClick={() => setDialog(null)}>
                  <ArrowLeft size={16} /> Edit search
                </button>
              </>
            )}
            {dialog === 'detail' && detail && (
              <>
                {detail.image && (
                  <img
                    className="detail-photo"
                    src={media(detail.image)}
                    alt=""
                  />
                )}
                <p className="eyebrow">{detail.tag}</p>
                <h2>{detail.title}</h2>
                <p>{detail.copy}</p>
                {detail.items && (
                  <ul>
                    {detail.items.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                )}
                {detail.service === 'Hotels' && (
                  <>
                    <button
                      className="secondary"
                      aria-expanded={tourOpen}
                      onClick={() => setTourOpen(!tourOpen)}
                    >
                      {tourOpen ? 'Close 360° demo' : 'Try the 360° tour demo'}
                    </button>
                    {tourOpen && <Panorama />}
                    {detail.price && (
                      <details className="sample-rooms">
                        <summary>Compare sample room types</summary>
                        {sampleRooms.map((room) => (
                          <div className="result-row" key={room.name}>
                            <div>
                              <strong>{room.name}</strong>
                              <p>
                                {room.size} m² · {room.bed} · {room.view} view ·
                                Up to {room.guests} guests
                              </p>
                              <p>
                                Sample {price(detail.price! * room.multiplier)}{' '}
                                per night. Confirm cancellation terms with the
                                supplier.
                              </p>
                            </div>
                            <button
                              className="secondary"
                              onClick={() => {
                                select(
                                  'Hotels',
                                  { ...detail.fields, roomType: room.name },
                                  true,
                                );
                                setDialog(null);
                              }}
                            >
                              Select {room.name}
                            </button>
                          </div>
                        ))}
                      </details>
                    )}
                  </>
                )}
                {detail.price && (
                  <p className="price">
                    Sample price from {price(detail.price)}
                  </p>
                )}
                <div className="dialog-actions">
                  {detail.service && (
                    <button
                      className="primary"
                      onClick={() => {
                        select(detail.service!, detail.fields, true);
                        setDialog(null);
                      }}
                    >
                      Plan this trip <ArrowRight size={17} />
                    </button>
                  )}
                  <button
                    className="secondary"
                    onClick={() =>
                      save({ name: detail.title, detail: detail.tag })
                    }
                  >
                    <Bookmark size={15} />
                    {saved.some(
                      (s) => s.name === detail.title && s.detail === detail.tag,
                    )
                      ? 'Saved'
                      : 'Save idea'}
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </dialog>
      <Link href="/travel-tools/" className="tv-tools-entry">Travel marketplace &amp; group planner</Link>
      <a className="back-top" href="#" aria-label="Back to top">
        <ArrowDown size={18} />
      </a>
    </>
  );
}
