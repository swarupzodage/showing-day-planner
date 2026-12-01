import { getCityConfig, type GtaCity } from './cities';
import { fetchOpenMeteoForecast, isValidOpenMeteoPayload } from './open-meteo';
import { analyzeWeekForecast } from './showing-scoring';
import { getSupabaseAdminClient } from './supabase/server';
import { TORONTO_TIMEZONE, formatTorontoTimestamp } from './time';
import type { CityWeatherResponse, OpenMeteoForecastPayload } from './types';

interface WeatherCacheRow {
  city: string;
  latitude: number;
  longitude: number;
  payload: unknown;
  fetched_at: string;
  expires_at: string;
}

export type CityWeatherResult =
  | { ok: true; data: CityWeatherResponse }
  | { ok: false; error: string };

export function getWeatherCacheTtlMinutes(): number {
  const parsed = Number.parseInt(process.env.WEATHER_CACHE_TTL_MINUTES ?? '45', 10);
  if (Number.isNaN(parsed)) return 45;
  return Math.min(240, Math.max(5, parsed));
}

function buildCityWeatherResponse(
  city: GtaCity,
  payload: OpenMeteoForecastPayload,
  meta: CityWeatherResponse['meta'],
  now: Date = new Date()
): CityWeatherResponse {
  const config = getCityConfig(city);
  const { days, rankedSlots } = analyzeWeekForecast(payload, now);

  return {
    city,
    region: config.region,
    coordinates: {
      latitude: config.latitude,
      longitude: config.longitude,
    },
    timezone: TORONTO_TIMEZONE,
    days,
    rankedSlots,
    meta,
  };
}

/**
 * Loads a city's 7-day forecast using a Supabase-backed TTL cache (default 45 min).
 * Falls back gracefully to stale cached data if Open-Meteo is slow or fails.
 */
export async function getCityWeather(
  city: GtaCity,
  options: { forceRefresh?: boolean; now?: Date } = {}
): Promise<CityWeatherResult> {
  const now = options.now ?? new Date();
  const forceRefresh = options.forceRefresh ?? false;
  const supabase = getSupabaseAdminClient();
  const config = getCityConfig(city);

  let staleRow: WeatherCacheRow | null = null;
  let cacheReadWarning: string | null = null;

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('weather_cache')
        .select('city, latitude, longitude, payload, fetched_at, expires_at')
        .eq('city', city)
        .maybeSingle<WeatherCacheRow>();

      if (error) {
        cacheReadWarning = 'Weather cache is temporarily unavailable; using direct forecast.';
      } else if (data && isValidOpenMeteoPayload(data.payload)) {
        const expiresMs = new Date(data.expires_at).getTime();
        if (!forceRefresh && expiresMs > now.getTime()) {
          return {
            ok: true,
            data: buildCityWeatherResponse(
              city,
              data.payload,
              {
                source: 'cache',
                isStale: false,
                fetchedAt: data.fetched_at,
                expiresAt: data.expires_at,
                warning: null,
              },
              now
            ),
          };
        }
        staleRow = data;
      }
    } catch {
      cacheReadWarning = 'Weather cache could not be reached; using direct forecast.';
    }
  } else {
    cacheReadWarning =
      'Supabase cache is not configured yet; showing live Open-Meteo data.';
  }

  // Cache miss, expired, or forceRefresh requested -> fetch Open-Meteo
  try {
    const livePayload = await fetchOpenMeteoForecast(city);
    const ttlMs = getWeatherCacheTtlMinutes() * 60 * 1000;
    const fetchedAt = now.toISOString();
    const expiresAt = new Date(now.getTime() + ttlMs).toISOString();

    let source: CityWeatherResponse['meta']['source'] = 'live-no-cache';
    let writeWarning = cacheReadWarning;

    if (supabase) {
      try {
        const { error: upsertError } = await supabase.from('weather_cache').upsert(
          {
            city,
            latitude: config.latitude,
            longitude: config.longitude,
            payload: livePayload,
            fetched_at: fetchedAt,
            expires_at: expiresAt,
          },
          { onConflict: 'city' }
        );

        if (!upsertError) {
          source = 'live';
          writeWarning = null;
        } else {
          writeWarning = 'Loaded live forecast, but could not update Supabase cache.';
        }
      } catch {
        writeWarning = 'Loaded live forecast, but cache write failed.';
      }
    }

    return {
      ok: true,
      data: buildCityWeatherResponse(
        city,
        livePayload,
        {
          source,
          isStale: false,
          fetchedAt,
          expiresAt: source === 'live' ? expiresAt : null,
          warning: writeWarning,
        },
        now
      ),
    };
  } catch (err) {
    // Open-Meteo failed or timed out -> gracefully fall back to stale cache if available
    if (staleRow && isValidOpenMeteoPayload(staleRow.payload)) {
      const formattedTime = formatTorontoTimestamp(staleRow.fetched_at);
      return {
        ok: true,
        data: buildCityWeatherResponse(
          city,
          staleRow.payload,
          {
            source: 'stale-cache',
            isStale: true,
            fetchedAt: staleRow.fetched_at,
            expiresAt: staleRow.expires_at,
            warning: `Live weather service is temporarily slow or unavailable. Showing cached forecast from ${formattedTime} ET.`,
          },
          now
        ),
      };
    }

    const message =
      err instanceof Error ? err.message : 'Unable to fetch forecast from Open-Meteo.';
    return {
      ok: false,
      error: `${message}. No cached forecast is available for ${city} yet—please retry in a moment.`,
    };
  }
}
