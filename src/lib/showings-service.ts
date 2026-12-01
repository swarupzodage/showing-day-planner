import { isValidGtaCity, type GtaCity } from './cities';
import { evaluateShowingWeatherChange } from './showing-scoring';
import { getSupabaseAdminClient } from './supabase/server';
import {
  getTimeSlotLabel,
  getTorontoNowParts,
  isShowingUpcoming,
  isSlotEndedInToronto,
  isValidIsoDateStr,
  isValidTimeSlot,
  type TimeSlotId,
} from './time';
import type {
  BookedWeatherSnapshot,
  CityWeatherResponse,
  SavedShowingRecord,
  SavedShowingWithForecast,
  SlotForecastEvaluation,
} from './types';
import { getCityWeather } from './weather-service';

export interface CreateShowingInput {
  property_address: unknown;
  city: unknown;
  date: unknown;
  time_slot: unknown;
  agent_name: unknown;
}

export interface ListShowingsResult {
  configured: boolean;
  showings: SavedShowingWithForecast[];
  warning: string | null;
}

export type CreateShowingResult =
  | { ok: true; showing: SavedShowingWithForecast }
  | { ok: false; status: number; error: string };

export type DeleteShowingResult =
  | { ok: true }
  | { ok: false; status: number; error: string };

function toNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function findSlotInWeather(
  weather: CityWeatherResponse,
  dateStr: string,
  slotId: TimeSlotId
): SlotForecastEvaluation | null {
  const day = weather.days.find((d) => d.date === dateStr);
  if (!day) return null;
  return day.slots.find((s) => s.slotId === slotId) ?? null;
}

function mapShowingRow(
  row: SavedShowingRecord,
  weatherByCity: Map<GtaCity, CityWeatherResponse | null>
): SavedShowingWithForecast {
  const bookedSnapshot: BookedWeatherSnapshot = {
    score: Number(row.booked_score),
    status: row.booked_status,
    summary: row.booked_summary,
    tempC: toNullableNumber(row.booked_temp_c),
    precipProb: toNullableNumber(row.booked_precip_prob),
    precipMm: toNullableNumber(row.booked_precip_mm),
    windKmh: toNullableNumber(row.booked_wind_kmh),
    weatherCode: toNullableNumber(row.booked_weather_code),
  };

  const cityWeather = weatherByCity.get(row.city) ?? null;
  const currentForecast = cityWeather
    ? findSlotInWeather(cityWeather, row.showing_date, row.time_slot)
    : null;

  const weatherChange = evaluateShowingWeatherChange(
    bookedSnapshot,
    currentForecast
  );

  let forecastNote: string | null = null;
  if (!cityWeather) {
    forecastNote = 'Current weather could not be refreshed right now.';
  } else if (!currentForecast) {
    forecastNote = 'Showing date is beyond the 7-day Open-Meteo window.';
  } else if (cityWeather.meta.isStale) {
    forecastNote = 'Using cached forecast while live weather refreshes.';
  }

  return {
    id: row.id,
    propertyAddress: row.property_address,
    city: row.city,
    date: row.showing_date,
    timeSlot: row.time_slot,
    timeSlotLabel: getTimeSlotLabel(row.time_slot),
    agentName: row.agent_name,
    bookedAt: row.booked_at,
    bookedSnapshot,
    currentForecast,
    weatherChange,
    forecastNote,
  };
}

export async function listUpcomingShowings(
  now: Date = new Date()
): Promise<ListShowingsResult> {
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return {
      configured: false,
      showings: [],
      warning:
        'Supabase is not configured yet. Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY to .env.local to save and track showings.',
    };
  }

  const torontoToday = getTorontoNowParts(now).dateStr;

  const { data, error } = await supabase
    .from('saved_showings')
    .select('*')
    .gte('showing_date', torontoToday)
    .order('showing_date', { ascending: true })
    .order('time_slot', { ascending: true })
    .order('created_at', { ascending: false })
    .returns<SavedShowingRecord[]>();

  if (error) {
    throw new Error(`Failed to load saved showings: ${error.message}`);
  }

  const upcomingRows = (data ?? []).filter((row) =>
    isShowingUpcoming(row.showing_date, row.time_slot, now)
  );

  const uniqueCities = Array.from(new Set(upcomingRows.map((r) => r.city)));
  const weatherByCity = new Map<GtaCity, CityWeatherResponse | null>();
  let anyWeatherFailure = false;

  await Promise.all(
    uniqueCities.map(async (city) => {
      const res = await getCityWeather(city, { now });
      if (res.ok) {
        weatherByCity.set(city, res.data);
      } else {
        weatherByCity.set(city, null);
        anyWeatherFailure = true;
      }
    })
  );

  const showings = upcomingRows.map((row) => mapShowingRow(row, weatherByCity));

  return {
    configured: true,
    showings,
    warning: anyWeatherFailure
      ? 'Live weather could not be loaded for one or more cities; showing saved booking details.'
      : null,
  };
}

