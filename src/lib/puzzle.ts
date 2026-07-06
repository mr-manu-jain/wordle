/**
 * Puzzle identifiers, shared by both games.
 *
 * "daily-<dayIndex>"    — the one shared daily puzzle (counts for stats)
 * "practice-<order>"    — an extra game on demand; <order> is the target
 *                         document's shuffled `order` index. Knowing the
 *                         index reveals nothing without database access.
 */

export type PuzzleMode = "daily" | "practice";

export interface ParsedPuzzle {
  mode: PuzzleMode;
  index: number;
}

export const dailyPuzzleId = (day: number) => `daily-${day}`;
export const practicePuzzleId = (order: number) => `practice-${order}`;

/**
 * Parse a client-supplied puzzle id. A missing id falls back to today's
 * daily puzzle (backwards compatibility with pre-practice-mode clients).
 */
export function parsePuzzleId(
  id: unknown,
  fallbackDay: number
): ParsedPuzzle | null {
  if (id === undefined || id === null || id === "") {
    return { mode: "daily", index: fallbackDay };
  }
  if (typeof id !== "string") return null;
  const match = /^(daily|practice)-(\d{1,9})$/.exec(id);
  if (!match) return null;
  return { mode: match[1] as PuzzleMode, index: Number(match[2]) };
}
