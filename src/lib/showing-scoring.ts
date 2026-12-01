import {
  TIME_SLOTS,
  TIME_SLOT_MAP,
  isSlotEndedInToronto,
  type TimeSlotId,
} from './time';
import { getWeatherCodeInfo } from './weather-codes';
import type {
  BookedWeatherSnapshot,
  DayForecastSummary,
  OpenMeteoForecastPayload,
  ShowingStatus,
  SlotForecastEvaluation,
  WeatherChangeAssessment,
} from './types';

export interface HourlyWindowMetrics {
  tempC: number;
  precipProb: number;
  precipMm: number;
  windKmh: number;
  weatherCode: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Scores a 2-hour showing window from 0 (worst) to 100 (best) and assigns
 * a realtor-friendly status ('good' | 'fair' | 'poor') plus a plain-English reason.
 */
export function scoreShowingConditions(metrics: HourlyWindowMetrics): {
  score: number;
  status: ShowingStatus;
  reason: string;
} {
  const codeInfo = getWeatherCodeInfo(metrics.weatherCode);
  let score = 100;

  // 1. Weather condition / precipitation code penalty
  if (codeInfo.isSevere) {
    score -= 55;
  } else if (codeInfo.severity === 4) {
    score -= 34;
  } else if (codeInfo.isPrecipitation && codeInfo.severity === 3) {
    score -= 22;
  } else if (codeInfo.isPrecipitation && codeInfo.severity === 2) {
    score -= 14;
  } else if (codeInfo.category === 'fog') {
    score -= codeInfo.isFrozen ? 20 : 12;
  }

  // 2. Precipitation probability penalty
  if (metrics.precipProb >= 70) {
    score -= 26;
  } else if (metrics.precipProb >= 45) {
    score -= 16;
  } else if (metrics.precipProb >= 25) {
    score -= 8;
  }

  // 3. Precipitation volume penalty (mm over the 2-hour slot)
  if (metrics.precipMm >= 3.0) {
    score -= 16;
  } else if (metrics.precipMm >= 0.5) {
    score -= 8;
  } else if (metrics.precipMm >= 0.1) {
    score -= 3;
  }

  // 4. Temperature comfort penalty (GTA curb-appeal & comfort sweet spot: 8°C–24°C)
  if (metrics.tempC < -10) {
    score -= 24;
  } else if (metrics.tempC < 0) {
    score -= 14;
  } else if (metrics.tempC < 8) {
    score -= 6;
  } else if (metrics.tempC > 30) {
    score -= 15;
  } else if (metrics.tempC > 24) {
    score -= 6;
  }

  // 5. Wind speed penalty (km/h)
  if (metrics.windKmh >= 45) {
    score -= 22;
  } else if (metrics.windKmh >= 30) {
    score -= 12;
  } else if (metrics.windKmh >= 20) {
    score -= 4;
  }

  const finalScore = clamp(Math.round(score), 0, 100);

  let status: ShowingStatus;
  if (codeInfo.isSevere || finalScore < 45 || metrics.precipProb >= 65) {
    status = 'poor';
  } else if (
    finalScore >= 75 &&
    metrics.precipProb < 30 &&
    metrics.precipMm < 0.2 &&
    !codeInfo.isPrecipitation
  ) {
    status = 'good';
  } else {
    status = 'fair';
  }

  const reason = buildPlainEnglishReason(metrics, status);
  return { score: finalScore, status, reason };
}

export function buildPlainEnglishReason(
  metrics: HourlyWindowMetrics,
  status?: ShowingStatus
): string {
  const codeInfo = getWeatherCodeInfo(metrics.weatherCode);
  const roundedTemp = Math.round(metrics.tempC);
  const tempLabel = `${roundedTemp}°C`;

  const windPhrase =
    metrics.windKmh >= 45
      ? `strong winds (${Math.round(metrics.windKmh)} km/h)`
      : metrics.windKmh >= 30
        ? `gusty wind (${Math.round(metrics.windKmh)} km/h)`
        : metrics.windKmh >= 20
          ? 'moderate breeze'
          : 'light wind';

  // Severe or high-impact precipitation cases first
  if (codeInfo.category === 'storm') {
    return `Storm risk (${Math.round(metrics.precipProb)}% chance), ${tempLabel}, ${windPhrase}`;
  }

  if (codeInfo.category === 'freezing') {
    return `Freezing rain risk (${tempLabel}) — icy walkways possible`;
  }

  if (codeInfo.category === 'snow' || (codeInfo.isFrozen && metrics.precipProb >= 45)) {
    return `${codeInfo.label} (${tempLabel}, ${Math.round(metrics.precipProb)}% chance) — slippery walkways`;
  }

  if (
    codeInfo.isPrecipitation ||
    metrics.precipProb >= 50 ||
    metrics.precipMm >= 0.5
  ) {
    const precipDesc = codeInfo.isPrecipitation ? codeInfo.label : 'Rain likely';
    return `${precipDesc} (${Math.round(metrics.precipProb)}% chance), ${tempLabel}, ${windPhrase}`;
  }

  if (codeInfo.category === 'fog') {
    return `${codeInfo.label} (${tempLabel}), ${windPhrase} — lower visibility`;
  }

  if (metrics.precipProb >= 25) {
    return `Mostly dry (${Math.round(metrics.precipProb)}% shower chance), ${tempLabel}, ${windPhrase}`;
  }

  // Dry conditions
  const skyLead =
    codeInfo.code <= 1 && status === 'good' ? 'Clear and' : 'Dry and';

  if (roundedTemp < 0) {
    return `Dry but freezing (${tempLabel}), ${windPhrase}`;
  }
  if (roundedTemp < 8) {
    return `Dry and crisp (${tempLabel}), ${windPhrase}`;
  }
  if (roundedTemp > 28) {
    return `Dry and hot (${tempLabel}), ${windPhrase}`;
  }

  return `${skyLead} ${tempLabel}, ${windPhrase}`;
}

/**
 * Extracts and evaluates a single 2-hour daytime slot from an Open-Meteo payload.
 */
export function evaluateSlotFromPayload(
  payload: OpenMeteoForecastPayload,
  dateStr: string,
  slotId: TimeSlotId,
  now: Date = new Date()
): SlotForecastEvaluation | null {
  const slot = TIME_SLOT_MAP[slotId];
  const hourTargets = [
    `${dateStr}T${String(slot.startHour).padStart(2, '0')}:00`,
    `${dateStr}T${String(slot.startHour + 1).padStart(2, '0')}:00`,
  ];

  const indices: number[] = [];
  for (const target of hourTargets) {
    const idx = payload.hourly.time.indexOf(target);
    if (idx !== -1) indices.push(idx);
  }

  if (indices.length === 0) {
    return null;
  }

  const temps = indices.map((i) => payload.hourly.temperature_2m[i] ?? 0);
  const probs = indices.map((i) => payload.hourly.precipitation_probability[i] ?? 0);
  const precips = indices.map((i) => payload.hourly.precipitation[i] ?? 0);
  const winds = indices.map((i) => payload.hourly.wind_speed_10m[i] ?? 0);
  const codes = indices.map((i) => payload.hourly.weather_code[i] ?? 0);

  const avgTempC = round1(temps.reduce((acc, v) => acc + v, 0) / temps.length);
  const maxPrecipProb = Math.round(Math.max(...probs));
  const totalPrecipMm = round1(precips.reduce((acc, v) => acc + v, 0));
  const maxWindKmh = Math.round(Math.max(...winds));

  // Choose the most severe weather code across the 2-hour showing window
  const worstWeatherCode = codes.reduce((worst, current) => {
    const worstInfo = getWeatherCodeInfo(worst);
    const currInfo = getWeatherCodeInfo(current);
    return currInfo.severity > worstInfo.severity ? current : worst;
  }, codes[0]);

  const codeInfo = getWeatherCodeInfo(worstWeatherCode);
  const { score, status, reason } = scoreShowingConditions({
    tempC: avgTempC,
    precipProb: maxPrecipProb,
    precipMm: totalPrecipMm,
    windKmh: maxWindKmh,
    weatherCode: worstWeatherCode,
  });

  return {
    date: dateStr,
    slotId,
    slotLabel: slot.label,
    tempC: avgTempC,
    precipProb: maxPrecipProb,
    precipMm: totalPrecipMm,
    windKmh: maxWindKmh,
    weatherCode: worstWeatherCode,
    weatherLabel: codeInfo.label,
    weatherCategory: codeInfo.category,
    score,
    status,
    reason,
    isPast: isSlotEndedInToronto(dateStr, slotId, now),
  };
}

/**
 * Ranks showing slots from best to worst. By default filters out slots that
 * have already ended in Toronto local time so recommendations stay actionable.
 */
export function rankShowingSlots(
  slots: SlotForecastEvaluation[],
  options: { includePast?: boolean } = {}
): SlotForecastEvaluation[] {
  const filtered = options.includePast ? slots : slots.filter((s) => !s.isPast);

  return [...filtered].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.precipProb !== b.precipProb) return a.precipProb - b.precipProb;
    if (a.windKmh !== b.windKmh) return a.windKmh - b.windKmh;
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return TIME_SLOT_MAP[a.slotId].startHour - TIME_SLOT_MAP[b.slotId].startHour;
  });
}

