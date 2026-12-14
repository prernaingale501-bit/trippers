import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { ArrowUpRight, Compass } from 'lucide-react';
import { estimateTrip } from '../../lib/budget';
import { cities, destinations, media, moods } from '../../lib/travel';

const BudgetGlobe = dynamic(() => import('./Earth'), { ssr: false });
const destinationCountries: Record<string, string> = {
  Bali: 'Indonesia',
  Dubai: 'United Arab Emirates',
  Paris: 'France',
  Tokyo: 'Japan',
  Sydney: 'Australia',
};
type Destination = (typeof destinations)[number];
type Props = {
  origin: string;
  preferences: () => void;
  price: (amount: number) => string;
  open: (destination: Destination) => void;
};
const destinationMoods: Record<string, number[]> = {
  Bali: [0, 2, 4, 6, 8],
  Switzerland: [1, 2, 3, 4, 8, 9],
  Maldives: [0, 2, 4],
  Paris: [2, 4, 7],
  Dubai: [3, 4, 8],
  Tokyo: [3, 6, 7],
  Thailand: [0, 3, 6, 7, 8],
  Italy: [2, 3, 7],
  Sydney: [0, 3, 7, 8],
};

export function BudgetExplorer({ price, open, origin, preferences }: Props) {
  const [budget, setBudget] = useState(100_000);
  const [travellers, setTravellers] = useState(1);
  const [perPerson, setPerPerson] = useState(false);
  const [nights, setNights] = useState(4);
  const [stay, setStay] = useState('Standard');
  const [departure, setDeparture] = useState('');
  const originCity = cities.find((city) => city.name === (departure || origin));
  const estimate = (place: Destination) =>
    estimateTrip(
      place.price,
      travellers,
      nights,
      stay,
      originCity?.country === 'India' ? 1 : 1.2,
    );
  const [selected, setSelected] = useState<number[]>([]);
  const [showGlobe, setShowGlobe] = useState(false);
  const [globeCountry, setGlobeCountry] = useState('');
  const [compared, setCompared] = useState<string[]>([]);
  const matches = destinations
    .filter(
      (place) =>
        estimate(place).total <= budget * (perPerson ? travellers : 1) &&
        selected.every((mood) => destinationMoods[place.name]?.includes(mood)),
    )
    .sort((first, second) => estimate(first).total - estimate(second).total);
  const comparison = matches.filter((place) => compared.includes(place.name));

  return (
    <section
      className="wrap editorial budget-explorer"
      id="budget"
      aria-labelledby="budget-title"
    >
      <div className="budget-controls">
        <p className="eyebrow">EXPLORE ANYWHERE</p>
        <h2 id="budget-title">Where can your budget take you?</h2>
        <label className="dialog-field">
          {perPerson ? 'Budget per person' : 'Total trip budget'}{' '}
          <strong>{price(budget)}</strong>
          <input
            type="range"
            min="10000"
            max="500000"
            step="5000"
            value={budget}
            onChange={(event) => setBudget(Number(event.target.value))}
          />
        </label>
        <label className="dialog-field">
          Travellers
          <select
            value={travellers}
            onChange={(event) => setTravellers(Number(event.target.value))}
          >
            {[1, 2, 3, 4, 5, 6].map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
        <div className="budget-fields">
          <label className="dialog-field">
            Budget applies to
            <select
              value={perPerson ? 'person' : 'total'}
              onChange={(event) =>
                setPerPerson(event.target.value === 'person')
              }
            >
              <option value="total">Everyone</option>
              <option value="person">Each traveller</option>
            </select>
          </label>
          <label className="dialog-field">
            Departure city
            <select
              value={departure || origin}
              onChange={(event) => setDeparture(event.target.value)}
            >
              {cities.map((city) => (
                <option key={city.code}>{city.name}</option>
              ))}
            </select>
          </label>
          <label className="dialog-field">
            Nights
            <select
              value={nights}
              onChange={(event) => setNights(Number(event.target.value))}
            >
              {[2, 4, 7, 10, 14].map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <label className="dialog-field">
            Accommodation
            <select
              value={stay}
              onChange={(event) => setStay(event.target.value)}
            >
              {['Economy', 'Standard', 'Premium'].map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
        </div>
        <button className="text-link" onClick={preferences}>
          Change display currency
        </button>
        <div className="chips" aria-label="Filter by travel mood">
          {[...moods, ['Snow']].map(([name], index) =>
            index === 5 ? null : (
              <button
                key={name}
                aria-pressed={selected.includes(index)}
                onClick={() =>
                  setSelected((previous) =>
                    previous.includes(index)
                      ? previous.filter((value) => value !== index)
                      : [...previous, index],
                  )
                }
              >
                {name}
              </button>
            ),
          )}
        </div>
        <p className="muted">
          Sample trip totals include flights, shared rooms for up to two people,
          food, activities and local transport. Taxes and mandatory fees remain
          unverified.
        </p>
      </div>
      <div>
        <p role="status">{matches.length} destinations within budget</p>
        <button
          className="text-link"
          aria-expanded={showGlobe}
          onClick={() => setShowGlobe((previous) => !previous)}
        >
          {showGlobe ? 'Close budget globe' : 'Show on globe'}
        </button>
        {showGlobe && (
          <div className="budget-globe">
            <BudgetGlobe
              country={globeCountry}
              markers={matches}
              onPick={(country) => {
                setGlobeCountry(country);
                const place = matches.find(
                  (destination) =>
                    (destinationCountries[destination.name] ||
                      destination.name) === country,
                );
                if (place) open(place);
              }}
            />
          </div>
        )}
        {compared.length > 0 && (
          <button className="text-link" onClick={() => setCompared([])}>
            Clear comparison ({compared.length}/3)
          </button>
        )}
        {matches.length ? (
          <ul className="budget-list">
            {matches.map((place) => (
              <li key={place.name}>
                <button className="text-link" onClick={() => open(place)}>
                  {place.name} <ArrowUpRight size={15} />
                </button>
                <strong>{price(estimate(place).total)}</strong>
                <label>
                  <input
                    type="checkbox"
                    checked={compared.includes(place.name)}
                    disabled={
                      compared.length >= 3 && !compared.includes(place.name)
                    }
                    onChange={(event) =>
                      setCompared((previous) =>
                        event.target.checked
                          ? [...previous, place.name]
                          : previous.filter((name) => name !== place.name),
                      )
                    }
                  />
                  Compare <span className="sr-only">{place.name}</span>
                </label>
              </li>
            ))}
          </ul>
        ) : (
          <p>Try a higher budget or fewer mood filters.</p>
        )}
        {comparison.length > 1 && (
          <div className="budget-comparison">
            <h3>Compare your destinations</h3>
            {comparison.map((place) => (
              <p key={place.name}>
                <strong>
                  {place.name} · {price(estimate(place).total)}
                </strong>
                <br />
                {place.description}
                <br />
                Flights {price(estimate(place).flights)} · Stay{' '}
                {price(estimate(place).lodging)} · Food{' '}
                {price(estimate(place).food)} · Activities{' '}
                {price(estimate(place).activities)} · Local transport{' '}
                {price(estimate(place).transport)}
              </p>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

const monthNames = Array.from({ length: 12 }, (_, index) =>
  new Intl.DateTimeFormat('en', { month: 'long', timeZone: 'UTC' }).format(
    new Date(Date.UTC(2026, index, 1)),
  ),
);
const seasonal = [
  {
    name: 'Switzerland',
    image: 'switzerland-winter',
    months: [11, 0, 1, 2],
    title: 'Winter in the Swiss Alps',
    copy: 'Snow-covered villages and mountain railway journeys.',
  },
  {
    name: 'Tokyo',
    image: 'tokyo',
    months: [2, 3],
    title: 'Spring in Tokyo',
    copy: 'Parks and riverside walks during the spring blossom season. Bloom timing varies each year.',
  },
  {
    name: 'Switzerland',
    image: 'switzerland',
    months: [4, 5, 6, 7, 8, 9],
    title: 'Warmer days in the Swiss Alps',
    copy: 'Longer days for village walks and scenic train rides.',
  },
  {
    name: 'Maldives',
    image: 'maldives',
    months: [10, 11, 0, 1, 2, 3],
    title: 'Dry season in the Maldives',
    copy: 'Lagoon swims, island visits and time by the water.',
  },
];

export function SeasonalExplorer({
  book,
}: {
  book: (country: string, month: number) => void;
}) {
  const [month, setMonth] = useState<number>();
  useEffect(() => setMonth(new Date().getMonth()), []);
  const activeMonth = month ?? 0;
  return (
    <section
      className="wrap editorial"
      id="seasons"
      aria-labelledby="season-title"
    >
      <div className="section-heading">
        <div>
          <p className="eyebrow">TRAVEL BY SEASON</p>
          <h2 id="season-title">
            Best places to visit in {monthNames[activeMonth]}
          </h2>
          <p>Typical seasonal conditions. Forecasts vary.</p>
        </div>
        <label className="dialog-field">
          Travel month
          <select
            value={activeMonth}
            onChange={(event) => setMonth(Number(event.target.value))}
          >
            {monthNames.map((name, index) => (
              <option key={name} value={index}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="three-grid">
        {seasonal
          .filter((season) => season.months.includes(activeMonth))
          .map((season) => {
            const place = destinations.find(
              (destination) => destination.name === season.name,
            )!;
            return (
              <article className="story-card" key={season.title}>
                <img src={media(season.image)} alt="" loading="lazy" />
                <div>
                  <p className="eyebrow">SEASONAL PREVIEW</p>
                  <h3>{season.title}</h3>
                  <p>{season.copy}</p>
                  <button
                    className="text-link"
                    onClick={() =>
                      book(
                        place.name === 'Tokyo' ? 'Japan' : place.name,
                        activeMonth,
                      )
                    }
                  >
                    <Compass size={17} /> Explore packages
                  </button>
                </div>
              </article>
            );
          })}
      </div>
    </section>
  );
}
