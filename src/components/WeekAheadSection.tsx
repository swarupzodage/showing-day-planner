'use client';

import { useState } from 'react';
import { CalendarPlus, ChevronDown, ChevronUp, Droplets, Wind } from 'lucide-react';
import type { GtaCity } from '@/lib/cities';
import { formatTorontoDayLabel, type TimeSlotId } from '@/lib/time';
import type { DayForecastSummary } from '@/lib/types';
import { StatusBadge } from './StatusBadge';
import { WeatherIcon } from './WeatherIcon';

interface WeekAheadSectionProps {
  city: GtaCity;
  days: DayForecastSummary[];
  onBookSlot: (date: string, slotId: TimeSlotId) => void;
}

export function WeekAheadSection({
  city,
  days,
  onBookSlot,
}: WeekAheadSectionProps) {
  const [expandedDate, setExpandedDate] = useState<string | null>(
    days[0]?.date ?? null
  );

  return (
    <section
      id="week-ahead"
      aria-labelledby="week-ahead-heading"
      className="space-y-3"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2
            id="week-ahead-heading"
            className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl"
          >
            7-Day Forecast · {city}
          </h2>
          <p className="text-xs text-slate-500 sm:text-sm">
            Tap any day to inspect daytime showing windows (10 AM–6 PM ET).
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {days.map((day) => {
          const dayLabel = formatTorontoDayLabel(day.date);
          const isExpanded = expandedDate === day.date;

          return (
            <div
              key={day.date}
              className={`rounded-2xl border bg-white transition-shadow ${
                isExpanded
                  ? 'border-amber-300 shadow-sm md:col-span-2'
                  : 'border-stone-200 hover:border-stone-300'
              }`}
            >
              <button
                type="button"
                aria-expanded={isExpanded}
                onClick={() =>
                  setExpandedDate(isExpanded ? null : day.date)
                }
                className="flex w-full items-center justify-between gap-3 p-4 text-left"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-stone-50 border border-stone-100">
                    <WeatherIcon category={day.weatherCategory} className="h-6 w-6" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-900">
                        {dayLabel.primary}
                      </span>
                      {dayLabel.primary !== dayLabel.secondary && (
                        <span className="text-xs text-slate-500">
                          {dayLabel.secondary}
                        </span>
                      )}
                      <StatusBadge status={day.dayStatus} score={day.dayScore} size="sm" />
                    </div>
                    <p className="mt-0.5 truncate text-xs text-slate-600">
                      {day.weatherLabel}
                      {day.bestSlot
                        ? ` · Best: ${day.bestSlot.slotLabel}`
                        : ''}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-3">
                  <div className="text-right">
                    <div className="text-sm font-bold text-slate-900">
                      {Math.round(day.tempMaxC)}°{' '}
                      <span className="font-normal text-slate-400">
                        / {Math.round(day.tempMinC)}°C
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center justify-end gap-2 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-0.5">
                        <Droplets className="h-3 w-3 text-sky-500" aria-hidden="true" />
                        {day.precipProbMax}%
                      </span>
                      <span className="inline-flex items-center gap-0.5">
                        <Wind className="h-3 w-3 text-slate-400" aria-hidden="true" />
                        {day.windMaxKmh}
                      </span>
                    </div>
                  </div>
                  {isExpanded ? (
                    <ChevronUp className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  )}
                </div>
              </button>

              {isExpanded && (
                <div className="border-t border-stone-100 bg-stone-50/60 px-4 py-3.5">
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                    <span>
                      Daily precip: <strong>{day.precipSumMm} mm</strong> (max{' '}
                      {day.precipProbMax}% chance)
                    </span>
                    <span>
                      Peak wind: <strong>{day.windMaxKmh} km/h</strong>
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                    {day.slots.map((slot) => (
                      <div
                        key={slot.slotId}
                        className={`flex flex-col justify-between rounded-xl border bg-white p-3 ${
                          slot.isPast
                            ? 'border-stone-200 opacity-60'
                            : 'border-stone-200'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-slate-900">
                              {slot.slotLabel}
                            </span>
                            <StatusBadge
                              status={slot.status}
                              score={slot.score}
                              size="sm"
                            />
                          </div>
                          <p className="mt-1.5 text-xs leading-snug text-slate-700">
                            {slot.reason}
                          </p>
                        </div>

                        <div className="mt-3 flex items-center justify-between gap-2 border-t border-stone-100 pt-2">
                          <span className="text-[11px] text-slate-500">
                            {Math.round(slot.tempC)}°C · {slot.precipProb}% ·{' '}
                            {slot.windKmh} km/h
                          </span>
                          {slot.isPast ? (
                            <span className="text-[11px] font-medium text-slate-400">
                              Ended
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onBookSlot(slot.date, slot.slotId)}
                              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                            >
                              <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                              Book
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
