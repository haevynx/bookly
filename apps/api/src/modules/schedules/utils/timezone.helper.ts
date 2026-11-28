const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export interface LocalDateParts {
  year: number;
  month: number;
  day: number;
  dateStr: string;
  dayOfWeek: number; // 0 = Sun .. 6 = Sat
  hour: number;
  minute: number;
  minuteOfDay: number; // 0 .. 1439
  hhmm: string;
}

export function hhmmToMinutes(hhmm: string): number {
  const match = /^(\d{2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) {
    throw new Error(`Invalid HH:mm time string: "${hhmm}"`);
  }

  const hours = Number(match[1]);
  const minutes = Number(match[2]);

  if (hours === 24 && minutes === 0) {
    return 1440;
  }

  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    throw new Error(`Out-of-range HH:mm time string: "${hhmm}"`);
  }

  return hours * 60 + minutes;
}

export function minutesToHHMM(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export function isValidIanaTimeZone(timeZone: string): boolean {
  try {
    Intl.DateTimeFormat('en-US', { timeZone }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

export function getLocalDateParts(
  date: Date,
  timeZone: string,
): LocalDateParts {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });

  const parts = formatter.formatToParts(date);
  const lookup = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((p) => p.type === type)?.value ?? '';

  const year = Number(lookup('year'));
  const month = Number(lookup('month'));
  const day = Number(lookup('day'));
  const rawHour = Number(lookup('hour'));
  const hour = rawHour === 24 ? 0 : rawHour;
  const minute = Number(lookup('minute'));
  const weekday = lookup('weekday');
  const dayOfWeek = WEEKDAY_MAP[weekday] ?? 0;

  return {
    year,
    month,
    day,
    dateStr: `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    dayOfWeek,
    hour,
    minute,
    minuteOfDay: hour * 60 + minute,
    hhmm: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
  };
}

/**
 * Converts a local calendar date ("YYYY-MM-DD") + minuteOfDay (0..1440) in an IANA
 * timezone into an exact UTC Date instant. Uses a two-pass offset convergence so DST
 * transitions resolve cleanly without external dependencies.
 */
export function localDateMinuteToUtc(
  dateStr: string,
  minuteOfDay: number,
  timeZone: string,
): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) {
    throw new Error(`Invalid YYYY-MM-DD date string: "${dateStr}"`);
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const extraDays = Math.floor(minuteOfDay / 1440);
  const remainderMinutes = minuteOfDay % 1440;
  const targetHour = Math.floor(remainderMinutes / 60);
  const targetMinute = remainderMinutes % 60;

  const targetWallUtcMs = Date.UTC(
    year,
    month - 1,
    day + extraDays,
    targetHour,
    targetMinute,
    0,
    0,
  );

  let guessMs = targetWallUtcMs;

  for (let pass = 0; pass < 2; pass += 1) {
    const local = getLocalDateParts(new Date(guessMs), timeZone);
    const localAsUtcMs = Date.UTC(
      local.year,
      local.month - 1,
      local.day,
      local.hour,
      local.minute,
      0,
      0,
    );
    const diffMs = targetWallUtcMs - localAsUtcMs;
    if (diffMs === 0) {
      break;
    }
    guessMs += diffMs;
  }

  return new Date(guessMs);
}

export function getDayOfWeekForLocalDate(
  dateStr: string,
  timeZone: string,
): number {
  // Noon local time avoids any midnight DST boundary ambiguity
  const noonUtc = localDateMinuteToUtc(dateStr, 12 * 60, timeZone);
  return getLocalDateParts(noonUtc, timeZone).dayOfWeek;
}
