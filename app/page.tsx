'use client';
import dynamic from 'next/dynamic';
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
  UserRound,
  X,
} from 'lucide-react';
import { BookingPanel, initialBooking } from './components/BookingPanel';
import SceneVideo from './components/SceneVideo';
import { HomeSections, type Detail } from './components/HomeSections';
import {
  airports,
  categories,
  cities,
  countries,
  media,
  scenes,
  services,
  type Booking,
  type Category,
  type SearchRequest,
  type Service,
} from '../lib/travel';

import { mockTravelSearch, type SearchResult } from '../lib/search';

const Earth = dynamic(() => import('./components/Earth'), { ssr: false });
const currencies = { INR: 1, USD: 0.012, EUR: 0.011, GBP: 0.0095 };
type Currency = keyof typeof currencies;
type Dialog =
  'cities' | 'preferences' | 'account' | 'trips' | 'results' | 'detail';
type Saved = { name: string; detail: string };
const getStored = <T,>(key: string, fallback: T): T => {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback;
  } catch {
    return fallback;
  }
};
export default function Home() {
  const [active, setActive] = useState<Category>('Home');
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
  const [query, setQuery] = useState('');
  const [detail, setDetail] = useState<Detail | null>(null);
  const [request, setRequest] = useState<SearchRequest | null>(null);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [error, setError] = useState('');
  const [scrolled, setScrolled] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [currency, setCurrency] = useState<Currency>('INR');
  const [language, setLanguage] = useState('EN');
  const [account, setAccount] = useState('');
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
  const background =
    active === 'Home'
      ? city.image
      : active === 'Hotels'
        ? hotelPoster
        : scenes[active].image;
  useEffect(() => {
    setSaved(getStored('tripverse-saved', []));
    setAccount(getStored('tripverse-account', ''));
    setCurrency(getStored('tripverse-currency', 'INR'));
    setLanguage(getStored('tripverse-language', 'EN'));
    const onScroll = () => setScrolled(window.scrollY > 44);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => {
    if (dialog && !modal.current?.open) modal.current?.showModal();
    if (!dialog && modal.current?.open) modal.current.close();
  }, [dialog]);
  useEffect(() => {
    if (background === mediaKey) return;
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
          next[s] = {
            ...old,
            from,
            to:
              from === old.to
                ? s === 'Flights'
                  ? airports[0]
                  : cities[0].name
                : old.to,
            destination: c.name,
          };
          return next;
        },
        { ...prev },
      ),
    );
  };
  const openDetail = (item: Detail) => {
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
    const nextRequest = { service, fields: { ...fields } };
    setResults(await mockTravelSearch.search(nextRequest));
    setRequest(nextRequest);
    setDialog('results');
  };
  const scene = active === 'Home' ? null : scenes[active];
  const caption =
    active === 'Hotels'
      ? forms.Hotels.destination === 'Mumbai'
        ? 'Featured resort scenery'
        : `Stays in ${forms.Hotels.destination || city.name}`
      : scene?.caption || city.landmark;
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
            {categories.map((category) => (
              <button
                key={category}
                type="button"
                aria-current={active === category ? 'page' : undefined}
                onClick={() => {
                  select(category);
                  window.scrollTo({ top: 0 });
                }}
              >
                {category}
              </button>
            ))}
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
            <button
              className="login"
              aria-label={account ? 'Account' : 'Log in'}
              onClick={() => setDialog('account')}
            >
              <UserRound size={16} />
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
          <div className="hero-media">
            {previousMedia && (
              <img className="old-photo" src={media(previousMedia)} alt="" />
            )}
            {mediaKey !== 'earth' && (
              <picture key={mediaKey}>
                {mediaKey === 'mumbai-waterfront' && (
                  <source
                    media="(max-width: 700px)"
                    srcSet="/trippers/media/mumbai-mobile.webp"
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
            {(active === 'Flights' ||
              active === 'Trains' ||
              (active === 'Hotels' &&
                ['Mumbai', 'Maldives'].includes(forms.Hotels.destination))) && (
              <SceneVideo
                key={active}
                source={`/trippers/media/${active.toLowerCase()}.mp4`}
                reverse={active === 'Flights'}
              />
            )}
            <div className="hero-shade" />
          </div>
          {active === 'Flights' && (
            <svg
              key={forms.Flights.from + forms.Flights.to}
              className="flight-route"
              aria-hidden="true"
              viewBox="0 0 680 220"
            >
              <path d="M24 180 Q330 -110 654 160" />
              <circle cx="24" cy="180" r="5" />
              <circle cx="654" cy="160" r="5" />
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
                  `From ${city.name} to anywhere in the world. Discover your next extraordinary journey.`}
              </p>
              <button
                className="city-button"
                onClick={() => {
                  setQuery('');
                  setDialog('cities');
                }}
              >
                <MapPin size={16} />
                Explore from {city.name}
                <ChevronDown size={14} />
              </button>
            </div>
            <div className="hero-location">
              <span>
                <MapPin size={16} />
              </span>
              <div>
                <strong>{caption}</strong>
                <small>
                  {scene
                    ? 'TRIPVERSE'
                    : `${city.name.toUpperCase()}, ${city.country.toUpperCase()}`}
                </small>
              </div>
            </div>
          </div>
        </section>
        <div className="wrap booking-wrap">
          <BookingPanel
            service={service}
            data={forms[service]}
            set={update}
            submit={submit}
            error={error}
          />
        </div>
        <HomeSections
          city={city}
          price={price}
          book={(s, fields) => select(s, fields, true)}
          open={openDetail}
          preferences={() => setDialog('preferences')}
        />
      </main>
      <dialog
        className="modal"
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
                      <button key={c.code} onClick={() => chooseCity(c)}>
                        <MapPin size={17} />
                        <span>
                          <strong>{c.name}</strong>
                          <small>{c.country}</small>
                        </span>
                        <b>{c.code}</b>
                      </button>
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
              <>
                <h2>
                  {account ? 'Your demo profile' : 'Welcome to TripVerse'}
                </h2>
                {account ? (
                  <>
                    <p>{account}</p>
                    <button
                      className="secondary"
                      onClick={() => {
                        setAccount('');
                        localStorage.removeItem('tripverse-account');
                      }}
                    >
                      Clear profile
                    </button>
                  </>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const email = String(
                        new FormData(e.currentTarget).get('email'),
                      );
                      setAccount(email);
                      localStorage.setItem(
                        'tripverse-account',
                        JSON.stringify(email),
                      );
                    }}
                  >
                    <p className="muted">
                      Create a local demo profile on this device.
                    </p>
                    <label className="dialog-field">
                      Email address
                      <input
                        required
                        type="email"
                        name="email"
                        placeholder="you@example.com"
                      />
                    </label>
                    <button className="primary">Save profile</button>
                  </form>
                )}
              </>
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
            {dialog === 'results' && request && (
              <>
                <p className="eyebrow">DEMONSTRATION RESULTS</p>
                <h2>{request.service} search</h2>
                <p className="muted">
                  <CalendarDays size={15} /> {request.fields.departure} ·{' '}
                  {request.service === 'Visa'
                    ? 'Planning checklist only'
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
      <a className="back-top" href="#" aria-label="Back to top">
        <ArrowDown size={18} />
      </a>
    </>
  );
}
