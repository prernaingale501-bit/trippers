'use client';

import { useEffect, useRef, useState } from 'react';
import { media } from '../../lib/travel';
import 'pannellum/build/pannellum.css';

type Viewer = {
  destroy: () => void;
  on: (event: string, callback: () => void) => void;
};
type PannellumWindow = Window & {
  pannellum?: {
    viewer: (element: HTMLElement, config: Record<string, unknown>) => Viewer;
  };
};

export default function Panorama() {
  const container = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let disposed = false;
    let instance: Viewer | undefined;
    const target = container.current;
    if (!target) return;

    import('pannellum')
      .then(() => {
        if (disposed) return;
        const pannellum = (window as PannellumWindow).pannellum;
        if (!pannellum) throw new Error('Panorama viewer unavailable');
        instance = pannellum.viewer(target, {
          type: 'equirectangular',
          panorama: media('demo-room-panorama'),
          autoLoad: true,
          mouseZoom: false,
          showFullscreenCtrl: true,
        });
        instance.on('error', () => {
          if (!disposed) setFailed(true);
        });
      })
      .catch(() => {
        if (!disposed) setFailed(true);
      });

    return () => {
      disposed = true;
      instance?.destroy();
    };
  }, []);

  return (
    <figure className="panorama-demo">
      <div className="panorama-stage" hidden={failed}>
        <div ref={container} aria-label="Interactive 360-degree demonstration room" />
      </div>
      {failed && (
        <img
          src={media('demo-room-panorama')}
          alt="Wide panorama of an interior at the Hovhannes Tumanyan House Museum"
        />
      )}
      <figcaption>
        Tour demonstration at the Hovhannes Tumanyan House Museum in Armenia.
        Photo by Aleksey Chalabyan.
      </figcaption>
    </figure>
  );
}
