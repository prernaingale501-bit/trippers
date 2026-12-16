import { api } from './wayline';

export type Destination = {
  name: string; slug: string; country?: string; state?: string; city?: string;
  short_description?: string; description?: string; full_description?: string;
  cover_image_url?: string; best_time_to_visit?: string; is_featured?: boolean;
  featured?: boolean;
};
type Page = { items: Destination[]; current: number; last: number };
type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => v && typeof v === 'object' && !Array.isArray(v) ? v as Obj : {};
function destination(v: unknown): Destination {
  const d = obj(v);
  if (typeof d.name !== 'string' || typeof d.slug !== 'string' || !d.slug) throw new Error('Invalid destination response.');
  if (typeof d.cover_image_url === 'string' && d.cover_image_url.startsWith('http://recolor-camping-crisping.ngrok-free.dev/')) {
    d.cover_image_url = d.cover_image_url.replace(/^http:/, 'https:');
  }
  return d as Destination;
}
export async function listDestinations(page = 1): Promise<Page> {
  const raw = await api<unknown>(`/explore/destinations?page=${page}`);
  const top = obj(raw), nested = obj(top.data);
  const rows = [raw, top.data, top.destinations, nested.data, nested.destinations].find(Array.isArray);
  if (!rows) throw new Error('Invalid destination list response.');
  const meta = { ...top, ...nested, ...obj(top.pagination), ...obj(top.meta), ...obj(nested.pagination), ...obj(nested.meta) };
  const current = Number(meta.current_page ?? page);
  const last = Number(meta.last_page ?? meta.total_pages ?? (meta.next_page_url ? current + 1 : current));
  return { items: rows.map(destination), current: Number.isFinite(current) ? current : page, last: Number.isFinite(last) ? last : page };
}
export async function fetchDestination(slug: string): Promise<Destination> {
  const raw = await api<unknown>(`/explore/destinations/${encodeURIComponent(slug)}`);
  const top = obj(raw), nested = obj(top.data);
  return destination(top.destination ?? nested.destination ?? top.data ?? raw);
}
export const exploreHref = (slug: string) => `/destination/?${new URLSearchParams({ slug })}`;
export const slugForName = (name: string) => name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
