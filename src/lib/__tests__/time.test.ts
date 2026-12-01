import { describe, expect, it } from 'vitest';
import {
  addDaysToDateStr,
  formatTorontoDayLabel,
  getTorontoNowParts,
  isSlotEndedInToronto,
  isValidIsoDateStr,
} from '@/lib/time';

describe('Toronto timezone utilities', () => {
  it('converts UTC timestamps near midnight to the correct America/Toronto date', () => {
    // 2026-12-02 03:30 UTC is 2026-12-01 22:30 EST in Toronto
    const utcLateNight = new Date('2026-12-02T03:30:00Z');
    const parts = getTorontoNowParts(utcLateNight);

    expect(parts.dateStr).toBe('2026-12-01');
    expect(parts.hour).toBe(22);
    expect(parts.minute).toBe(30);
  });

  it('detects ended slots in Toronto local time', () => {
    // 2026-12-01 12:00 EST = 17:00 UTC -> 10:00-12:00 has ended, 12:00-14:00 has not
    const torontoNoon = new Date('2026-12-01T17:00:00Z');

    expect(isSlotEndedInToronto('2026-12-01', '10:00-12:00', torontoNoon)).toBe(true);
    expect(isSlotEndedInToronto('2026-12-01', '12:00-14:00', torontoNoon)).toBe(false);
    expect(isSlotEndedInToronto('2026-12-02', '10:00-12:00', torontoNoon)).toBe(false);
    expect(isSlotEndedInToronto('2026-11-30', '16:00-18:00', torontoNoon)).toBe(true);
  });

  it('labels Today and Tomorrow relative to Toronto time', () => {
    const now = new Date('2026-12-02T03:30:00Z'); // Dec 1 22:30 ET
    expect(formatTorontoDayLabel('2026-12-01', now).primary).toBe('Today');
    expect(formatTorontoDayLabel('2026-12-02', now).primary).toBe('Tomorrow');
    expect(addDaysToDateStr('2026-12-01', 2)).toBe('2026-12-03');
  });

  it('validates ISO calendar dates strictly', () => {
    expect(isValidIsoDateStr('2026-12-05')).toBe(true);
    expect(isValidIsoDateStr('2026-02-30')).toBe(false);
    expect(isValidIsoDateStr('12/05/2026')).toBe(false);
  });
});
