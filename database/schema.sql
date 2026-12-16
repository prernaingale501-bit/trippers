-- Optional Supabase schema. The static demo continues to use browser storage.
create table public.itineraries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (length(title) between 1 and 200),
  plan jsonb not null check (jsonb_typeof(plan) = 'object'),
  created_at timestamptz not null default now()
);
create index itineraries_user_id on public.itineraries (user_id);
alter table public.itineraries enable row level security;
create policy "Users manage their own itineraries"
on public.itineraries for all to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);
