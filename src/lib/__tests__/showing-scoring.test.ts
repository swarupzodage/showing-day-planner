import { describe, expect, it } from 'vitest';
import {
  analyzeWeekForecast,
  buildPlainEnglishReason,
  evaluateShowingWeatherChange,
  evaluateSlotFromPayload,
  rankShowingSlots,
  scoreShowingConditions,
} from '@/lib/showing-scoring';
import type {
  BookedWeatherSnapshot,
  OpenMeteoForecastPayload,
  SlotForecastEvaluation,
} from '@/lib/types';

function makeMockPayload(overrides?: Partial<OpenMeteoForecastPayload>): OpenMeteoForecastPayload {
  // Day 1 (2026-12-05): clear & mild afternoon, chilly morning
  // Day 2 (2026-12-06): heavy rain & gusty winds
  const hourlyTimes = [
    '2026-12-05T10:00',
    '2026-12-05T11:00',
    '2026-12-05T12:00',
    '2026-12-05T13:00',
    '2026-12-05T14:00',
    '2026-12-05T15:00',
    '2026-12-05T16:00',
    '2026-12-05T17:00',
    '2026-12-06T10:00',
    '2026-12-06T11:00',
    '2026-12-06T12:00',
    '2026-12-06T13:00',
  ];

  return {
    latitude: 43.6532,
    longitude: -79.3832,
    timezone: 'America/Toronto',
    hourly: {
      time: hourlyTimes,
      temperature_2m: [5, 7, 12, 13, 15, 16, 11, 10, 6, 6, 7, 7],
      precipitation_probability: [10, 10, 5, 5, 0, 5, 15, 20, 80, 85, 90, 85],
      precipitation: [0, 0, 0, 0, 0, 0, 0, 0, 2.2, 2.5, 3.0, 2.0],
      weather_code: [2, 2, 1, 0, 0, 0, 2, 2, 63, 65, 65, 63],
      wind_speed_10m: [12, 14, 10, 11, 8, 9, 15, 16, 38, 42, 46, 40],
    },
    daily: {
      time: ['2026-12-05', '2026-12-06'],
      weather_code: [1, 65],
      temperature_2m_max: [16, 8],
      temperature_2m_min: [3, 4],
      precipitation_sum: [0, 12.4],
      precipitation_probability_max: [20, 90],
      wind_speed_10m_max: [16, 46],
    },
    ...overrides,
  };
}

describe('scoreShowingConditions & buildPlainEnglishReason', () => {
  it('scores dry, mild, calm conditions as good with a clear reason', () => {
    const result = scoreShowingConditions({
      tempC: 12,
      precipProb: 5,
      precipMm: 0,
      windKmh: 10,
      weatherCode: 0,
    });

    expect(result.status).toBe('good');
    expect(result.score).toBeGreaterThanOrEqual(90);
    expect(result.reason).toContain('12°C');
    expect(result.reason).toContain('light wind');
  });

  it('scores heavy rain and strong wind as poor', () => {
    const result = scoreShowingConditions({
      tempC: 7,
      precipProb: 85,
      precipMm: 4.5,
      windKmh: 46,
      weatherCode: 65,
    });

    expect(result.status).toBe('poor');
    expect(result.score).toBeLessThan(45);
    expect(result.reason.toLowerCase()).toContain('rain');
    expect(result.reason).toContain('85%');
  });

  it('flags freezing rain as poor regardless of temperature', () => {
    const result = scoreShowingConditions({
      tempC: -1,
      precipProb: 60,
      precipMm: 1.5,
      windKmh: 15,
      weatherCode: 66,
    });

    expect(result.status).toBe('poor');
    expect(result.reason.toLowerCase()).toContain('freezing rain');
  });

  it('downgrades borderline showery weather to fair rather than good', () => {
    const reason = buildPlainEnglishReason(
      {
        tempC: 15,
        precipProb: 35,
        precipMm: 0.2,
        windKmh: 18,
        weatherCode: 2,
      },
      'fair'
    );
    const result = scoreShowingConditions({
      tempC: 15,
      precipProb: 35,
      precipMm: 0.2,
      windKmh: 18,
      weatherCode: 2,
    });

    expect(result.status).toBe('fair');
    expect(reason).toContain('35% shower chance');
  });
});

