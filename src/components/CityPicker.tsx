'use client';

import { MapPin } from 'lucide-react';
import { CITY_CONFIGS, GTA_CITIES, type GtaCity } from '@/lib/cities';

interface CityPickerProps {
  selectedCity: GtaCity;
  onSelectCity: (city: GtaCity) => void;
  disabled?: boolean;
}

export function CityPicker({
  selectedCity,
  onSelectCity,
  disabled = false,
}: CityPickerProps) {
  const activeConfig = CITY_CONFIGS[selectedCity];

  return (
    <section
      aria-label="Select GTA City"
      className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs sm:p-5"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
            <MapPin className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              GTA Market Area
            </h2>
            <p className="text-xs text-slate-500">
              {activeConfig.region} · {activeConfig.latitude.toFixed(2)}°N,{' '}
              {Math.abs(activeConfig.longitude).toFixed(2)}°W
            </p>
          </div>
        </div>
        <span className="rounded-full bg-stone-100 px-2.5 py-1 text-xs font-medium text-slate-600">
          America/Toronto (ET)
        </span>
      </div>

      <div
        role="radiogroup"
        aria-label="Greater Toronto Area Cities"
        className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6"
      >
        {GTA_CITIES.map((city) => {
          const isSelected = city === selectedCity;
          return (
            <button
              key={city}
              type="button"
              role="radio"
              aria-checked={isSelected}
              disabled={disabled}
              onClick={() => onSelectCity(city)}
              className={`min-h-[44px] rounded-xl border px-3 py-2 text-sm font-semibold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600 disabled:cursor-not-allowed disabled:opacity-60 ${
                isSelected
                  ? 'border-amber-600 bg-amber-600 text-white shadow-xs'
                  : 'border-stone-200 bg-stone-50 text-slate-700 hover:border-amber-300 hover:bg-amber-50/60'
              }`}
            >
              {city}
            </button>
          );
        })}
      </div>
    </section>
  );
}
