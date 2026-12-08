// Day periods (Morning / Afternoon / Evening / Night). The table lives in
// config.js (DAY_PERIODS), so times and names can be tuned without touching code.

/**
 * Builds a function minuteOfDay -> period object.
 * A period runs from its `start` until the next period's start. Minutes before
 * the earliest start (00:00-05:59) belong to the last period, which is how
 * Night wraps around midnight.
 */
export function createPeriodResolver(periods) {
  const sorted = [...periods].sort((a, b) => a.start - b.start);
  return function getPeriod(minuteOfDay) {
    let found = sorted[sorted.length - 1];
    for (const p of sorted) {
      if (p.start <= minuteOfDay) found = p;
    }
    return found;
  };
}
