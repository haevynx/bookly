import {
  getDayOfWeekForLocalDate,
  getLocalDateParts,
  hhmmToMinutes,
  isValidIanaTimeZone,
  localDateMinuteToUtc,
  minutesToHHMM,
} from './timezone.helper';

describe('timezone.helper', () => {
  it('converts HH:mm strings and minutes cleanly', () => {
    expect(hhmmToMinutes('00:00')).toBe(0);
    expect(hhmmToMinutes('09:30')).toBe(570);
    expect(hhmmToMinutes('21:00')).toBe(1260);
    expect(hhmmToMinutes('24:00')).toBe(1440);
    expect(minutesToHHMM(570)).toBe('09:30');
    expect(minutesToHHMM(1440)).toBe('24:00');
  });

  it('converts Asia/Ho_Chi_Minh (UTC+7) local time to exact UTC instant and back', () => {
    const utc = localDateMinuteToUtc('2026-12-05', 9 * 60, 'Asia/Ho_Chi_Minh');
    expect(utc.toISOString()).toBe('2026-12-05T02:00:00.000Z');

    const local = getLocalDateParts(utc, 'Asia/Ho_Chi_Minh');
    expect(local.dateStr).toBe('2026-12-05');
    expect(local.hhmm).toBe('09:00');
    expect(local.dayOfWeek).toBe(6); // Saturday 2026-12-05
  });

  it('handles 1440 (24:00 end of day) as midnight of next local day', () => {
    const endOfDay = localDateMinuteToUtc('2026-12-05', 1440, 'Asia/Ho_Chi_Minh');
    expect(endOfDay.toISOString()).toBe('2026-12-05T17:00:00.000Z');
  });

  it('handles DST timezones accurately (America/New_York winter UTC-5 vs summer UTC-4)', () => {
    const winter = localDateMinuteToUtc('2026-01-15', 9 * 60, 'America/New_York');
    expect(winter.toISOString()).toBe('2026-01-15T14:00:00.000Z');

    const summer = localDateMinuteToUtc('2026-07-15', 9 * 60, 'America/New_York');
    expect(summer.toISOString()).toBe('2026-07-15T13:00:00.000Z');
  });

  it('computes dayOfWeek and validates IANA timezone names', () => {
    expect(getDayOfWeekForLocalDate('2026-12-06', 'Asia/Ho_Chi_Minh')).toBe(0); // Sunday
    expect(isValidIanaTimeZone('Asia/Ho_Chi_Minh')).toBe(true);
    expect(isValidIanaTimeZone('Invalid/Timezone')).toBe(false);
  });
});
