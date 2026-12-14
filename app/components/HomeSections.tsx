'use client';
import dynamic from 'next/dynamic';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Compass,
  Globe2,
  Headphones,
  Mail,
  MapPin,
  Plane,
  ShieldCheck,
  Sparkles,
  Wallet,
} from 'lucide-react';
import {
  airports,
  cities,
  destinations,
  media,
  moods,
  offers,
  type Booking,
  type Service,
} from '../../lib/travel';

const DiscoveryMap = dynamic(
  () => import('./DiscoveryMap').then((m) => m.DiscoveryMap),
  {
    ssr: false,
    loading: () => <div className="map-placeholder">Loading map…</div>,
  },
);
export type Detail = {
  title: string;
  tag: string;
  copy: string;
  image?: string;
  price?: number;
  items?: string[];
  service?: Service;
  fields?: Booking;
};
type Props = {
  city: (typeof cities)[number];
  price: (amount: number) => string;
  book: (service: Service, fields?: Booking) => void;
  open: (detail: Detail) => void;
  preferences: () => void;
};
const tripCountry: Record<string, string> = {
  Bali: 'Indonesia',
  Paris: 'France',
  Dubai: 'United Arab Emirates',
  Tokyo: 'Japan',
  Sydney: 'Australia',
};
const prompts = [
  '5 days in Bali under ₹80,000',
  'A romantic weekend in Paris',
  'A family holiday in Switzerland',
];
const stays = [
  {
    title: 'An overwater villa',
    tag: 'MALDIVES',
    copy: 'Lagoon access, private deck and breakfast.',
    image: 'maldives',
    price: 26800,
    destination: 'Maldives',
  },
  {
    title: 'A private pool retreat',
    tag: 'BALI, INDONESIA',
    copy: 'Open-air terrace, pool and a garden setting.',
    image: 'resort',
    price: 12800,
    destination: 'Bali',
  },
  {
    title: 'A heritage city stay',
    tag: 'MUMBAI, INDIA',
    copy: 'Waterfront walks, restaurant and city views.',
    image: 'mumbai-waterfront',
    price: 16400,
    destination: 'Mumbai',
  },
];
const guides = [
  {
    title: 'Bali beyond the beaches',
    tag: 'CULTURE',
    copy: 'Start with the temples of central Bali, then leave a morning for the rice terraces around Ubud.',
    image: 'bali',
  },
  {
    title: 'A slower way through Switzerland',
    tag: 'BY RAIL',
    copy: 'Link lakeside towns and Alpine villages by train. Give yourself time to get off and walk between connections.',
    image: 'switzerland',
  },
  {
    title: 'A first weekend in Paris',
    tag: 'CITY GUIDE',
    copy: 'Plan one neighborhood at a time, with long stops for cafés, markets and walks along the Seine.',
    image: 'paris',
  },
];
function SectionHeading({
  label,
  title,
  copy,
  action,
}: {
  label: string;
  title: string;
  copy?: string;
  action?: ReactNode;
}) {
  return (
    <div className="section-heading">
      <div>
        <p className="eyebrow">{label}</p>
        <h2>{title}</h2>
        {copy && <p className="section-copy">{copy}</p>}
      </div>
      {action}
    </div>
  );
}
function PhotoCard({
  image,
  title,
  tag,
  sub,
  description,
  onClick,
}: {
  image: string;
  title: string;
  tag: string;
  sub?: string;
  description?: string;
  onClick: () => void;
}) {
  return (
    <button className="photo-card" onClick={onClick}>
      <img src={media(image)} alt="" loading="lazy" />
      <div className="card-shade" />
      <span className="photo-tag">{tag}</span>
      <span className="photo-text">
        <strong>{title}</strong>
        {sub && <small>{sub}</small>}
        {description && (
          <small className="photo-description">{description}</small>
        )}
      </span>
      <span className="photo-arrow">
        <ArrowUpRight size={20} />
      </span>
    </button>
  );
}
function Rail({ children, label }: { children: ReactNode; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <>
      <div ref={ref} className="rail" aria-label={label}>
        {children}
      </div>
      <div className="arrows rail-arrows">
        <button
          aria-label={`Previous ${label}`}
          onClick={() =>
            ref.current?.scrollBy({ left: -350, behavior: 'smooth' })
          }
        >
          <ArrowLeft size={18} />
        </button>
        <button
          aria-label={`Next ${label}`}
          onClick={() =>
            ref.current?.scrollBy({ left: 350, behavior: 'smooth' })
          }
        >
          <ArrowRight size={18} />
        </button>
      </div>
    </>
  );
}
export function HomeSections({ city, price, book, open, preferences }: Props) {
  const [offer, setOffer] = useState('All offers');
  const [all, setAll] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [plan, setPlan] = useState<{
    place: string;
    days: number;
    budget?: string;
    style: string;
  } | null>(null);
  const [subscribed, setSubscribed] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const mapRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const target = mapRef.current;
    if (!target) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShowMap(true);
          observer.disconnect();
        }
      },
      { rootMargin: '350px' },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, []);
  const destination = (d: (typeof destinations)[number]) =>
    open({
      title: d.name,
      tag: d.tag,
      copy: d.description,
      image: d.image,
      price: d.price,
      service: 'Holidays',
      fields: { country: tripCountry[d.name] || d.name },
    });
  const routes = [cities[1], cities[7], cities[8], cities[13], cities[0]]
    .filter((c) => c.code !== city.code)
    .slice(0, 4);
  return (
    <>
      <section id="destinations" className="wrap editorial trending">
        <SectionHeading
          label="FIND YOUR NEXT ESCAPE"
          title="Trending destinations"
          copy="Extraordinary places worth making plans for."
          action={
            <button
              className="secondary section-action"
              onClick={() => setAll(!all)}
            >
              {all ? 'Show featured' : 'View all destinations'}
              <ArrowUpRight size={16} />
            </button>
          }
        />
        <div className={`bento ${all ? 'expanded' : ''}`}>
          {destinations.slice(0, all ? destinations.length : 3).map((d) => (
            <PhotoCard
              key={d.name}
              image={d.image}
              title={d.name}
              tag={d.tag}
              sub={`${d.country} · Sample from ${price(d.price)}`}
              description={d.description}
              onClick={() => destination(d)}
            />
          ))}
        </div>
      </section>
      <section className="band" id="offers">
        <div className="wrap editorial">
          <SectionHeading
            label="THE TRIPVERSE EDIT"
            title="Exclusive travel offers"
            copy="Sample offers for the way you like to travel."
          />
          <div className="chips">
            {['All offers', ...offers.map((o) => o.category)].map((c) => (
              <button
                key={c}
                aria-pressed={offer === c}
                onClick={() => setOffer(c)}
              >
                {c}
              </button>
            ))}
          </div>
          <Rail key={offer} label="offers">
            {offers
              .filter((o) => offer === 'All offers' || offer === o.category)
              .map((o) => (
                <article className="offer-card" key={o.code}>
                  <img src={media(o.image)} alt="" loading="lazy" />
                  <div>
                    <small>{o.category.toUpperCase()} · SAMPLE OFFER</small>
                    <h3>{o.title}</h3>
                    <p>{o.copy}</p>
                    <button
                      className="text-link"
                      onClick={() =>
                        open({
                          title: o.title,
                          tag: 'SAMPLE OFFER',
                          copy: o.copy,
                          image: o.image,
                          items: [`Example promo code ${o.code}`],
                          service:
                            o.category === 'Hotels'
                              ? 'Hotels'
                              : o.category === 'Holidays'
                                ? 'Holidays'
                                : 'Flights',
                        })
                      }
                    >
                      View offer <ArrowUpRight size={15} />
                    </button>
                  </div>
                </article>
              ))}
          </Rail>
        </div>
      </section>
      <section className="wrap editorial" id="moods">
        <SectionHeading
          label="TRAVEL YOUR WAY"
          title="What are you in the mood for?"
        />
        <Rail label="travel moods">
          {moods.map(([title, image, name]) => (
            <PhotoCard
              key={title}
              title={title}
              image={image}
              tag={name}
              onClick={() => {
                const d = destinations.find((x) => x.name === name);
                if (d) destination(d);
                else
                  open({
                    title,
                    tag: name,
                    copy: 'Explore national parks and guided wildlife journeys.',
                    image,
                    service: 'Holidays',
                    fields: { country: 'Kenya', globeCountry: 'Kenya' },
                  });
              }}
            />
          ))}
        </Rail>
      </section>
      <section className="band" id="routes">
        <div className="wrap editorial">
          <SectionHeading
            label="READY FOR TAKEOFF"
            title={`Popular routes from ${city.name}`}
            copy="Sample one-way economy fares."
          />
          <div className="route-grid">
            {routes.map((c, i) => (
              <button
                className="route-card"
                key={c.code}
                onClick={() =>
                  book('Flights', {
                    from: `${city.name} (${city.code})`,
                    to: `${c.name} (${c.code})`,
                  })
                }
              >
                <span>
                  <b>{city.code}</b>
                  <small>{city.name}</small>
                </span>
                <Plane size={22} />
                <span>
                  <b>{c.code}</b>
                  <small>{c.name}</small>
                </span>
                <strong>{price(4290 + i * 1500)}</strong>
              </button>
            ))}
          </div>
        </div>
      </section>
      <section className="wrap editorial" id="stays">
        <SectionHeading
          label="CHECK IN SOMEWHERE SPECIAL"
          title="Extraordinary stays"
        />
        <div className="three-grid">
          {stays.map((stay) => (
            <article className="story-card" key={stay.title}>
              <img src={media(stay.image)} alt="" loading="lazy" />
              <div>
                <p className="eyebrow">{stay.tag}</p>
                <h3>{stay.title}</h3>
                <p>{stay.copy}</p>
                <button
                  className="text-link"
                  onClick={() =>
                    open({
                      ...stay,
                      service: 'Hotels',
                      fields: { destination: stay.destination },
                    })
                  }
                >
                  Sample from {price(stay.price)} / night{' '}
                  <ArrowUpRight size={16} />
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>
      <section className="band" id="packages">
        <div className="wrap editorial">
          <SectionHeading
            label="THE WORLD AWAITS"
            title="International holiday packages"
          />
          <div className="three-grid">
            {[destinations[0], destinations[1], destinations[5]].map((d, i) => (
              <article className="story-card" key={d.name}>
                <img src={media(d.image)} alt="" loading="lazy" />
                <div>
                  <p className="eyebrow">
                    {6 + i} DAYS · STAY & GUIDED EXPERIENCES
                  </p>
                  <h3>{d.name} discovery</h3>
                  <p>{d.description}</p>
                  <p>Sample from {price(d.price)} per person</p>
                  <button
                    className="text-link"
                    onClick={() =>
                      open({
                        title: `${d.name} discovery`,
                        tag: 'SAMPLE PACKAGE',
                        copy: d.description,
                        image: d.image,
                        price: d.price,
                        items: [
                          'Day 1 · Arrival and check-in',
                          'Day 2 · Guided introduction and free afternoon',
                          `Days 3–${5 + i} · Local excursions and independent time`,
                          `Day ${6 + i} · Depart`,
                        ],
                        service: 'Holidays',
                        fields: { country: tripCountry[d.name] || d.name },
                      })
                    }
                  >
                    Explore package <ArrowUpRight size={16} />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section className="wrap editorial" id="weekends">
        <SectionHeading
          label="CLOSER TO HOME"
          title={`Weekend getaways near ${city.name}`}
        />
        <div className="weekend-grid">
          {city.nearby.map((name) => (
            <button
              key={name}
              onClick={() =>
                open({
                  title: name,
                  tag: `NEAR ${city.name.toUpperCase()}`,
                  copy: `Plan a short getaway from ${city.name} with time to explore ${name} at your own pace.`,
                  image: cities.find((c) => c.name === name)?.image,
                  service: 'Hotels',
                  fields: { destination: name },
                })
              }
            >
              <MapPin size={19} />
              {name}
              <ArrowUpRight size={18} />
            </button>
          ))}
        </div>
      </section>
      <section className="band" id="map" ref={mapRef}>
        <div className="wrap editorial">
          <SectionHeading
            label="THE DISCOVERY MAP"
            title="Where in the world?"
            copy="Pick a marker to preview a destination."
          />
          {showMap ? (
            <DiscoveryMap onOpen={destination} />
          ) : (
            <div className="map-placeholder" />
          )}
        </div>
      </section>
      <section className="wrap editorial" id="planner">
        <div className="planner">
          <div>
            <Sparkles size={25} />
            <p className="eyebrow">TRIPVERSE TRAVEL PLANNER</p>
            <h2>Dream it. We'll help you plan it.</h2>
            <p>
              Tell us where you want to go, how long you have and what you’d
              like to spend.
            </p>
          </div>
          <div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const match = destinations.find((d) =>
                  prompt.toLowerCase().includes(d.name.toLowerCase()),
                );
                const place =
                  match?.name ||
                  cities.find((c) =>
                    prompt.toLowerCase().includes(c.name.toLowerCase()),
                  )?.name ||
                  prompt
                    .match(
                      /\b(?:to|in)\s+([\p{L}][\p{L} -]*?)(?:\s+(?:for|under|with|on|during)\b|[,.]|$)/iu,
                    )?.[1]
                    ?.trim() ||
                  'your destination';
                setPlan({
                  place,
                  days: Math.min(
                    14,
                    Math.max(
                      1,
                      Number(prompt.match(/(\d+)\s*[- ]?days?/i)?.[1] || 3),
                    ),
                  ),
                  budget: prompt.match(/(?:₹|\$|€|£)\s*[\d,]+/)?.[0],
                  style: /romantic/i.test(prompt)
                    ? 'romantic'
                    : /family/i.test(prompt)
                      ? 'family'
                      : 'flexible',
                });
              }}
            >
              <label className="sr-only" htmlFor="planner-input">
                Describe your trip
              </label>
              <textarea
                id="planner-input"
                required
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Plan a 5-day romantic trip to Bali under ₹80,000."
              />
              <button className="primary">
                <Sparkles size={17} />
                Generate itinerary
              </button>
            </form>
            <div className="prompt-options">
              {prompts.map((p) => (
                <button key={p} onClick={() => setPrompt(p)}>
                  {p}
                </button>
              ))}
            </div>
          </div>
          {plan && (
            <div className="plan-output" aria-live="polite">
              <h3>
                {plan.days}-day {plan.style} trip to {plan.place}
              </h3>
              <p>
                Demonstration itinerary
                {plan.budget ? ` · Requested budget ${plan.budget}` : ''}
              </p>
              <ol>
                {Array.from({ length: plan.days }, (_, i) => (
                  <li key={i}>
                    {i === 0
                      ? 'Check in and take an orientation walk.'
                      : i === plan.days - 1
                        ? 'Leave time for breakfast and your onward transfer.'
                        : (plan.style === 'family'
                            ? [
                                'Plan a short outdoor excursion.',
                                'Visit an indoor attraction and take a midday break.',
                                'Explore a neighborhood market.',
                              ]
                            : plan.style === 'romantic'
                              ? [
                                  'Book a late breakfast and a scenic walk.',
                                  'Make time for a quiet viewpoint and dinner.',
                                  'Explore a gallery or a garden together.',
                                ]
                              : [
                                  'Visit a local market and a neighborhood landmark.',
                                  'Spend the afternoon outdoors.',
                                  'Explore a museum or a cultural site.',
                                ])[(i - 1) % 3]}
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      </section>
      <section className="wrap editorial trust">
        <SectionHeading
          label="TRAVEL WITH CLARITY"
          title="Why travel with TripVerse?"
        />
        <div className="trust-grid">
          {[
            [
              Wallet,
              'Clear pricing',
              'See sample fares and rates before comparing options.',
            ],
            [
              ShieldCheck,
              'Secure booking design',
              'Live providers and payment processing are planned for a future release.',
            ],
            [
              Compass,
              'Flexible ways to travel',
              'Compare stays, routes and holiday ideas in one place.',
            ],
            [
              Headphones,
              'Help with your plans',
              'Keep a trip list and pick up where you left off.',
            ],
            [
              Globe2,
              'Local discovery',
              'Find routes and short escapes from your starting city.',
            ],
          ].map(([Icon, title, copy]) => {
            const ItemIcon = Icon as typeof Wallet;
            return (
              <article key={String(title)}>
                <ItemIcon size={22} />
                <h3>{String(title)}</h3>
                <p>{String(copy)}</p>
              </article>
            );
          })}
        </div>
      </section>
      <section className="band" id="journal">
        <div className="wrap editorial">
          <SectionHeading
            label="THE TRIPVERSE JOURNAL"
            title="Travel inspiration"
          />
          <div className="three-grid">
            {guides.map((g) => (
              <article className="story-card" key={g.title}>
                <img src={media(g.image)} alt="" loading="lazy" />
                <div>
                  <p className="eyebrow">{g.tag}</p>
                  <h3>{g.title}</h3>
                  <button className="text-link" onClick={() => open(g)}>
                    Read the guide <ArrowUpRight size={16} />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section className="wrap editorial">
        <div className="app-banner">
          <div>
            <p className="eyebrow">MOBILE APP CONCEPT</p>
            <h2>Take your trip plans along.</h2>
            <p>
              Preview how saved trips and destination discovery could work in a
              future TripVerse app.
            </p>
            <button
              className="secondary"
              onClick={() =>
                open({
                  title: 'TripVerse on mobile',
                  tag: 'APP CONCEPT',
                  copy: 'The mobile web experience is available now. The app concept includes saved ideas, search and destination guides.',
                  items: [
                    'Keep your trip ideas together',
                    'Browse guides on the move',
                    'Start a search from anywhere',
                  ],
                  service: 'Flights',
                })
              }
            >
              Explore the concept <ArrowUpRight size={16} />
            </button>
          </div>
          <div className="phone" aria-hidden="true">
            <div className="phone-inner">
              <Compass size={21} />
              <strong>TripVerse.</strong>
              <img src={media('bali')} alt="" loading="lazy" />
              <span>Discover Bali</span>
              <small>Island escapes</small>
            </div>
          </div>
        </div>
      </section>
      <section className="newsletter">
        <div className="wrap newsletter-inner">
          <div>
            <p className="eyebrow">POSTCARDS FROM TRIPVERSE</p>
            <h2>A little inspiration in your inbox.</h2>
            <p>Travel ideas, seasonal escapes and sample offers.</p>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const email = String(new FormData(e.currentTarget).get('email'));
              localStorage.setItem('tripverse-newsletter', email);
              setSubscribed(true);
            }}
          >
            <label className="sr-only" htmlFor="newsletter-email">
              Email address
            </label>
            <div>
              <input
                id="newsletter-email"
                name="email"
                required
                type="email"
                placeholder="Your email address"
              />
              <button className="primary">
                <Mail size={17} /> Subscribe
              </button>
            </div>
            <small aria-live="polite">
              {subscribed
                ? 'Email saved on this device for the newsletter demo.'
                : 'Newsletter signup demonstration'}
            </small>
          </form>
        </div>
      </section>
      <footer className="footer">
        <div className="wrap">
          <div className="footer-grid">
            <div>
              <a className="brand" href="#">
                <span className="brand-icon">
                  <Compass size={23} />
                </span>
                Trip<span>Verse</span>
                <b>.</b>
              </a>
              <p>The world is closer than you think.</p>
            </div>
            <div>
              <h3>Travel services</h3>
              {(
                [
                  'Flights',
                  'Hotels',
                  'Holidays',
                  'Trains',
                  'Buses',
                  'Cabs',
                  'Visa',
                ] as const
              ).map((s) => (
                <button key={s} onClick={() => book(s)}>
                  {s}
                </button>
              ))}
            </div>
            <div>
              <h3>Discover</h3>
              <a href="#destinations">Popular destinations</a>
              <a href="#routes">Domestic flights</a>
              <button onClick={() => book('Flights', { to: airports[8] })}>
                International flights
              </button>
              <a href="#packages">Holiday packages</a>
              <a href="#journal">Travel journal</a>
            </div>
            <div>
              <h3>TripVerse</h3>
              {[
                [
                  'About',
                  'TripVerse is an interactive travel planning prototype.',
                ],
                [
                  'Support',
                  'For this prototype, saved trips and profiles are managed on this device.',
                ],
                [
                  'Privacy policy',
                  'Saved ideas, preferences and demo form details are stored in your browser. You can remove them in your browser’s site settings.',
                ],
                [
                  'Terms and conditions',
                  'Prices, availability, promotions and travel plans on TripVerse are demonstrations.',
                ],
              ].map(([title, copy]) => (
                <button
                  key={title}
                  onClick={() => open({ title, tag: 'TRIPVERSE', copy })}
                >
                  {title}
                </button>
              ))}
              <a href="/asset-manifest.md">Media credits</a>
              <button onClick={preferences}>
                <Globe2 size={15} /> Currency and language
              </button>
            </div>
          </div>
          <div className="footer-bottom">
            <small>
              © {new Date().getFullYear()} TripVerse · Travel booking prototype
            </small>
            <button
              onClick={() => {
                (
                  navigator.clipboard?.writeText(location.origin) ??
                  Promise.reject()
                )
                  .then(() =>
                    open({
                      title: 'Share TripVerse',
                      tag: 'SHARE',
                      copy: `Link copied: ${location.origin}`,
                    }),
                  )
                  .catch(() =>
                    open({
                      title: 'Share TripVerse',
                      tag: 'SHARE',
                      copy: location.origin,
                    }),
                  );
              }}
            >
              <ArrowUpRight size={15} /> Share TripVerse
            </button>
          </div>
        </div>
      </footer>
    </>
  );
}
