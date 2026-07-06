/** Result of a single letter in a guess. */
export type LetterResult = "correct" | "present" | "absent";

export const WORD_LENGTH = 5;
export const MAX_ATTEMPTS = 6;

/**
 * Score a guess against the answer, Wordle-style.
 *
 * Two passes are required to handle duplicate letters correctly:
 *  1. Mark exact-position matches (green) and count the answer's
 *     remaining unmatched letters.
 *  2. Mark misplaced letters (yellow) only while unmatched copies of
 *     that letter remain; everything else is gray.
 *
 * e.g. answer "ROBOT", guess "OOZES" → first O is "present",
 * second O is "correct"… never more yellows than available letters.
 */
export function evaluateGuess(guess: string, answer: string): LetterResult[] {
  const g = guess.toLowerCase();
  const a = answer.toLowerCase();

  const result: LetterResult[] = new Array(WORD_LENGTH).fill("absent");
  const remaining: Record<string, number> = {};

  // Pass 1: greens + tally unmatched answer letters.
  for (let i = 0; i < WORD_LENGTH; i++) {
    if (g[i] === a[i]) {
      result[i] = "correct";
    } else {
      remaining[a[i]] = (remaining[a[i]] ?? 0) + 1;
    }
  }

  // Pass 2: yellows, consuming the remaining tally.
  for (let i = 0; i < WORD_LENGTH; i++) {
    if (result[i] === "correct") continue;
    if (remaining[g[i]] > 0) {
      result[i] = "present";
      remaining[g[i]] -= 1;
    }
  }

  return result;
}
