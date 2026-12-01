import type { GtaCity } from './cities';
import type { TimeSlotId } from './time';
import type { WeatherCategory } from './weather-codes';

export type ShowingStatus = 'good' | 'fair' | 'poor';

export interface OpenMeteoHourlyData {
  time: string[];
  temperature_2m: number[];
  precipitation_probability: number[];
  precipitation: number[];
  weather_code: number[];
  wind_speed_10m: number[];
}

export interface OpenMeteoDailyData {
  time: string[];
  weather_code: number[];
  temperature_2m_max: number[];
  temperature_2m_min: number[];
  precipitation_sum: number[];
  precipitation_probability_max: number[];
  wind_speed_10m_max: number[];
}

export interface OpenMeteoForecastPayload {
  latitude: number;
  longitude: number;
  timezone: string;
  hourly: OpenMeteoHourlyData;
  daily: OpenMeteoDailyData;
}

export interface SlotForecastEvaluation {
  date: string;
  slotId: TimeSlotId;
  slotLabel: string;
  tempC: number;
  precipProb: number;
  precipMm: number;
  windKmh: number;
  weatherCode: number;
  weatherLabel: string;
  weatherCategory: WeatherCategory;
  score: number;
  status: ShowingStatus;
  reason: string;
  isPast: boolean;
}

export interface DayForecastSummary {
  date: string;
  weatherCode: number;
  weatherLabel: string;
  weatherCategory: WeatherCategory;
  tempMinC: number;
  tempMaxC: number;
  precipProbMax: number;
  precipSumMm: number;
  windMaxKmh: number;
  dayScore: number;
  dayStatus: ShowingStatus;
  bestSlot: SlotForecastEvaluation | null;
  slots: SlotForecastEvaluation[];
}

export interface ForecastMetadata {
  source: 'cache' | 'live' | 'stale-cache' | 'live-no-cache';
  isStale: boolean;
  fetchedAt: string;
  expiresAt: string | null;
  warning: string | null;
}

export interface CityWeatherResponse {
  city: GtaCity;
  region: string;
  coordinates: {
    latitude: number;
    longitude: number;
  };
  timezone: string;
  days: DayForecastSummary[];
  rankedSlots: SlotForecastEvaluation[];
  meta: ForecastMetadata;
}

export interface BookedWeatherSnapshot {
  score: number;
  status: ShowingStatus;
  summary: string;
  tempC: number | null;
  precipProb: number | null;
  precipMm: number | null;
  windKmh: number | null;
  weatherCode: number | null;
}

export interface WeatherChangeAssessment {
  hasTurnedBad: boolean;
  severity: 'none' | 'watch' | 'alert';
  headline: string;
  detail: string;
  scoreDelta: number | null;
}

export interface SavedShowingRecord {
  id: string;
  property_address: string;
  city: GtaCity;
  showing_date: string;
  time_slot: TimeSlotId;
  agent_name: string;
  booked_score: number;
  booked_status: ShowingStatus;
  booked_summary: string;
  booked_temp_c: number | null;
  booked_precip_prob: number | null;
  booked_precip_mm: number | null;
  booked_wind_kmh: number | null;
  booked_weather_code: number | null;
  booked_at: string;
  created_at: string;
}

export interface SavedShowingWithForecast {
  id: string;
  propertyAddress: string;
  city: GtaCity;
  date: string;
  timeSlot: TimeSlotId;
  timeSlotLabel: string;
  agentName: string;
  bookedAt: string;
  bookedSnapshot: BookedWeatherSnapshot;
  currentForecast: SlotForecastEvaluation | null;
  weatherChange: WeatherChangeAssessment;
  forecastNote: string | null;
}
