'use client';
import { mediaFile } from '../../lib/travel';
import { useEffect, useState } from 'react';
import { MapPin, Minus, Plus } from 'lucide-react';
import { destinations } from '../../lib/travel';

export function DiscoveryMap({
  onOpen,
}: {
  onOpen: (d: (typeof destinations)[number]) => void;
}) {
  const [paths, setPaths] = useState<string[]>([]);
  const [filter, setFilter] = useState('All');
  const [zoom, setZoom] = useState(1);
  useEffect(() => {
    const abort = new AbortController();
    fetch(mediaFile('countries.geojson'), { signal: abort.signal })
      .then((r) => r.json())
      .then((data) => {
        type Ring = [number, number][];
        type Shape = {
          type: 'Polygon' | 'MultiPolygon';
          coordinates: Ring[] | Ring[][];
        };
        setPaths(
          data.features
            .filter(
              (f: { properties: { ADMIN: string } }) =>
                f.properties.ADMIN !== 'Antarctica',
            )
            .map(({ geometry }: { geometry: Shape }) => {
              const polys =
                geometry.type === 'Polygon'
                  ? [geometry.coordinates as Ring[]]
                  : (geometry.coordinates as Ring[][]);
              return polys
                .map((poly) =>
                  poly
                    .map(
                      (ring) =>
                        ring
                          .map(
                            ([x, y], i) =>
                              `${i ? 'L' : 'M'}${(x + 180).toFixed(2)},${(83 - y).toFixed(2)}`,
                          )
                          .join(' ') + 'Z',
                    )
                    .join(' '),
                )
                .join(' ');
            }),
        );
      })
      .catch(() => {});
    return () => abort.abort();
  }, []);
  const visible = destinations.filter(
    (d) => filter === 'All' || d.tag === filter,
  );
  return (
    <div className="map-widget">
      <div className="map-toolbar">
        <div className="chips">
          {[
            'All',
            'City break',
            'Island escape',
            'Mountain escape',
            'Beach escape',
          ].map((tag) => (
            <button
              key={tag}
              aria-pressed={tag === filter}
              onClick={() => setFilter(tag)}
            >
              {tag}
            </button>
          ))}
        </div>
        <div className="arrows">
          <button
            aria-label="Zoom out"
            onClick={() => setZoom((z) => Math.max(1, z - 0.25))}
          >
            <Minus size={17} />
          </button>
          <button
            aria-label="Zoom in"
            onClick={() => setZoom((z) => Math.min(2, z + 0.25))}
          >
            <Plus size={17} />
          </button>
        </div>
      </div>
      <div className="map-scroll">
        <div className="map-layer" style={{ width: `${zoom * 100}%` }}>
          <svg
            aria-hidden="true"
            viewBox="0 0 360 142"
            preserveAspectRatio="none"
          >
            {paths.map((path, i) => (
              <path key={i} d={path} />
            ))}
          </svg>
          {visible.map((d) => (
            <button
              type="button"
              className="map-pin"
              key={d.name}
              title={d.name}
              aria-label={d.name}
              onClick={() => onOpen(d)}
              style={{
                left: `${(d.lng + 180) / 3.6}%`,
                top: `${(83 - d.lat) / 1.42}%`,
              }}
            >
              <MapPin size={18} fill="currentColor" />
            </button>
          ))}
        </div>
      </div>
      <div className="map-links">
        {visible.map((d) => (
          <button key={d.name} onClick={() => onOpen(d)}>
            {d.name}
          </button>
        ))}
      </div>
    </div>
  );
}