/**
 * Builds the 7-day Week-Ahead summary plus globally ranked daytime slots.
 */
export function analyzeWeekForecast(
  payload: OpenMeteoForecastPayload,
  now: Date = new Date()
): {
  days: DayForecastSummary[];
  rankedSlots: SlotForecastEvaluation[];
} {
  const days: DayForecastSummary[] = [];
  const allSlots: SlotForecastEvaluation[] = [];

  for (let i = 0; i < payload.daily.time.length; i++) {
    const dateStr = payload.daily.time[i];
    const weatherCode = payload.daily.weather_code[i] ?? 0;
    const codeInfo = getWeatherCodeInfo(weatherCode);

    const slots: SlotForecastEvaluation[] = [];
    for (const slotDef of TIME_SLOTS) {
      const evaluated = evaluateSlotFromPayload(payload, dateStr, slotDef.id, now);
      if (evaluated) {
        slots.push(evaluated);
        allSlots.push(evaluated);
      }
    }

    const upcomingDaySlots = slots.filter((s) => !s.isPast);
    const rankedDaySlots = rankShowingSlots(
      upcomingDaySlots.length > 0 ? upcomingDaySlots : slots,
      { includePast: true }
    );
    const bestSlot = rankedDaySlots[0] ?? null;

    const dayScore =
      bestSlot?.score ??
      scoreShowingConditions({
        tempC: payload.daily.temperature_2m_max[i] ?? 15,
        precipProb: payload.daily.precipitation_probability_max[i] ?? 0,
        precipMm: payload.daily.precipitation_sum[i] ?? 0,
        windKmh: payload.daily.wind_speed_10m_max[i] ?? 10,
        weatherCode,
      }).score;

    const dayStatus: ShowingStatus =
      bestSlot?.status ??
      (dayScore >= 75 ? 'good' : dayScore >= 45 ? 'fair' : 'poor');

    days.push({
      date: dateStr,
      weatherCode,
      weatherLabel: codeInfo.label,
      weatherCategory: codeInfo.category,
      tempMinC: round1(payload.daily.temperature_2m_min[i] ?? 0),
      tempMaxC: round1(payload.daily.temperature_2m_max[i] ?? 0),
      precipProbMax: Math.round(payload.daily.precipitation_probability_max[i] ?? 0),
      precipSumMm: round1(payload.daily.precipitation_sum[i] ?? 0),
      windMaxKmh: Math.round(payload.daily.wind_speed_10m_max[i] ?? 0),
      dayScore,
      dayStatus,
      bestSlot,
      slots,
    });
  }

  return {
    days,
    rankedSlots: rankShowingSlots(allSlots, { includePast: false }),
  };
}

