import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/mongodb";
import { Word } from "@/models/Word";
import { currentDayIndex } from "@/lib/daily";
import { dailyPuzzleId } from "@/lib/puzzle";
import { MAX_ATTEMPTS, WORD_LENGTH } from "@/lib/wordle";

export const dynamic = "force-dynamic";

/**
 * GET /api/wordle/daily
 *
 * Returns today's puzzle metadata — deliberately NOT the word itself,
 * so the answer never reaches the client until the game is over.
 */
export async function GET() {
  try {
    await dbConnect();
    const totalWords = await Word.countDocuments();

    const day = currentDayIndex();
    return NextResponse.json({
      game: "wordle",
      day,
      puzzleId: dailyPuzzleId(day),
      wordLength: WORD_LENGTH,
      maxAttempts: MAX_ATTEMPTS,
      totalWords,
    });
  } catch (err) {
    console.error("GET /api/wordle/daily failed:", err);
    return NextResponse.json(
      { error: "Failed to load daily puzzle" },
      { status: 500 }
    );
  }
}
