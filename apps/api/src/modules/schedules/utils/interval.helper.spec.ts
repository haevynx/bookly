import {
  generateCandidateSlots,
  intersectIntervals,
  isIntervalContained,
  subtractIntervals,
} from './interval.helper';

const MIN = 60_000;
const DAY_ANCHOR = Date.UTC(2026, 11, 5, 0, 0, 0); // 2026-12-05T00:00:00Z

describe('interval.helper (Availability math)', () => {
  it('intersects branch operating hours and staff shift', () => {
    const branch = { startMs: DAY_ANCHOR + 8 * 60 * MIN, endMs: DAY_ANCHOR + 21 * 60 * MIN };
    const staff = { startMs: DAY_ANCHOR + 9 * 60 * MIN, endMs: DAY_ANCHOR + 18 * 60 * MIN };

    expect(intersectIntervals(branch, staff)).toEqual({
      startMs: DAY_ANCHOR + 9 * 60 * MIN,
      endMs: DAY_ANCHOR + 18 * 60 * MIN,
    });
  });

  it('subtracts break, time-off, and existing booking with buffer accurately', () => {
    const base = [{ startMs: DAY_ANCHOR + 9 * 60 * MIN, endMs: DAY_ANCHOR + 14 * 60 * MIN }];
    const blocked = [
      // Existing booking 10:00-10:30 + 5m buffer -> occupied [10:00, 10:35)
      { startMs: DAY_ANCHOR + 10 * 60 * MIN, endMs: DAY_ANCHOR + (10 * 60 + 35) * MIN },
      // Lunch break 12:00-13:00
      { startMs: DAY_ANCHOR + 12 * 60 * MIN, endMs: DAY_ANCHOR + 13 * 60 * MIN },
    ];

    const free = subtractIntervals(base, blocked);
    expect(free).toEqual([
      { startMs: DAY_ANCHOR + 9 * 60 * MIN, endMs: DAY_ANCHOR + 10 * 60 * MIN },
      { startMs: DAY_ANCHOR + (10 * 60 + 35) * MIN, endMs: DAY_ANCHOR + 12 * 60 * MIN },
      { startMs: DAY_ANCHOR + 13 * 60 * MIN, endMs: DAY_ANCHOR + 14 * 60 * MIN },
    ]);

    // Generate 30m service + 5m buffer on 15m grid
    const slots = generateCandidateSlots(free, {
      dayAnchorUtcMs: DAY_ANCHOR,
      slotIntervalMinutes: 15,
      totalDurationMinutes: 30,
      bufferAfterMinutes: 5,
    });

    const startMinutes = slots.map((s) => (s.startMs - DAY_ANCHOR) / MIN);
    // [09:00, 10:00) -> 09:00 (09:35<=10:00), 09:15 (09:50<=10:00); 09:30 needs 10:05 -> excluded!
    // [10:35, 12:00) -> grid aligns to 10:45 (11:20), 11:00 (11:35), 11:15 (11:50); 11:30 needs 12:05 -> excluded!
    // [13:00, 14:00) -> 13:00 (13:35), 13:15 (13:50)
    expect(startMinutes).toEqual([
      9 * 60,
      9 * 60 + 15,
      10 * 60 + 45,
      11 * 60,
      11 * 60 + 15,
      13 * 60,
      13 * 60 + 15,
    ]);
  });

  it('checks exact containment with half-open [) boundaries', () => {
    const free = [
      { startMs: DAY_ANCHOR + 9 * 60 * MIN, endMs: DAY_ANCHOR + 10 * 60 * MIN },
    ];
    expect(
      isIntervalContained(free, {
        startMs: DAY_ANCHOR + 9 * 60 * MIN,
        endMs: DAY_ANCHOR + 10 * 60 * MIN,
      }),
    ).toBe(true);
    expect(
      isIntervalContained(free, {
        startMs: DAY_ANCHOR + (9 * 60 + 30) * MIN,
        endMs: DAY_ANCHOR + (10 * 60 + 5) * MIN,
      }),
    ).toBe(false);
  });
});
