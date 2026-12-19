const STORAGE_KEY = 'connectup_schedule_timezone';

const FALLBACK_TIMEZONES = [
  'UTC',
  'America/Los_Angeles',
  'America/Denver',
  'America/Chicago',
  'America/New_York',
  'America/Toronto',
  'America/Sao_Paulo',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'Europe/Amsterdam',
  'Africa/Lagos',
  'Africa/Johannesburg',
  'Africa/Nairobi',
  'Africa/Cairo',
  'Asia/Dubai',
  'Asia/Kolkata',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Asia/Shanghai',
  'Australia/Sydney',
  'Pacific/Auckland',
];

export interface ZonedDateParts {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
  hour: number; // 0-23
  minute: number; // 0-59
  second: number; // 0-59
}

export interface TimeZoneOption {
  value: string;
  label: string;
  offsetMinutes: number;
}

export function isValidTimeZone(tz: string | null | undefined): tz is string {
  if (!tz || typeof tz !== 'string') return false;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export function getBrowserTimeZone(): string {
  try {
    const resolved = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (isValidTimeZone(resolved)) return resolved;
  } catch {
    // ignore
  }
  return 'UTC';
}

export function getSavedTimeZone(): string {
  try {
    const stored = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
    if (isValidTimeZone(stored)) return stored;
  } catch {
    // ignore
  }
  return getBrowserTimeZone();
}

export function saveTimeZone(tz: string): void {
  if (!isValidTimeZone(tz)) return;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, tz);
    }
  } catch {
    // ignore
  }
}

export function getZonedDateParts(date: Date, timeZone: string): ZonedDateParts {
  const safeTz = isValidTimeZone(timeZone) ? timeZone : getBrowserTimeZone();
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const parts = formatter.formatToParts(date);
  const map: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== 'literal') {
      map[part.type] = Number(part.value);
    }
  }
  return {
    year: map.year,
    month: map.month,
    day: map.day,
    hour: map.hour === 24 ? 0 : map.hour,
    minute: map.minute,
    second: map.second,
  };
}

export function getDayKeyInTimeZone(date: Date, timeZone: string): string {
  const p = getZonedDateParts(date, timeZone);
  return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
}

export function parseDayKey(dayKey: string): { year: number; month: number; day: number } {
  const [yr, mn, dy] = dayKey.split('-').map(Number);
  return { year: yr, month: mn, day: dy };
}

export function addDaysToDayKey(dayKey: string, deltaDays: number): string {
  const { year, month, day } = parseDayKey(dayKey);
  const d = new Date(Date.UTC(year, month - 1, day + deltaDays, 12, 0, 0));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

export function getWeekdayOfDayKey(dayKey: string): number {
  const { year, month, day } = parseDayKey(dayKey);
  return new Date(Date.UTC(year, month - 1, day, 12, 0, 0)).getUTCDay();
}

export function zonedWallTimeToDate(
  year: number,
  month: number, // 1-12
  day: number,
  hour: number,
  minute: number,
  timeZone: string
): Date {
  const safeTz = isValidTimeZone(timeZone) ? timeZone : getBrowserTimeZone();
  const targetUtc = Date.UTC(year, month - 1, day, hour, minute, 0, 0);

  let guess = targetUtc;
  for (let i = 0; i < 2; i++) {
    const p = getZonedDateParts(new Date(guess), safeTz);
    const representedUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, 0, 0);
    const diff = representedUtc - targetUtc;
    if (diff === 0) break;
    guess -= diff;
  }
  return new Date(guess);
}

export function getTimeZoneOffsetMinutes(date: Date, timeZone: string): number {
  const safeTz = isValidTimeZone(timeZone) ? timeZone : getBrowserTimeZone();
  const p = getZonedDateParts(date, safeTz);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, 0, 0);
  const roundedDate = new Date(date);
  roundedDate.setSeconds(0, 0);
  return Math.round((asUtc - roundedDate.getTime()) / 60000);
}

export function formatOffsetLabel(offsetMinutes: number): string {
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const abs = Math.abs(offsetMinutes);
  const hrs = String(Math.floor(abs / 60)).padStart(2, '0');
  const mins = String(abs % 60).padStart(2, '0');
  return `UTC${sign}${hrs}:${mins}`;
}

export function formatShortTimeInZone(date: Date, timeZone: string): string {
  const safeTz = isValidTimeZone(timeZone) ? timeZone : getBrowserTimeZone();
  return date.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: safeTz,
  });
}

export function formatClockWithZone(date: Date, timeZone: string): string {
  const safeTz = isValidTimeZone(timeZone) ? timeZone : getBrowserTimeZone();
  return date.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: safeTz,
    timeZoneName: 'short',
  });
}

export function formatDayKeyHeader(dayKey: string, opts: Intl.DateTimeFormatOptions): string {
  const { year, month, day } = parseDayKey(dayKey);
  const utcNoon = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  return utcNoon.toLocaleDateString(undefined, { ...opts, timeZone: 'UTC' });
}

export function formatTimeZoneDisplayName(tz: string): string {
  return tz.replace(/_/g, ' ');
}

export function getTimeZoneOptions(currentTz?: string, now: Date = new Date()): TimeZoneOption[] {
  const browserTz = getBrowserTimeZone();
  let supported: string[] = [];
  try {
    const fn = (Intl as any).supportedValuesOf;
    if (typeof fn === 'function') {
      supported = fn('timeZone');
    }
  } catch {
    supported = [];
  }

  const unique = new Set<string>([
    ...(isValidTimeZone(currentTz) ? [currentTz] : []),
    browserTz,
    ...FALLBACK_TIMEZONES,
    ...supported,
  ]);

  const list: TimeZoneOption[] = [];
  for (const tz of unique) {
    if (!isValidTimeZone(tz)) continue;
    const offsetMinutes = getTimeZoneOffsetMinutes(now, tz);
    list.push({
      value: tz,
      offsetMinutes,
      label: `(${formatOffsetLabel(offsetMinutes)}) ${formatTimeZoneDisplayName(tz)}`,
    });
  }

  list.sort((a, b) => a.offsetMinutes - b.offsetMinutes || a.value.localeCompare(b.value));
  return list;
}
