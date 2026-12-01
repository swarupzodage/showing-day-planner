import { Suspense } from 'react';
import { connection } from 'next/server';
import { ShowingPlannerClient } from '@/components/ShowingPlannerClient';
import { DEFAULT_CITY } from '@/lib/cities';
import { listUpcomingShowings } from '@/lib/showings-service';
import { getCityWeather } from '@/lib/weather-service';

async function PlannerContent() {
  await connection();

  const [weatherRes, showingsRes] = await Promise.all([
    getCityWeather(DEFAULT_CITY),
    listUpcomingShowings().catch((err) => ({
      configured: true,
      showings: [],
      warning:
        err instanceof Error
          ? err.message
          : 'Unable to load saved showings right now.',
    })),
  ]);

  return (
    <ShowingPlannerClient
      initialCity={DEFAULT_CITY}
      initialWeather={weatherRes.ok ? weatherRes.data : null}
      initialWeatherError={weatherRes.ok ? null : weatherRes.error}
      initialShowings={showingsRes.showings}
      initialShowingsConfigured={showingsRes.configured}
      initialShowingsWarning={showingsRes.warning}
    />
  );
}

function PlannerLoadingFallback() {
  return (
    <div className="min-h-screen bg-stone-50 px-4 py-6 sm:px-6">
      <div className="mx-auto max-w-5xl space-y-5">
        <div className="h-16 animate-pulse rounded-2xl border border-stone-200 bg-white" />
        <div className="h-32 animate-pulse rounded-2xl border border-stone-200 bg-white" />
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {[1, 2, 3, 4].map((item) => (
            <div
              key={item}
              className="h-24 animate-pulse rounded-2xl border border-stone-200 bg-white"
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<PlannerLoadingFallback />}>
      <PlannerContent />
    </Suspense>
  );
}
