'use client';

import { useState } from 'react';
import {
  AlertCircle,
  CloudOff,
  Compass,
  RefreshCw,
} from 'lucide-react';
import { DEFAULT_CITY, type GtaCity } from '@/lib/cities';
import { formatTorontoTimestamp, type TimeSlotId } from '@/lib/time';
import type { CityWeatherResponse, SavedShowingWithForecast } from '@/lib/types';
import { CityPicker } from './CityPicker';
import { RankedSlotsSection } from './RankedSlotsSection';
import {
  SavedShowingsSection,
  type BookingFormValues,
} from './SavedShowingsSection';
import { WeekAheadSection } from './WeekAheadSection';

interface ShowingPlannerClientProps {
  initialCity: GtaCity;
  initialWeather: CityWeatherResponse | null;
  initialWeatherError: string | null;
  initialShowings: SavedShowingWithForecast[];
  initialShowingsConfigured: boolean;
  initialShowingsWarning: string | null;
}

export function ShowingPlannerClient({
  initialCity,
  initialWeather,
  initialWeatherError,
  initialShowings,
  initialShowingsConfigured,
  initialShowingsWarning,
}: ShowingPlannerClientProps) {
  const [selectedCity, setSelectedCity] = useState<GtaCity>(initialCity);
  const [weather, setWeather] = useState<CityWeatherResponse | null>(initialWeather);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(initialWeatherError);

  const [showings, setShowings] =
    useState<SavedShowingWithForecast[]>(initialShowings);
  const [showingsConfigured, setShowingsConfigured] = useState(
    initialShowingsConfigured
  );
  const [showingsLoading, setShowingsLoading] = useState(false);
  const [showingsError, setShowingsError] = useState<string | null>(null);
  const [showingsWarning, setShowingsWarning] = useState<string | null>(
    initialShowingsWarning
  );

  const firstGoodOrAvailableSlot =
    initialWeather?.rankedSlots[0] ?? initialWeather?.days[0]?.slots[0] ?? null;

  const [formValues, setFormValues] = useState<BookingFormValues>({
    propertyAddress: '',
    city: initialCity ?? DEFAULT_CITY,
    date:
      firstGoodOrAvailableSlot?.date ??
      initialWeather?.days[0]?.date ??
      '',
    timeSlot: firstGoodOrAvailableSlot?.slotId ?? '10:00-12:00',
    agentName: '',
  });

  const badShowingsCount = showings.filter(
    (s) => s.weatherChange.hasTurnedBad
  ).length;

  async function loadCityWeather(city: GtaCity, forceRefresh = false) {
    setSelectedCity(city);
    setWeatherLoading(true);
    setWeatherError(null);

    try {
      const url = `/api/weather?city=${encodeURIComponent(city)}${
        forceRefresh ? '&refresh=true' : ''
      }`;
      const res = await fetch(url, { cache: 'no-store' });
      const body = await res.json();

      if (!res.ok) {
        setWeatherError(
          body?.error ?? `Could not load weather for ${city}. Please try again.`
        );
        return;
      }

      const data = body as CityWeatherResponse;
      setWeather(data);
      setFormValues((prev) => ({
        ...prev,
        city,
        date:
          data.days.some((d) => d.date === prev.date)
            ? prev.date
            : data.rankedSlots[0]?.date ?? data.days[0]?.date ?? prev.date,
      }));
    } catch {
      setWeatherError(
        `Network error while loading ${city} forecast. Please check your connection and retry.`
      );
    } finally {
      setWeatherLoading(false);
    }
  }

  async function reloadShowings() {
    setShowingsLoading(true);
    setShowingsError(null);

    try {
      const res = await fetch('/api/showings', { cache: 'no-store' });
      const body = await res.json();

      if (!res.ok) {
        setShowingsError(body?.error ?? 'Could not refresh saved showings.');
        return;
      }

      setShowingsConfigured(Boolean(body.configured));
      setShowings(body.showings ?? []);
      setShowingsWarning(body.warning ?? null);
    } catch {
      setShowingsError('Network error while loading saved showings.');
    } finally {
      setShowingsLoading(false);
    }
  }

  function handleBookSlot(date: string, slotId: TimeSlotId) {
    setFormValues((prev) => ({
      ...prev,
      city: selectedCity,
      date,
      timeSlot: slotId,
    }));

    const formEl = document.getElementById('save-showing-form');
    if (formEl) {
      formEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const addressInput = document.getElementById('property_address');
      if (addressInput instanceof HTMLInputElement) {
        setTimeout(() => addressInput.focus(), 300);
      }
    }
  }

  async function handleCreateShowing(
    values: BookingFormValues
  ): Promise<{ ok: boolean; error?: string }> {
    try {
      const res = await fetch('/api/showings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          property_address: values.propertyAddress,
          city: values.city,
          date: values.date,
          time_slot: values.timeSlot,
          agent_name: values.agentName,
        }),
      });
      const body = await res.json();

      if (!res.ok) {
        return {
          ok: false,
          error: body?.error ?? 'Unable to save showing.',
        };
      }

      await reloadShowings();
      return { ok: true };
    } catch {
      return {
        ok: false,
        error: 'Network error while saving showing. Please try again.',
      };
    }
  }

  async function handleDeleteShowing(id: string) {
    const res = await fetch(`/api/showings/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      setShowings((prev) => prev.filter((item) => item.id !== id));
    } else {
      await reloadShowings();
    }
  }

  const availableDates = weather?.days.map((d) => d.date) ?? [];

  return (
    <div className="min-h-screen bg-stone-50 pb-24 text-slate-900 sm:pb-12">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-stone-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-600 text-white shadow-xs">
              <Compass className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                Showing Day Planner
              </h1>
              <p className="text-[11px] font-medium text-slate-500 sm:text-xs">
                GTA Realtor Weather &amp; Slot Advisor
              </p>
            </div>
          </div>

          <nav
            aria-label="Quick sections"
            className="hidden items-center gap-2 sm:flex"
          >
            <a
              href="#week-ahead"
              className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-stone-100 hover:text-slate-900"
            >
              7-Day Forecast
            </a>
            <a
              href="#best-times"
              className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-stone-100 hover:text-slate-900"
            >
              Best Times
            </a>
            <a
              href="#saved-showings"
              className="inline-flex items-center gap-1.5 rounded-lg bg-stone-100 px-3 py-1.5 text-xs font-semibold text-slate-900 hover:bg-stone-200"
            >
              Saved ({showings.length})
              {badShowingsCount > 0 && (
                <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                  {badShowingsCount}
                </span>
              )}
            </a>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 pt-5 sm:space-y-8 sm:px-6 sm:pt-7">
        {/* 1. City Picker */}
        <CityPicker
          selectedCity={selectedCity}
          onSelectCity={(city) => loadCityWeather(city, false)}
          disabled={weatherLoading}
        />

        {/* Forecast source / cache / fallback bar */}
        {weather && !weatherError && (
          <div
            className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-2.5 text-xs ${
              weather.meta.isStale || weather.meta.warning
                ? 'border-amber-200 bg-amber-50 text-amber-900'
                : 'border-stone-200 bg-white text-slate-600'
            }`}
          >
            <div className="flex items-center gap-2">
              {(weather.meta.isStale || weather.meta.warning) && (
                <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
              )}
              <span>
                {weather.meta.warning ? (
                  weather.meta.warning
                ) : (
                  <>
                    <strong>{weather.city}</strong> forecast updated{' '}
                    {formatTorontoTimestamp(weather.meta.fetchedAt)} ET (
                    {weather.meta.source === 'cache'
                      ? 'from Supabase cache'
                      : 'live Open-Meteo'}
                    )
                  </>
                )}
              </span>
            </div>

            <button
              type="button"
              disabled={weatherLoading}
              onClick={() => loadCityWeather(selectedCity, true)}
              className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-stone-50 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${weatherLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              Refresh
            </button>
          </div>
        )}

        {/* Loading skeleton */}
        {weatherLoading && (
          <div className="space-y-4" aria-busy="true" aria-label="Loading forecast">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {[1, 2, 3, 4].map((idx) => (
                <div
                  key={idx}
                  className="h-24 animate-pulse rounded-2xl border border-stone-200 bg-white p-4"
                />
              ))}
            </div>
          </div>
        )}

        {/* Friendly weather error fallback */}
        {!weatherLoading && weatherError && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-rose-900"
          >
            <div className="flex items-start gap-3">
              <CloudOff className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" aria-hidden="true" />
              <div>
                <h2 className="text-sm font-bold">
                  Weather forecast temporarily unavailable for {selectedCity}
                </h2>
                <p className="mt-1 text-xs text-rose-800">{weatherError}</p>
                <button
                  type="button"
                  onClick={() => loadCityWeather(selectedCity, true)}
                  className="mt-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-rose-700 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-800"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  Try again
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 2. Week-Ahead View & 3. Ranked Showing Recommendations */}
        {!weatherLoading && weather && (
          <>
            <WeekAheadSection
              city={weather.city}
              days={weather.days}
              onBookSlot={handleBookSlot}
            />

            <RankedSlotsSection
              city={weather.city}
              rankedSlots={weather.rankedSlots}
              onBookSlot={handleBookSlot}
            />
          </>
        )}

        {/* 4. Saved Showings */}
        <SavedShowingsSection
          showings={showings}
          configured={showingsConfigured}
          loading={showingsLoading}
          loadError={showingsError}
          warning={showingsWarning}
          formValues={formValues}
          availableDates={availableDates}
          onFormChange={setFormValues}
          onCreateShowing={handleCreateShowing}
          onDeleteShowing={handleDeleteShowing}
          onRetryLoad={reloadShowings}
        />
      </main>

      {/* Mobile Bottom Jump Bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-stone-200 bg-white/95 px-4 py-2 backdrop-blur-xs sm:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-3 gap-2">
          <a
            href="#week-ahead"
            className="flex min-h-[42px] items-center justify-center rounded-xl bg-stone-100 text-xs font-semibold text-slate-800"
          >
            7-Day
          </a>
          <a
            href="#best-times"
            className="flex min-h-[42px] items-center justify-center rounded-xl bg-stone-100 text-xs font-semibold text-slate-800"
          >
            Best Times
          </a>
          <a
            href="#saved-showings"
            className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-amber-600 text-xs font-semibold text-white"
          >
            Saved ({showings.length})
            {badShowingsCount > 0 && (
              <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                {badShowingsCount}
              </span>
            )}
          </a>
        </div>
      </nav>
    </div>
  );
}