/**
 * Compares the forecast snapshot captured when a showing was saved against
 * the latest forecast for that exact city, date, and 2-hour slot.
 */
export function evaluateShowingWeatherChange(
  booked: BookedWeatherSnapshot,
  current: SlotForecastEvaluation | null
): WeatherChangeAssessment {
  if (!current) {
    return {
      hasTurnedBad: false,
      severity: 'none',
      headline: 'Forecast unavailable',
      detail: 'Showing is outside the 7-day forecast window or live weather could not be loaded.',
      scoreDelta: null,
    };
  }

  const scoreDelta = current.score - booked.score;
  const currentCodeInfo = getWeatherCodeInfo(current.weatherCode);
  const bookedPrecipProb = booked.precipProb ?? 0;

  // Case 1: Forecast dropped into 'poor' from 'good' or 'fair'
  if (booked.status !== 'poor' && current.status === 'poor') {
    return {
      hasTurnedBad: true,
      severity: 'alert',
      headline: 'Forecast turned bad',
      detail: `Dropped from ${booked.status.toUpperCase()} (${booked.score}) to POOR (${current.score}): ${current.reason}.`,
      scoreDelta,
    };
  }

  // Case 2: Was already poor and got materially worse (e.g. storm/freezing rain)
  if (booked.status === 'poor' && current.status === 'poor' && scoreDelta <= -15) {
    return {
      hasTurnedBad: true,
      severity: 'alert',
      headline: 'Conditions worsened further',
      detail: `Score dropped ${Math.abs(scoreDelta)} pts since booking (${booked.score} → ${current.score}): ${current.reason}.`,
      scoreDelta,
    };
  }

  // Case 3: Was 'good', now 'fair' with a substantial deterioration or new rain/snow risk
  if (
    booked.status === 'good' &&
    current.status === 'fair' &&
    (scoreDelta <= -20 ||
      (bookedPrecipProb < 25 && current.precipProb >= 45) ||
      currentCodeInfo.isPrecipitation)
  ) {
    return {
      hasTurnedBad: true,
      severity: 'alert',
      headline: 'Weather deteriorated since booking',
      detail: `Dropped from GOOD (${booked.score}) to FAIR (${current.score}): ${current.reason}.`,
      scoreDelta,
    };
  }

  // Case 4: Any large score drop (>= 25 pts) into wet/windy territory
  if (
    scoreDelta <= -25 &&
    (current.precipProb >= 50 || current.precipMm >= 0.5 || currentCodeInfo.isSevere)
  ) {
    return {
      hasTurnedBad: true,
      severity: 'alert',
      headline: 'Forecast turned bad',
      detail: `Score fell ${Math.abs(scoreDelta)} pts (${booked.score} → ${current.score}): ${current.reason}.`,
      scoreDelta,
    };
  }

  // Mild shift (watch, not flagged as turned bad)
  if (scoreDelta <= -12 || (booked.status === 'good' && current.status === 'fair')) {
    return {
      hasTurnedBad: false,
      severity: 'watch',
      headline: 'Slightly softer forecast',
      detail: `Score shifted from ${booked.score} to ${current.score}: ${current.reason}.`,
      scoreDelta,
    };
  }

  if (scoreDelta >= 15 && booked.status !== 'good' && current.status === 'good') {
    return {
      hasTurnedBad: false,
      severity: 'none',
      headline: 'Forecast improved',
      detail: `Improved from ${booked.status.toUpperCase()} (${booked.score}) to GOOD (${current.score}).`,
      scoreDelta,
    };
  }

  return {
    hasTurnedBad: false,
    severity: 'none',
    headline: 'Forecast steady',
    detail: `Conditions remain consistent with booking (${current.score}/100).`,
    scoreDelta,
  };
}
