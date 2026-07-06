/**
 * Deterministic daily puzzle selection.
 *
 * Every calendar day (in the server's local timezone) maps to an
 * incrementing integer index. The daily word/country is the document
 * whose `order` field equals `dayIndex % collectionSize`, so:
 *   - everyone hitting the server on the same day gets the same puzzle
 *   - no cron job or daily-flagging is needed
 *   - the sequence only repeats after the whole collection is exhausted
 *     (the seed script shuffles `order` so days aren't alphabetical).
 */

/** Day 0 of the puzzle calendar. */
const EPOCH_UTC = Date.UTC(2026, 0, 1); // 2026-01-01

const MS_PER_DAY = 86_400_000;

/** Index of today's puzzle, rolling over at local midnight. */
export function currentDayIndex(now: Date = new Date()): number {
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.floor((todayUtc - EPOCH_UTC) / MS_PER_DAY);
}

/** Non-negative modulo, safe even if dayIndex is negative. */
export function dailyOrder(dayIndex: number, collectionSize: number): number {
  return ((dayIndex % collectionSize) + collectionSize) % collectionSize;
}