export async function createSavedShowing(
  input: CreateShowingInput,
  now: Date = new Date()
): Promise<CreateShowingResult> {
  const propertyAddress =
    typeof input.property_address === 'string'
      ? input.property_address.trim()
      : '';
  const agentName =
    typeof input.agent_name === 'string' ? input.agent_name.trim() : '';

  if (propertyAddress.length < 3 || propertyAddress.length > 200) {
    return {
      ok: false,
      status: 400,
      error: 'Please enter a property address (3 to 200 characters).',
    };
  }

  if (agentName.length < 2 || agentName.length > 100) {
    return {
      ok: false,
      status: 400,
      error: 'Please enter an agent name (2 to 100 characters).',
    };
  }

  if (!isValidGtaCity(input.city)) {
    return {
      ok: false,
      status: 400,
      error: 'Please select a supported GTA city.',
    };
  }

  if (!isValidIsoDateStr(input.date)) {
    return {
      ok: false,
      status: 400,
      error: 'Please select a valid showing date (YYYY-MM-DD).',
    };
  }

  if (!isValidTimeSlot(input.time_slot)) {
    return {
      ok: false,
      status: 400,
      error: 'Please select a valid daytime showing slot.',
    };
  }

  if (isSlotEndedInToronto(input.date, input.time_slot, now)) {
    return {
      ok: false,
      status: 400,
      error: 'That showing slot has already passed in Toronto time. Pick an upcoming slot.',
    };
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return {
      ok: false,
      status: 503,
      error:
        'Supabase is not configured yet. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY to save showings.',
    };
  }

  const weatherRes = await getCityWeather(input.city, { now });
  const cityWeather = weatherRes.ok ? weatherRes.data : null;
  const slotForecast = cityWeather
    ? findSlotInWeather(cityWeather, input.date, input.time_slot)
    : null;

  const insertPayload = {
    property_address: propertyAddress,
    city: input.city,
    showing_date: input.date,
    time_slot: input.time_slot,
    agent_name: agentName,
    booked_score: slotForecast ? slotForecast.score : 50,
    booked_status: slotForecast ? slotForecast.status : 'fair',
    booked_summary: slotForecast
      ? slotForecast.reason
      : 'Forecast unavailable at booking time',
    booked_temp_c: slotForecast ? slotForecast.tempC : null,
    booked_precip_prob: slotForecast ? slotForecast.precipProb : null,
    booked_precip_mm: slotForecast ? slotForecast.precipMm : null,
    booked_wind_kmh: slotForecast ? slotForecast.windKmh : null,
    booked_weather_code: slotForecast ? slotForecast.weatherCode : null,
    booked_at: now.toISOString(),
  };

  const { data, error } = await supabase
    .from('saved_showings')
    .insert(insertPayload)
    .select('*')
    .single<SavedShowingRecord>();

  if (error || !data) {
    return {
      ok: false,
      status: 500,
      error: `Could not save showing to database: ${error?.message ?? 'Unknown error'}`,
    };
  }

  const weatherMap = new Map<GtaCity, CityWeatherResponse | null>([
    [input.city, cityWeather],
  ]);

  return {
    ok: true,
    showing: mapShowingRow(data, weatherMap),
  };
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function deleteSavedShowing(id: string): Promise<DeleteShowingResult> {
  if (!UUID_REGEX.test(id)) {
    return { ok: false, status: 400, error: 'Invalid showing ID.' };
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return {
      ok: false,
      status: 503,
      error: 'Supabase is not configured yet.',
    };
  }

  const { data, error } = await supabase
    .from('saved_showings')
    .delete()
    .eq('id', id)
    .select('id');

  if (error) {
    return {
      ok: false,
      status: 500,
      error: `Could not remove showing: ${error.message}`,
    };
  }

  if (!data || data.length === 0) {
    return { ok: false, status: 404, error: 'Showing not found.' };
  }

  return { ok: true };
}
