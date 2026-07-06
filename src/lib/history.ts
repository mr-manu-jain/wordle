import { GameHistory } from "@/models/GameHistory";
import type { PuzzleMode } from "./puzzle";

export interface HistoryEntry {
  userId: string;
  game: "wordle" | "worldle";
  mode: PuzzleMode;
  day: number;
  won: boolean;
  guesses: number;
  answer: string;
  answerCode?: string;
}

/**
 * Record a finished game. Daily games are upserted on
 * (user, game, day) so a replayed final request (page refresh,
 * network retry) can't duplicate the entry; every practice game
 * is its own row. Best-effort: failures are logged, never thrown.
 */
export async function recordGameHistory(entry: HistoryEntry): Promise<void> {
  try {
    if (entry.mode === "daily") {
      await GameHistory.updateOne(
        {
          userId: entry.userId,
          game: entry.game,
          mode: "daily",
          day: entry.day,
        },
        {
          $setOnInsert: {
            won: entry.won,
            guesses: entry.guesses,
            answer: entry.answer,
            answerCode: entry.answerCode,
          },
        },
        { upsert: true }
      );
    } else {
      await GameHistory.create(entry);
    }
  } catch (err) {
    console.error("recordGameHistory failed:", err);
  }
}
