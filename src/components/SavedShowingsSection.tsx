'use client';

import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  BookmarkCheck,
  Calendar,
  CheckCircle2,
  Loader2,
  MapPin,
  Trash2,
  User,
} from 'lucide-react';
import { GTA_CITIES, type GtaCity } from '@/lib/cities';
import {
  TIME_SLOTS,
  formatTorontoDayLabel,
  formatTorontoTimestamp,
  type TimeSlotId,
} from '@/lib/time';
import type { SavedShowingWithForecast } from '@/lib/types';
import { StatusBadge } from './StatusBadge';

export interface BookingFormValues {
  propertyAddress: string;
  city: GtaCity;
  date: string;
  timeSlot: TimeSlotId;
  agentName: string;
}

interface SavedShowingsSectionProps {
  showings: SavedShowingWithForecast[];
  configured: boolean;
  loading: boolean;
  loadError: string | null;
  warning: string | null;
  formValues: BookingFormValues;
  availableDates: string[];
  onFormChange: (next: BookingFormValues) => void;
  onCreateShowing: (values: BookingFormValues) => Promise<{ ok: boolean; error?: string }>;
  onDeleteShowing: (id: string) => Promise<void>;
  onRetryLoad: () => void;
}

export function SavedShowingsSection({
  showings,
  configured,
  loading,
  loadError,
  warning,
  formValues,
  availableDates,
  onFormChange,
  onCreateShowing,
  onDeleteShowing,
  onRetryLoad,
}: SavedShowingsSectionProps) {
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const badCount = showings.filter((s) => s.weatherChange.hasTurnedBad).length;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitError(null);
    setSubmitSuccess(null);

    if (formValues.propertyAddress.trim().length < 3) {
      setSubmitError('Please enter a full property address.');
      return;
    }
    if (formValues.agentName.trim().length < 2) {
      setSubmitError('Please enter the agent name.');
      return;
    }

    setSubmitting(true);
    const result = await onCreateShowing(formValues);
    setSubmitting(false);

    if (result.ok) {
      setSubmitSuccess(
        `Saved showing at ${formValues.propertyAddress.trim()} (${formValues.city}).`
      );
      onFormChange({
        ...formValues,
        propertyAddress: '',
      });
    } else {
      setSubmitError(result.error ?? 'Could not save showing.');
    }
  }

  async function handleDelete(id: string) {
    setDeletingId(id);
    try {
      await onDeleteShowing(id);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section
      id="saved-showings"
      aria-labelledby="saved-showings-heading"
      className="space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
            <BookmarkCheck className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2
              id="saved-showings-heading"
              className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl"
            >
              Saved Upcoming Showings
            </h2>
            <p className="text-xs text-slate-500 sm:text-sm">
              Compares weather at booking time against the latest forecast.
            </p>
          </div>
        </div>

        {badCount > 0 && (
          <div className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-800">
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
            {badCount} {badCount === 1 ? 'showing' : 'showings'} worsened
          </div>
        )}
      </div>

      {/* Book / Save Showing Form */}
      <form
        id="save-showing-form"
        onSubmit={handleSubmit}
        className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs sm:p-5"
      >
        <h3 className="text-sm font-bold text-slate-900">
          Plan &amp; Save a Showing
        </h3>
        <p className="mt-0.5 text-xs text-slate-500">
          We snapshot the current slot forecast so you get alerted if weather turns bad.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="sm:col-span-2 lg:col-span-2">
            <label
              htmlFor="property_address"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Property Address
            </label>
            <input
              id="property_address"
              name="property_address"
              type="text"
              required
              minLength={3}
              maxLength={200}
              placeholder="e.g., 142 Maple Grove Ave"
              value={formValues.propertyAddress}
              onChange={(e) =>
                onFormChange({ ...formValues, propertyAddress: e.target.value })
              }
              className="min-h-[44px] w-full rounded-xl border border-stone-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-600 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="showing_city"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              City
            </label>
            <select
              id="showing_city"
              name="city"
              value={formValues.city}
              onChange={(e) =>
                onFormChange({
                  ...formValues,
                  city: e.target.value as GtaCity,
                })
              }
              className="min-h-[44px] w-full rounded-xl border border-stone-300 bg-white px-3 text-sm text-slate-900 focus:border-amber-600 focus:outline-none"
            >
              {GTA_CITIES.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="showing_date"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Date (ET)
            </label>
            {availableDates.length > 0 ? (
              <select
                id="showing_date"
                name="date"
                value={
                  availableDates.includes(formValues.date)
                    ? formValues.date
                    : availableDates[0]
                }
                onChange={(e) =>
                  onFormChange({ ...formValues, date: e.target.value })
                }
                className="min-h-[44px] w-full rounded-xl border border-stone-300 bg-white px-3 text-sm text-slate-900 focus:border-amber-600 focus:outline-none"
              >
                {availableDates.map((d) => {
                  const lbl = formatTorontoDayLabel(d);
                  return (
                    <option key={d} value={d}>
                      {lbl.primary}
                      {lbl.primary !== lbl.secondary ? ` (${lbl.secondary})` : ''}
                    </option>
                  );
                })}
              </select>
            ) : (
              <input
                id="showing_date"
                name="date"
                type="date"
                required
                value={formValues.date}
                onChange={(e) =>
                  onFormChange({ ...formValues, date: e.target.value })
                }
                className="min-h-[44px] w-full rounded-xl border border-stone-300 bg-white px-3 text-sm text-slate-900 focus:border-amber-600 focus:outline-none"
              />
            )}
          </div>

          <div>
            <label
              htmlFor="showing_slot"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Time Slot (ET)
            </label>
            <select
              id="showing_slot"
              name="time_slot"
              value={formValues.timeSlot}
              onChange={(e) =>
                onFormChange({
                  ...formValues,
                  timeSlot: e.target.value as TimeSlotId,
                })
              }
              className="min-h-[44px] w-full rounded-xl border border-stone-300 bg-white px-3 text-sm text-slate-900 focus:border-amber-600 focus:outline-none"
            >
              {TIME_SLOTS.map((slot) => (
                <option key={slot.id} value={slot.id}>
                  {slot.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label
              htmlFor="agent_name"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Agent Name
            </label>
            <input
              id="agent_name"
              name="agent_name"
              type="text"
              required
              minLength={2}
              maxLength={100}
              placeholder="e.g., Jordan Patel"
              value={formValues.agentName}
              onChange={(e) =>
                onFormChange({ ...formValues, agentName: e.target.value })
              }
              className="min-h-[44px] w-full rounded-xl border border-stone-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-600 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || !configured}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-amber-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Saving…
              </>
            ) : (
              <>
                <BookmarkCheck className="h-4 w-4" aria-hidden="true" />
                Save Showing
              </>
            )}
          </button>
        </div>

        {submitError && (
          <p
            role="alert"
            className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800"
          >
            {submitError}
          </p>
        )}

        {submitSuccess && (
          <p
            role="status"
            className="mt-3 flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            {submitSuccess}
          </p>
        )}
      </form>

      {/* Warning banner (Supabase unconfigured or partial weather warning) */}
      {warning && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
          {warning}
        </div>
      )}

      {/* List States */}
      {loading ? (
        <div className="space-y-3" aria-busy="true">
          {[1, 2].map((item) => (
            <div
              key={item}
              className="h-28 animate-pulse rounded-2xl border border-stone-200 bg-white p-4"
            />
          ))}
        </div>
      ) : loadError ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-900">
          <p className="font-semibold">Could not load saved showings</p>
          <p className="mt-1 text-xs text-rose-800">{loadError}</p>
          <button
            type="button"
            onClick={onRetryLoad}
            className="mt-3 min-h-[38px] rounded-xl bg-rose-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-rose-800"
          >
            Retry
          </button>
        </div>
      ) : !configured ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-6 text-center">
          <p className="text-sm font-semibold text-slate-800">
            Database connection needed to save showings
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Run <code className="rounded bg-stone-100 px-1 py-0.5">supabase/migrations/001_init.sql</code> in Supabase and add{' '}
            <code className="rounded bg-stone-100 px-1 py-0.5">SUPABASE_URL</code> +{' '}
            <code className="rounded bg-stone-100 px-1 py-0.5">SUPABASE_SERVICE_ROLE_KEY</code> to{' '}
            <code className="rounded bg-stone-100 px-1 py-0.5">.env.local</code>.
          </p>
        </div>
      ) : showings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-6 text-center">
          <p className="text-sm font-semibold text-slate-800">
            No upcoming showings saved yet
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Pick a top-ranked slot above or fill out the form to track weather changes before your showing.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {showings.map((showing) => {
            const dayLabel = formatTorontoDayLabel(showing.date);
            const isAlert = showing.weatherChange.hasTurnedBad;
            const isWatch = showing.weatherChange.severity === 'watch';

            return (
              <article
                key={showing.id}
                className={`rounded-2xl border bg-white p-4 shadow-xs ${
                  isAlert
                    ? 'border-rose-300 ring-1 ring-rose-200'
                    : isWatch
                      ? 'border-amber-300'
                      : 'border-stone-200'
                }`}
              >
                {isAlert && (
                  <div className="mb-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900">
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
                      aria-hidden="true"
                    />
                    <div>
                      <span className="font-bold">
                        {showing.weatherChange.headline}:
                      </span>{' '}
                      {showing.weatherChange.detail}
                    </div>
                  </div>
                )}

                {!isAlert && isWatch && (
                  <div className="mb-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
                      aria-hidden="true"
                    />
                    <div>
                      <span className="font-bold">
                        {showing.weatherChange.headline}:
                      </span>{' '}
                      {showing.weatherChange.detail}
                    </div>
                  </div>
                )}

                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-1">
                    <h3 className="text-base font-bold text-slate-900">
                      {showing.propertyAddress}
                    </h3>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                        {showing.city}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                        {dayLabel.primary}
                        {dayLabel.primary !== dayLabel.secondary
                          ? ` (${dayLabel.secondary})`
                          : ''}{' '}
                        · {showing.timeSlotLabel}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <User className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                        {showing.agentName}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={deletingId === showing.id}
                    onClick={() => handleDelete(showing.id)}
                    aria-label={`Remove showing at ${showing.propertyAddress}`}
                    className="inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 self-start rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
                  >
                    {deletingId === showing.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    Remove
                  </button>
                </div>

                {/* Booked vs Current comparison */}
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div className="rounded-xl border border-stone-100 bg-stone-50 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        When Booked ({formatTorontoTimestamp(showing.bookedAt)})
                      </span>
                      <StatusBadge
                        status={showing.bookedSnapshot.status}
                        score={showing.bookedSnapshot.score}
                        size="sm"
                      />
                    </div>
                    <p className="mt-1.5 text-xs text-slate-700">
                      {showing.bookedSnapshot.summary}
                    </p>
                  </div>

                  <div
                    className={`rounded-xl border p-3 ${
                      isAlert
                        ? 'border-rose-200 bg-rose-50/50'
                        : 'border-stone-100 bg-stone-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        Current Forecast
                      </span>
                      {showing.currentForecast ? (
                        <StatusBadge
                          status={showing.currentForecast.status}
                          score={showing.currentForecast.score}
                          size="sm"
                        />
                      ) : (
                        <span className="text-xs font-medium text-slate-400">
                          Unavailable
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 text-xs text-slate-700">
                      {showing.currentForecast
                        ? showing.currentForecast.reason
                        : showing.forecastNote ?? 'Forecast outside 7-day range.'}
                    </p>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
