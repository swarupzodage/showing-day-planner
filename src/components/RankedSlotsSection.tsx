'use client';

import { useState } from 'react';
import { Award, CalendarPlus, Droplets, Thermometer, Wind } from 'lucide-react';
import type { GtaCity } from '@/lib/cities';
import { formatTorontoDayLabel, type TimeSlotId } from '@/lib/time';
import type { ShowingStatus, SlotForecastEvaluation } from '@/lib/types';
import { StatusBadge } from './StatusBadge';
import { WeatherIcon } from './WeatherIcon';

interface RankedSlotsSectionProps {
  city: GtaCity;
  rankedSlots: SlotForecastEvaluation[];
  onBookSlot: (date: string, slotId: TimeSlotId) => void;
}

type FilterMode = 'all' | ShowingStatus;

export function RankedSlotsSection({
  city,
  rankedSlots,
  onBookSlot,
}: RankedSlotsSectionProps) {
  const [filter, setFilter] = useState<FilterMode>('all');
  const [showAll, setShowAll] = useState(false);

  const filteredSlots =
    filter === 'all'
      ? rankedSlots
      : rankedSlots.filter((slot) => slot.status === filter);

  const visibleSlots = showAll ? filteredSlots : filteredSlots.slice(0, 6);

  const counts = {
    all: rankedSlots.length,
    good: rankedSlots.filter((s) => s.status === 'good').length,
    fair: rankedSlots.filter((s) => s.status === 'fair').length,
    poor: rankedSlots.filter((s) => s.status === 'poor').length,
  };

  return (
    <section
      id="best-times"
      aria-labelledby="best-times-heading"
      className="space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
            <Award className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2
              id="best-times-heading"
              className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl"
            >
              Best Showing Windows · {city}
            </h2>
            <p className="text-xs text-slate-500 sm:text-sm">
              Upcoming daytime slots ranked best to worst in Toronto local time.
            </p>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Filter ranked showing slots"
          className="flex flex-wrap gap-1.5"
        >
          {(
            [
              { id: 'all', label: `All (${counts.all})` },
              { id: 'good', label: `Best (${counts.good})` },
              { id: 'fair', label: `Fair (${counts.fair})` },
              { id: 'poor', label: `Avoid (${counts.poor})` },
            ] as const
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setFilter(tab.id);
                  setShowAll(false);
                }}
                className={`min-h-[36px] rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-stone-200 bg-white text-slate-600 hover:bg-stone-50'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {visibleSlots.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-6 text-center text-sm text-slate-600">
          No upcoming daytime slots match this filter for the next 7 days.
        </div>
      ) : (
        <div className="space-y-2.5">
          {visibleSlots.map((slot) => {
            const overallRank = rankedSlots.indexOf(slot) + 1;
            const dayLabel = formatTorontoDayLabel(slot.date);
            const isTopPick = overallRank === 1 && slot.status === 'good';

            return (
              <article
                key={`${slot.date}-${slot.slotId}`}
                className={`flex flex-col gap-3 rounded-2xl border bg-white p-4 sm:flex-row sm:items-center sm:justify-between ${
                  isTopPick
                    ? 'border-amber-300 ring-1 ring-amber-200/70'
                    : 'border-stone-200'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold ${
                      overallRank <= 3
                        ? 'bg-amber-600 text-white'
                        : 'bg-stone-100 text-slate-700'
                    }`}
                  >
                    #{overallRank}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-900">
                        {dayLabel.primary}
                        {dayLabel.primary !== dayLabel.secondary
                          ? ` (${dayLabel.secondary})`
                          : ''}{' '}
                        · {slot.slotLabel}
                      </span>
                      <StatusBadge status={slot.status} score={slot.score} size="sm" />
                      {isTopPick && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                          Top Pick
                        </span>
                      )}
                    </div>
                    <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-700">
                      <WeatherIcon
                        category={slot.weatherCategory}
                        className="h-4 w-4 shrink-0"
                      />
                      <span>{slot.reason}</span>
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Thermometer className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                        {Math.round(slot.tempC)}°C
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Droplets className="h-3.5 w-3.5 text-sky-500" aria-hidden="true" />
                        {slot.precipProb}% ({slot.precipMm} mm)
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Wind className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                        {slot.windKmh} km/h
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onBookSlot(slot.date, slot.slotId)}
                  className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-900 transition-colors hover:bg-amber-100"
                >
                  <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                  Book this slot
                </button>
              </article>
            );
          })}
        </div>
      )}

      {filteredSlots.length > 6 && (
        <div className="pt-1 text-center">
          <button
            type="button"
            onClick={() => setShowAll((prev) => !prev)}
            className="min-h-[40px] rounded-xl border border-stone-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-stone-50"
          >
            {showAll
              ? 'Show top 6 slots'
              : `Show all ${filteredSlots.length} slots`}
          </button>
        </div>
      )}
    </section>
  );
}
