'use client';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

export default function SceneVideo({
  source,
  reverse = false,
}: {
  source: string;
  reverse?: boolean;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [enabled, setEnabled] = useState(false);
  const [visible, setVisible] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const userPaused = useRef(false);
  useEffect(() => {
    const settings = matchMedia(
      '(min-width: 760px) and (prefers-reduced-motion: no-preference)',
    );
    const connection = (
      navigator as Navigator & { connection?: { saveData?: boolean } }
    ).connection;
    const update = () => setEnabled(settings.matches && !connection?.saveData);
    settings.addEventListener('change', update);
    update();
    return () => settings.removeEventListener('change', update);
  }, []);
  useEffect(() => {
    const video = ref.current;
    if (!enabled || !video) return;
    let visible = false;
    const sync = () => {
      if (visible && !document.hidden && !userPaused.current && !video.ended)
        void video.play().catch(() => {});
      else video.pause();
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        sync();
      },
      { threshold: 0.15 },
    );
    observer.observe(video);
    document.addEventListener('visibilitychange', sync);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', sync);
      video.pause();
    };
  }, [enabled]);
  if (!enabled) return null;
  return (
    <>
      <video
        ref={ref}
        muted
        playsInline
        preload="none"
        tabIndex={-1}
        aria-hidden="true"
        className={`scene-video ${visible && !ended ? 'playing' : ''} ${reverse ? 'reverse' : ''}`}
        onPlaying={() => {
          setVisible(true);
          setPlaying(true);
          setEnded(false);
        }}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setEnded(true);
        }}
      >
        <source src={source.replace(/\.mp4$/, '.webm')} type="video/webm" />
        <source src={source} type="video/mp4" />
      </video>
      {visible && (
        <button
          type="button"
          className="scene-control"
          aria-label={
            playing
              ? 'Pause scenic video'
              : ended
                ? 'Replay scenic video'
                : 'Play scenic video'
          }
          onClick={() => {
            const video = ref.current;
            if (!video) return;
            if (playing) {
              userPaused.current = true;
              video.pause();
            } else {
              userPaused.current = false;
              if (video.ended) video.currentTime = 0;
              void video.play().catch(() => {});
            }
          }}
        >
          {playing ? (
            <Pause size={16} />
          ) : ended ? (
            <RotateCcw size={16} />
          ) : (
            <Play size={16} />
          )}
        </button>
      )}
    </>
  );
}
