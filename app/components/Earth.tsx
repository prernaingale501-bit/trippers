'use client';
import { useEffect, useRef, useState } from 'react';
import type { GlobeInstance } from 'globe.gl';
import { cities, destinations } from '../../lib/travel';

type Feature = {
  properties: { ADMIN: string; LABEL_X: number; LABEL_Y: number };
};
export default function Earth({
  country,
  onPick,
}: {
  country: string;
  onPick: (country: string) => void;
}) {
  const holder = useRef<HTMLDivElement>(null);
  const globe = useRef<GlobeInstance | null>(null);
  const features = useRef<Feature[]>([]);
  const selection = useRef(country);
  const callback = useRef(onPick);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    callback.current = onPick;
  }, [onPick]);
  useEffect(() => {
    selection.current = country;
    const feature = features.current.find(
      (f) => f.properties.ADMIN === country,
    );
    if (globe.current && feature) {
      globe.current.controls().autoRotate = false;
      globe.current.polygonCapColor((p) =>
        (p as Feature).properties.ADMIN === country
          ? 'rgba(255,120,73,.65)'
          : 'rgba(255,255,255,.025)',
      );
      globe.current.pointOfView(
        {
          lat: feature.properties.LABEL_Y,
          lng: feature.properties.LABEL_X,
          altitude: 1.65,
        },
        matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 900,
      );
    }
  }, [country]);
  useEffect(() => {
    const target = holder.current;
    if (!target || !document.createElement('canvas').getContext('webgl2'))
      return;
    let alive = true;
    let resize: ResizeObserver | undefined;
    let visibility: IntersectionObserver | undefined;
    let instance: GlobeInstance | undefined;
    const abort = new AbortController();
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let inView = true;
    function sync() {
      if (inView && !document.hidden) instance?.resumeAnimation();
      else instance?.pauseAnimation();
    }
    Promise.all([
      import('globe.gl'),
      fetch('/trippers/media/countries.geojson', { signal: abort.signal }).then((r) =>
        r.json(),
      ),
    ])
      .then(([module, geo]) => {
        if (!alive) return;
        features.current = geo.features;
        instance = new module.default(target, {
          rendererConfig: { antialias: true, alpha: true },
        });
        globe.current = instance;
        const selected = features.current.find(
          (f) => f.properties.ADMIN === selection.current,
        );
        instance
          .backgroundColor('rgba(0,0,0,0)')
          .globeImageUrl('/trippers/media/earth.jpg')
          .atmosphereColor('#91c4ff')
          .atmosphereAltitude(0.15)
          .polygonsData(features.current)
          .polygonSideColor(() => 'rgba(0,0,0,0)')
          .polygonStrokeColor(() => 'rgba(235,246,255,.28)')
          .polygonCapColor((f) =>
            (f as Feature).properties.ADMIN === selection.current
              ? 'rgba(255,120,73,.65)'
              : 'rgba(255,255,255,.025)',
          )
          .polygonAltitude(0.004)
          .polygonLabel((f) => (f as Feature).properties.ADMIN)
          .onPolygonClick((f) =>
            callback.current((f as Feature).properties.ADMIN),
          )
          .pointsData([
            ...destinations,
            ...cities.filter((c) => c.name === 'Mumbai'),
          ])
          .pointColor(() => '#ff9a70')
          .pointAltitude(0.018)
          .pointRadius(0.33)
          .pointLabel((p) => (p as { name: string }).name)
          .onPointClick((p) =>
            callback.current(
              (
                {
                  Bali: 'Indonesia',
                  Paris: 'France',
                  Dubai: 'United Arab Emirates',
                  Tokyo: 'Japan',
                  Sydney: 'Australia',
                  Mumbai: 'India',
                } as Record<string, string>
              )[(p as { name: string }).name] || (p as { name: string }).name,
            ),
          )
          .pointOfView({
            lat: selected?.properties.LABEL_Y ?? 18,
            lng: selected?.properties.LABEL_X ?? 20,
            altitude: 2.25,
          });
        const controls = instance.controls();
        controls.autoRotate = !motion.matches;
        controls.autoRotateSpeed = 0.32;
        controls.enablePan = false;
        controls.addEventListener('start', () => {
          controls.autoRotate = false;
        });
        instance.renderer().setPixelRatio(Math.min(devicePixelRatio, 1.5));
        resize = new ResizeObserver(() =>
          instance?.width(target.clientWidth).height(target.clientHeight),
        );
        resize.observe(target);
        visibility = new IntersectionObserver(([entry]) => {
          inView = entry.isIntersecting;
          sync();
        });
        visibility.observe(target);
        document.addEventListener('visibilitychange', sync);
        setReady(true);
      })
      .catch(() => {});
    return () => {
      alive = false;
      abort.abort();
      resize?.disconnect();
      visibility?.disconnect();
      document.removeEventListener('visibilitychange', sync);
      instance?._destructor();
      instance?.renderer().dispose();
      globe.current = null;
    };
  }, []);
  return (
    <div
      className="earth-shell"
      aria-label="Interactive Earth. Use the country field for keyboard selection."
    >
      {!ready && <div className="earth-fallback" />}
      <div className="earth-canvas" ref={holder} />
    </div>
  );
}
