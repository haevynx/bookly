export interface TimeInterval {
  startMs: number;
  endMs: number;
}

export interface SlotCandidate {
  startMs: number;
  endMs: number;
  occupiedEndMs: number;
}

export function intervalsOverlap(a: TimeInterval, b: TimeInterval): boolean {
  return a.startMs < b.endMs && b.startMs < a.endMs;
}

export function intersectIntervals(
  a: TimeInterval,
  b: TimeInterval,
): TimeInterval | null {
  const startMs = Math.max(a.startMs, b.startMs);
  const endMs = Math.min(a.endMs, b.endMs);
  return startMs < endMs ? { startMs, endMs } : null;
}

/**
 * Subtracts a list of blocked half-open intervals [startMs, endMs) from base intervals.
 * Used to remove breaks, branch closures, staff time-offs, past cutoff, and existing bookings.
 */
export function subtractIntervals(
  baseIntervals: TimeInterval[],
  blockedIntervals: TimeInterval[],
): TimeInterval[] {
  let result = baseIntervals.filter((i) => i.startMs < i.endMs);

  for (const blocked of blockedIntervals) {
    if (blocked.startMs >= blocked.endMs) {
      continue;
    }

    const next: TimeInterval[] = [];
    for (const current of result) {
      if (!intervalsOverlap(current, blocked)) {
        next.push(current);
        continue;
      }

      if (current.startMs < blocked.startMs) {
        next.push({ startMs: current.startMs, endMs: blocked.startMs });
      }
      if (blocked.endMs < current.endMs) {
        next.push({ startMs: blocked.endMs, endMs: current.endMs });
      }
    }
    result = next;
  }

  return result.sort((a, b) => a.startMs - b.startMs);
}

/**
 * Checks whether a requested [startMs, occupiedEndMs) fits completely inside at least one free interval.
 */
export function isIntervalContained(
  freeIntervals: TimeInterval[],
  requested: TimeInterval,
): boolean {
  return freeIntervals.some(
    (free) =>
      free.startMs <= requested.startMs && requested.endMs <= free.endMs,
  );
}

/**
 * Generates candidate booking slots from free intervals on a clean grid aligned
 * to `dayAnchorUtcMs` + multiples of `slotIntervalMinutes`.
 * Both service duration and trailing buffer must fit inside the free interval.
 */
export function generateCandidateSlots(
  freeIntervals: TimeInterval[],
  options: {
    dayAnchorUtcMs: number;
    slotIntervalMinutes: number;
    totalDurationMinutes: number;
    bufferAfterMinutes: number;
  },
): SlotCandidate[] {
  const stepMs = options.slotIntervalMinutes * 60_000;
  const durationMs = options.totalDurationMinutes * 60_000;
  const occupiedMs =
    (options.totalDurationMinutes + options.bufferAfterMinutes) * 60_000;

  const slots: SlotCandidate[] = [];

  for (const interval of freeIntervals) {
    if (interval.endMs - interval.startMs < occupiedMs) {
      continue;
    }

    const offsetFromAnchor = interval.startMs - options.dayAnchorUtcMs;
    const firstStepIndex = Math.ceil(offsetFromAnchor / stepMs);
    let cursorMs = options.dayAnchorUtcMs + firstStepIndex * stepMs;

    while (cursorMs + occupiedMs <= interval.endMs) {
      slots.push({
        startMs: cursorMs,
        endMs: cursorMs + durationMs,
        occupiedEndMs: cursorMs + occupiedMs,
      });
      cursorMs += stepMs;
    }
  }

  return slots;
}
