'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { cities, destinations, media } from '../../lib/travel';
import { ArrowUpRight } from 'lucide-react';
import { listDestinations, exploreHref, slugForName, type Destination } from '../../lib/explore';

export default function ExploreDestinations({ all = true }: { all?: boolean }) {
  const [filter, setFilter] = useState('');
  const [featuredOnly, setFeaturedOnly] = useState(false);
  const [items, setItems] = useState<Destination[]>([]);
  const [page, setPage] = useState(1);
  const [last, setLast] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    listDestinations(page).then(result => {
      if (!active) return;
      setItems(result.items); setLast(result.last); setLoading(false);
    }, err => {
      if (!active) return;
      setError(err instanceof Error ? err.message : 'Destinations could not load.'); setLoading(false);
    });
    return () => { active = false; };
  }, [page, attempt]);
  function navigate(next: number) {
    setLoading(true); setError(''); setPage(next);
  }
  const featured = items.filter(d => d.is_featured || d.featured);
  const visible = all ? items.filter(d => (!featuredOnly || d.is_featured || d.featured) && [d.name,d.city,d.state,d.country].join(' ').toLowerCase().includes(filter.toLowerCase())) : (featured.length ? featured : items).slice(0, 3);
  if (loading) return <p className="guide-status" role="status">Loading destinations…</p>;
  if (error) return <div className="guide-status" role="alert"><p>{error}</p><button className="secondary" onClick={() => { setError(''); setLoading(true); setAttempt(a => a + 1); }}>Try again</button></div>;
  return <>
    {all && <div className="explore-tools"><label>Search this page<input value={filter} onChange={e=>setFilter(e.target.value)} placeholder="City, state or country"/></label><button className="secondary" aria-pressed={featuredOnly} onClick={()=>setFeaturedOnly(v=>!v)}>{featuredOnly?'Show all':'Featured only'}</button><span>{visible.length} destinations on this page</span></div>}
    {!visible.length && <p className="guide-status">No destinations available.</p>}
    <div className={all ? 'explore-grid' : 'bento'}>
      {visible.map(d => {
        const local = [...cities, ...destinations].find(c => slugForName(c.name) === d.slug || c.name.toLowerCase() === d.name.toLowerCase());
        const fallback = local ? media(local.image) : undefined;
        const image = d.cover_image_url || fallback;
        return <Link className="photo-card" key={d.slug} href={exploreHref(d.slug)}>
        {image && <img src={image} alt={d.name} loading="lazy" onError={e => { if (fallback && e.currentTarget.getAttribute('src') !== fallback) e.currentTarget.src = fallback; else e.currentTarget.style.visibility = 'hidden'; }} />}
        <div className="card-shade" />
        <span className="photo-tag">{d.is_featured || d.featured ? 'FEATURED' : 'EXPLORE'}</span>
        <span className="photo-text"><strong>{d.name}</strong><small>{[d.city, d.state, d.country].filter(Boolean).join(' · ')}</small>{d.short_description && <small className="photo-description">{d.short_description}</small>}{all && d.best_time_to_visit && <small>Best time: {d.best_time_to_visit}</small>}</span>
        <span className="photo-arrow"><ArrowUpRight size={20}/></span>
      </Link>; })}
    </div>
    {all && last > 1 && <nav className="chips" aria-label="Destination pages">
      <button disabled={page <= 1} onClick={() => navigate(page - 1)}>Previous</button>
      <span>Page {page} of {last}</span>
      <button disabled={page >= last} onClick={() => navigate(page + 1)}>Next</button>
    </nav>}
  </>;
}
