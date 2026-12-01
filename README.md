# Showing Day Planner (GTA Real Estate Weather Advisor)

A mobile-first Next.js (App Router) + TypeScript + Supabase PostgreSQL web application that helps Greater Toronto Area realtors plan property showings and open houses using the free [Open-Meteo Forecast API](https://open-meteo.com/).

---

## 1. Local Setup & Running Tests

### Prerequisites
- Node.js 20+ and npm
- A free [Supabase](https://supabase.com/) project

### Setup
1. Install dependencies:
   ```bash
   npm install
   ```
2. Apply the database schema in Supabase:
   - Open your Supabase project → **SQL Editor**, paste the contents of `supabase/migrations/001_init.sql` (or `schema.sql`), and run it.
3. Configure environment variables:
   ```bash
   cp .env.example .env.local
   ```
   Fill in `.env.local` (server-only, never committed to git):
   - `SUPABASE_URL`: Your Supabase Project URL
   - `SUPABASE_SERVICE_ROLE_KEY`: Your Supabase `service_role` / secret key (never prefixed with `NEXT_PUBLIC_`)
   - `WEATHER_CACHE_TTL_MINUTES`: Optional cache TTL in minutes (default `45`)
4. Start the development server:
   ```bash
   npm run dev
   ```
   Visit [http://localhost:3000](http://localhost:3000).
5. Run automated tests, lint, and production build:
   ```bash
   npm test
   npm run lint
   npm run build
   ```

---

## 2. Showing Slot Rules & Weather-Change Flagging

Each day is evaluated across four daytime showing windows in `America/Toronto` local time:
`10 AM–12 PM`, `12–2 PM`, `2–4 PM`, and `4–6 PM`.

### How a 2-Hour Slot Is Scored (`0–100`)
Implemented in `src/lib/showing-scoring.ts`:
- **Base score:** `100`
- **Precipitation & severe weather (highest weight):** Heavy rain/snow, freezing rain, and thunderstorms subtract `55` points; moderate rain/snow subtracts `34`; light rain/drizzle/snow subtracts `22`; fog subtracts `12` (`20` if freezing fog). Additional penalties apply for precipitation probability (`-8` at ≥25%, `-16` at ≥45%, `-26` at ≥70%) and total precipitation volume (`-3` to `-16` for ≥0.1–3.0 mm). Wet walkways, umbrellas, and dark skies hurt curb appeal and showing safety.
- **Temperature comfort (GTA sweet spot `8°C–24°C`):** Sub-zero cold (`-14` to `-24` below `-10°C`) introduces icy-walkway risk; chilly (`0–7°C`, `-6`) or hot (`25–30°C`, `-6`; `>30°C`, `-15`) reduces client comfort during exterior walkthroughs.
- **Wind speed:** Gusts affect signage, doors, and outdoor inspection comfort (`-4` at 20–29 km/h, `-12` at 30–44 km/h, `-22` at ≥45 km/h).

### Status Thresholds
- **Good (`≥ 75`, precip probability `< 30%`, `< 0.2 mm` precip, no precipitation code):** Ideal showing window (e.g., *"Dry and 12°C, light wind"*).
- **Fair (`45–74` or `30–64%` borderline shower risk):** Workable with minor prep (umbrellas/coats).
- **Poor (`< 45`, precip probability `≥ 65%`, or severe/freezing conditions):** Recommend rescheduling.

### Saved Showing Weather-Change Flagging
When an agent saves a showing, the app snapshots `booked_score`, `booked_status`, and `booked_summary`. On subsequent loads, `evaluateShowingWeatherChange()` compares the booking snapshot against the latest forecast for that `(city, date, time_slot)` and flags a **Weather Alert (`hasTurnedBad = true`)** when:
1. Status drops from `good` or `fair` to `poor`,
2. An already `poor` forecast worsens by `≥ 15` points,
3. A `good` forecast drops to `fair` alongside a `≥ 20`-point drop or new precipitation risk (`≥ 45%` or precipitation code), or
4. Any score drops by `≥ 25` points into wet/severe conditions (`≥ 50%` precip probability, `≥ 0.5 mm`, or severe weather).

---

## 3. Caching Strategy & Open-Meteo Call Frequency

- **Supabase `weather_cache` table:** Stores one JSONB forecast row per supported GTA city (`Toronto`, `Mississauga`, `Brampton`, `Vaughan`, `Oakville`, `Milton`) with `fetched_at` and `expires_at` (`fetched_at + 45 minutes` by default).
- **Call frequency:** Normal page loads and city switches read from `weather_cache` when `expires_at > now()`, making **zero Open-Meteo calls** during the 45-minute TTL window. At most 1 Open-Meteo call per city happens every 45 minutes (or when the agent clicks **Refresh**).
- **Graceful fallback:** Open-Meteo requests time out at `6.5s`. If Open-Meteo is slow, down, or blocked, `getCityWeather()` falls back to the stale `weather_cache` row and shows a non-blocking banner with the cached timestamp. If neither Open-Meteo nor cache is available, the UI renders a friendly retry card while keeping Saved Showings operational.

---

## 4. Toronto Time (`America/Toronto`) Handling

- Open-Meteo is queried with `timezone=America%2FToronto`, so hourly timestamps (`YYYY-MM-DDTHH:00`) align directly with Eastern Time (automatically handling EST/EDT transitions).
- `src/lib/time.ts` uses `Intl.DateTimeFormat` with `timeZone: 'America/Toronto'` for determining "Today", "Tomorrow", upcoming vs. past saved showings, and filtering out daytime slots that have already ended—ensuring consistent behaviour regardless of whether the Next.js server runs in UTC (Vercel) or another developer timezone.

---

## 5. Assumptions, Tradeoffs & Future Improvements

- **Assumptions:** Single-team brokerage usage without per-user login (all reads/writes pass through Next.js Route Handlers using server-only `SUPABASE_SERVICE_ROLE_KEY`, while RLS + `REVOKE ALL` block direct browser access to Supabase tables). Forecasts cover Open-Meteo's 7-day horizon.
- **Skipped / Future Improvements:**
  - Realtor authentication (Supabase Auth) with per-agent/brokerage RLS policies
  - Automated background cron + email/SMS alerts when a booked showing turns bad
  - Reschedule/edit button on saved showings and `.ics` calendar export
  - Hourly precipitation radar or UV/sunset daylight indicators for winter 4–6 PM showings

---

## 6. AI Tools Used & Mistakes Caught

I used the **Antigravity** coding agent to accelerate Next.js App Router scaffolding, SQL schema drafting, TypeScript scoring/flagging modules, Tailwind UI components, and Vitest unit tests, while personally reviewing every module, testing live Supabase caching/RLS behavior, verifying error and fallback states, and auditing Git for secrets.

Mistakes caught and fixed during review:
1. **`.gitignore` hiding `.env.example`:** `create-next-app` generates a `.env*` rule that ignored `.env.example` alongside `.env.local`; I added `!.env.example` so the template commits cleanly while `.env.local` stays untracked.
2. **Server-only Supabase keys & RLS:** Rather than exposing Supabase credentials via `NEXT_PUBLIC_*` with permissive `anon` policies, I kept `SUPABASE_SERVICE_ROLE_KEY` strictly server-side behind Next.js Route Handlers and verified via live test queries that `anon`/`publishable` access is denied by `REVOKE ALL` and RLS policies.
3. **Next.js 16 `cacheComponents` compatibility:** `create-next-app` enabled `cacheComponents: true` in `next.config.ts`, which rejects legacy `export const dynamic = 'force-dynamic'`; I migrated dynamic routes and pages to `<Suspense>` and `connection()` so `next build` succeeds cleanly.
4. **Scoring boundary edge case:** Automated tests caught that a `35%` shower-chance slot with `0.2 mm` rain scored `89` and still classified as `good` under a `< 40%` rule; I tightened `good` to require `< 30%` precipitation probability and `< 0.2 mm` rainfall.
5. **Vitest / `@types/node` peer conflict:** `create-next-app` installed `@types/node@^20` while Vitest 5 required `>=22 || >=24`; I aligned `@types/node` to `^24` and switched `vitest.config.mts` to `import.meta.dirname`.
