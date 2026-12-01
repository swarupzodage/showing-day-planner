export const TORONTO_TIMEZONE = 'America/Toronto';

export const TIME_SLOT_IDS = [
  '10:00-12:00',
  '12:00-14:00',
  '14:00-16:00',
  '16:00-18:00',
] as const;

export type TimeSlotId = (typeof TIME_SLOT_IDS)[number];

export interface TimeSlotDefinition {
  id: TimeSlotId;
  label: string;
  shortLabel: string;
  startHour: number;
  endHour: number;
}

export const TIME_SLOTS: readonly TimeSlotDefinition[] = [
  {
    id: '10:00-12:00',
    label: '10 AM–12 PM',
    shortLabel: '10a–12p',
    startHour: 10,
    endHour: 12,
  },
  {
    id: '12:00-14:00',
    label: '12–2 PM',
    shortLabel: '12p–2p',
    startHour: 12,
    endHour: 14,
  },
  {
    id: '14:00-16:00',
    label: '2–4 PM',
    shortLabel: '2p–4p',
    startHour: 14,
    endHour: 16,
  },
  {
    id: '16:00-18:00',
    label: '4–6 PM',
    shortLabel: '4p–6p',
    startHour: 16,
    endHour: 18,
  },
];

export const TIME_SLOT_MAP: Record<TimeSlotId, TimeSlotDefinition> = {
  '10:00-12:00': TIME_SLOTS[0],
  '12:00-14:00': TIME_SLOTS[1],
  '14:00-16:00': TIME_SLOTS[2],
  '16:00-18:00': TIME_SLOTS[3],
};

export function isValidTimeSlot(value: unknown): value is TimeSlotId {
  return typeof value === 'string' && (TIME_SLOT_IDS as readonly string[]).includes(value);
}

export function getTimeSlotLabel(slotId: TimeSlotId): string {
  return TIME_SLOT_MAP[slotId].label;
}

export interface TorontoDateTimeParts {
  dateStr: string;
  hour: number;
  minute: number;
}

/**
 * Returns the current date (YYYY-MM-DD) and 24-hour clock in America/Toronto,
 * independent of the host server's or browser's local timezone.
 */
export function getTorontoNowParts(now: Date = new Date()): TorontoDateTimeParts {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: TORONTO_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });

  const parts = formatter.formatToParts(now);
  const getPart = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? '00';

  const year = getPart('year');
  const month = getPart('month');
  const day = getPart('day');
  const hour = Number.parseInt(getPart('hour'), 10);
  const minute = Number.parseInt(getPart('minute'), 10);

  return {
    dateStr: `${year}-${month}-${day}`,
    hour: hour === 24 ? 0 : hour,
    minute,
  };
}

/**
 * Returns true if the 2-hour slot has already ended in Toronto local time.
 */
export function isSlotEndedInToronto(
  dateStr: string,
  slotId: TimeSlotId,
  now: Date = new Date()
): boolean {
  const torontoNow = getTorontoNowParts(now);
  if (dateStr < torontoNow.dateStr) return true;
  if (dateStr > torontoNow.dateStr) return false;

  const slot = TIME_SLOT_MAP[slotId];
  return torontoNow.hour >= slot.endHour;
}

/**
 * Returns true if a showing date/slot is still upcoming (not yet ended in Toronto time).
 */
export function isShowingUpcoming(
  dateStr: string,
  slotId: TimeSlotId,
  now: Date = new Date()
): boolean {
  return !isSlotEndedInToronto(dateStr, slotId, now);
}

/**
 * Adds whole days to a YYYY-MM-DD calendar date string without timezone drift.
 */
export function addDaysToDateStr(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d + days));
  return utc.toISOString().slice(0, 10);
}

export function isValidIsoDateStr(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Formats a YYYY-MM-DD date string into a friendly realtor-facing label
 * relative to Toronto local time (e.g., "Today · Tue, Dec 1").
 */
export function formatTorontoDayLabel(
  dateStr: string,
  now: Date = new Date()
): { primary: string; secondary: string; isToday: boolean } {
  const torontoToday = getTorontoNowParts(now).dateStr;
  const torontoTomorrow = addDaysToDateStr(torontoToday, 1);

  const [y, m, d] = dateStr.split('-').map(Number);
  const utcMidday = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  const formatted = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'UTC',
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(utcMidday);

  if (dateStr === torontoToday) {
    return { primary: 'Today', secondary: formatted, isToday: true };
  }
  if (dateStr === torontoTomorrow) {
    return { primary: 'Tomorrow', secondary: formatted, isToday: false };
  }
  return { primary: formatted, secondary: dateStr, isToday: false };
}

export function formatTorontoTimestamp(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return isoTimestamp;

  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TORONTO_TIMEZONE,
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}