describe('analyzeWeekForecast & rankShowingSlots', () => {
  it('ranks dry warm afternoon slots above chilly mornings and rainy days', () => {
    const payload = makeMockPayload();
    // Reference clock before both mock days in Toronto
    const now = new Date('2026-12-04T15:00:00Z');
    const { days, rankedSlots } = analyzeWeekForecast(payload, now);

    expect(days).toHaveLength(2);
    expect(days[0].dayStatus).toBe('good');
    expect(days[1].dayStatus).toBe('poor');

    // Best slot should be Dec 5, 2-4 PM (15-16C, 0% precip, clear sky)
    expect(rankedSlots[0].date).toBe('2026-12-05');
    expect(rankedSlots[0].slotId).toBe('14:00-16:00');
    expect(rankedSlots[0].status).toBe('good');

    // Worst ranked slots should be Dec 6 rainy slots at the bottom
    const lastSlot = rankedSlots[rankedSlots.length - 1];
    expect(lastSlot.date).toBe('2026-12-06');
    expect(lastSlot.status).toBe('poor');
  });

  it('excludes slots that have already ended in Toronto local time', () => {
    const payload = makeMockPayload();
    // 2026-12-05 13:30 Toronto (EST = UTC-5 -> 18:30Z): 10 AM-12 PM slot has ended
    const now = new Date('2026-12-05T18:30:00Z');
    const { rankedSlots } = analyzeWeekForecast(payload, now);

    const hasEndedMorningSlot = rankedSlots.some(
      (s) => s.date === '2026-12-05' && s.slotId === '10:00-12:00'
    );
    expect(hasEndedMorningSlot).toBe(false);

    // 12-2 PM is still ongoing (ends at 14:00 ET), so it remains available
    const hasOngoingMiddaySlot = rankedSlots.some(
      (s) => s.date === '2026-12-05' && s.slotId === '12:00-14:00'
    );
    expect(hasOngoingMiddaySlot).toBe(true);
  });

  it('aggregates 2-hour slot metrics using worst code and max wind/precip probability', () => {
    const payload = makeMockPayload();
    const slot = evaluateSlotFromPayload(
      payload,
      '2026-12-06',
      '10:00-12:00',
      new Date('2026-12-04T15:00:00Z')
    );

    expect(slot).not.toBeNull();
    expect(slot?.precipProb).toBe(85);
    expect(slot?.precipMm).toBe(4.7);
    expect(slot?.windKmh).toBe(42);
    expect(slot?.weatherCode).toBe(65);
    expect(slot?.status).toBe('poor');
  });

  it('sorts slots deterministically when scores tie', () => {
    const slotA: SlotForecastEvaluation = {
      date: '2026-12-07',
      slotId: '14:00-16:00',
      slotLabel: '2–4 PM',
      tempC: 14,
      precipProb: 10,
      precipMm: 0,
      windKmh: 12,
      weatherCode: 0,
      weatherLabel: 'Clear sky',
      weatherCategory: 'clear',
      score: 95,
      status: 'good',
      reason: 'Clear and 14°C, light wind',
      isPast: false,
    };
    const slotB: SlotForecastEvaluation = {
      ...slotA,
      date: '2026-12-07',
      slotId: '10:00-12:00',
      slotLabel: '10 AM–12 PM',
      precipProb: 5,
    };

    const ranked = rankShowingSlots([slotA, slotB]);
    expect(ranked[0].slotId).toBe('10:00-12:00');
  });
});

describe('evaluateShowingWeatherChange', () => {
  const goodBookedSnapshot: BookedWeatherSnapshot = {
    score: 92,
    status: 'good',
    summary: 'Clear and 15°C, light wind',
    tempC: 15,
    precipProb: 5,
    precipMm: 0,
    windKmh: 10,
    weatherCode: 0,
  };

  it('flags a showing when a good forecast turns poor', () => {
    const currentPoor: SlotForecastEvaluation = {
      date: '2026-12-06',
      slotId: '12:00-14:00',
      slotLabel: '12–2 PM',
      tempC: 7,
      precipProb: 85,
      precipMm: 4.0,
      windKmh: 40,
      weatherCode: 65,
      weatherLabel: 'Heavy rain',
      weatherCategory: 'rain',
      score: 28,
      status: 'poor',
      reason: 'Heavy rain (85% chance), 7°C, gusty wind (40 km/h)',
      isPast: false,
    };

    const assessment = evaluateShowingWeatherChange(goodBookedSnapshot, currentPoor);
    expect(assessment.hasTurnedBad).toBe(true);
    expect(assessment.severity).toBe('alert');
    expect(assessment.scoreDelta).toBe(-64);
    expect(assessment.headline).toContain('turned bad');
  });

  it('flags a showing when good weather drops materially into rainy fair conditions', () => {
    const currentRainyFair: SlotForecastEvaluation = {
      date: '2026-12-06',
      slotId: '12:00-14:00',
      slotLabel: '12–2 PM',
      tempC: 11,
      precipProb: 55,
      precipMm: 0.8,
      windKmh: 22,
      weatherCode: 61,
      weatherLabel: 'Light rain',
      weatherCategory: 'rain',
      score: 56,
      status: 'fair',
      reason: 'Light rain (55% chance), 11°C, moderate breeze',
      isPast: false,
    };

    const assessment = evaluateShowingWeatherChange(goodBookedSnapshot, currentRainyFair);
    expect(assessment.hasTurnedBad).toBe(true);
    expect(assessment.severity).toBe('alert');
  });

  it('does not flag a showing when forecast remains steady and good', () => {
    const currentSteady: SlotForecastEvaluation = {
      date: '2026-12-05',
      slotId: '14:00-16:00',
      slotLabel: '2–4 PM',
      tempC: 14,
      precipProb: 10,
      precipMm: 0,
      windKmh: 12,
      weatherCode: 1,
      weatherLabel: 'Mainly clear',
      weatherCategory: 'clear',
      score: 90,
      status: 'good',
      reason: 'Clear and 14°C, light wind',
      isPast: false,
    };

    const assessment = evaluateShowingWeatherChange(goodBookedSnapshot, currentSteady);
    expect(assessment.hasTurnedBad).toBe(false);
    expect(assessment.severity).toBe('none');
  });

  it('handles missing current forecast gracefully without crashing', () => {
    const assessment = evaluateShowingWeatherChange(goodBookedSnapshot, null);
    expect(assessment.hasTurnedBad).toBe(false);
    expect(assessment.scoreDelta).toBeNull();
  });
});
