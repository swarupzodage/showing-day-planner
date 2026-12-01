-- Showing Day Planner: Initial PostgreSQL Schema for Supabase
-- Safe to run in Supabase SQL Editor or via `supabase db push`

-- Ensure UUID generation is available
create extension if not exists pgcrypto with schema extensions;

-- 1. Cached Open-Meteo 7-day forecasts per GTA city
create table if not exists public.weather_cache (
  city text primary key,
  latitude numeric(7, 4) not null,
  longitude numeric(7, 4) not null,
  payload jsonb not null,
  fetched_at timestamptz not null default now(),
  expires_at timestamptz not null,
  constraint weather_cache_city_check check (
    city in ('Toronto', 'Mississauga', 'Brampton', 'Vaughan', 'Oakville', 'Milton')
  ),
  constraint weather_cache_expiry_check check (expires_at > fetched_at)
);

comment on table public.weather_cache is
  'Server-managed cache of Open-Meteo 7-day hourly and daily forecasts per GTA city.';

create index if not exists idx_weather_cache_expires_at
  on public.weather_cache (expires_at);

-- 2. Saved property showings with booked forecast snapshot
create table if not exists public.saved_showings (
  id uuid primary key default gen_random_uuid(),
  property_address text not null,
  city text not null,
  showing_date date not null,
  time_slot text not null,
  agent_name text not null,
  booked_score smallint not null,
  booked_status text not null,
  booked_summary text not null,
  booked_temp_c numeric(5, 2),
  booked_precip_prob smallint,
  booked_precip_mm numeric(6, 2),
  booked_wind_kmh numeric(5, 2),
  booked_weather_code smallint,
  booked_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint saved_showings_address_len_check check (
    char_length(btrim(property_address)) between 3 and 200
  ),
  constraint saved_showings_agent_len_check check (
    char_length(btrim(agent_name)) between 2 and 100
  ),
  constraint saved_showings_city_check check (
    city in ('Toronto', 'Mississauga', 'Brampton', 'Vaughan', 'Oakville', 'Milton')
  ),
  constraint saved_showings_time_slot_check check (
    time_slot in ('10:00-12:00', '12:00-14:00', '14:00-16:00', '16:00-18:00')
  ),
  constraint saved_showings_booked_score_check check (
    booked_score between 0 and 100
  ),
  constraint saved_showings_booked_status_check check (
    booked_status in ('good', 'fair', 'poor')
  ),
  constraint saved_showings_booked_precip_prob_check check (
    booked_precip_prob is null or booked_precip_prob between 0 and 100
  )
);

comment on table public.saved_showings is
  'Planned real-estate showings with weather snapshot captured at booking time.';

-- Supports listing upcoming showings sorted chronologically
create index if not exists idx_saved_showings_date_slot
  on public.saved_showings (showing_date, time_slot, created_at desc);

-- Supports filtering showings by city and date
create index if not exists idx_saved_showings_city_date
  on public.saved_showings (city, showing_date);

-- 3. Row-Level Security & Least-Privilege Grants
-- All reads and writes go through Next.js server routes using SUPABASE_SERVICE_ROLE_KEY.
-- Enabling RLS and revoking direct anon/authenticated table access ensures browser
-- clients cannot bypass server-side validation or tamper with cached weather data.

alter table public.weather_cache enable row level security;
alter table public.saved_showings enable row level security;

revoke all on table public.weather_cache from anon, authenticated;
revoke all on table public.saved_showings from anon, authenticated;

grant all on table public.weather_cache to service_role;
grant all on table public.saved_showings to service_role;

-- Explicit deny-by-default policies (service_role bypasses RLS by design)
drop policy if exists "Deny direct client access to weather_cache" on public.weather_cache;
create policy "Deny direct client access to weather_cache"
  on public.weather_cache
  for all
  to anon, authenticated
  using (false)
  with check (false);

drop policy if exists "Deny direct client access to saved_showings" on public.saved_showings;
create policy "Deny direct client access to saved_showings"
  on public.saved_showings
  for all
  to anon, authenticated
  using (false)
  with check (false);
