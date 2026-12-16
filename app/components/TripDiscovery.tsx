import { useEffect, useState } from 'react';
import { Compass } from 'lucide-react';
import { destinations, media } from '../../lib/travel';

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
