import { getCityConfig, type GtaCity } from './cities';
import { TORONTO_TIMEZONE } from './time';
import type { OpenMeteoForecastPayload } from './types';

const OPEN_METEO_ENDPOINT = 'https://api.open-meteo.com/v1/forecast';
const REQUEST_TIMEOUT_MS = 6500;

export function buildOpenMeteoUrl(city: GtaCity): string {
  const { latitude, longitude } = getCityConfig(city);
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    hourly: [
      'temperature_2m',
      'precipitation_probability',
      'precipitation',
      'weather_code',
      'wind_speed_10m',
    ].join(','),
    daily: [
      'weather_code',
      'temperature_2m_max',
      'temperature_2m_min',
      'precipitation_sum',
      'precipitation_probability_max',
      'wind_speed_10m_max',
    ].join(','),
    timezone: TORONTO_TIMEZONE,
    forecast_days: '7',
  });

  return `${OPEN_METEO_ENDPOINT}?${params.toString()}`;
}

export function isValidOpenMeteoPayload(
  data: unknown
): data is OpenMeteoForecastPayload {
  if (!data || typeof data !== 'object') return false;
  const candidate = data as Partial<OpenMeteoForecastPayload>;

  return Boolean(
    candidate.hourly &&
      Array.isArray(candidate.hourly.time) &&
      candidate.hourly.time.length > 0 &&
      Array.isArray(candidate.hourly.temperature_2m) &&
      Array.isArray(candidate.hourly.precipitation_probability) &&
      Array.isArray(candidate.hourly.precipitation) &&
      Array.isArray(candidate.hourly.weather_code) &&
      Array.isArray(candidate.hourly.wind_speed_10m) &&
      candidate.daily &&
      Array.isArray(candidate.daily.time) &&
      candidate.daily.time.length > 0 &&
      Array.isArray(candidate.daily.weather_code) &&
      Array.isArray(candidate.daily.temperature_2m_max) &&
      Array.isArray(candidate.daily.temperature_2m_min)
  );
}

export async function fetchOpenMeteoForecast(
  city: GtaCity
): Promise<OpenMeteoForecastPayload> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(buildOpenMeteoUrl(city), {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`Open-Meteo returned HTTP ${response.status}`);
    }

    const json: unknown = await response.json();
    if (!isValidOpenMeteoPayload(json)) {
      throw new Error('Open-Meteo returned an unexpected forecast payload');
    }

    return json;
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('Open-Meteo weather request timed out');
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
