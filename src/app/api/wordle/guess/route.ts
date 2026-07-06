import { NextRequest, NextResponse } from "next/server";
import { dbConnect } from "@/lib/mongodb";
import { Word } from "@/models/Word";
import { getSessionUsername } from "@/lib/auth";
import { currentDayIndex } from "@/lib/daily";
import { getMeaningsCached, resolveWordPuzzle } from "@/lib/dailyWord";
import type { WordMeaning } from "@/lib/dictionary";
import { recordGameHistory } from "@/lib/history";
import { parsePuzzleId } from "@/lib/puzzle";
import { evaluateGuess, MAX_ATTEMPTS, WORD_LENGTH } from "@/lib/wordle";

/**
 * POST /api/wordle/guess
 * Body: { puzzleId?: string, guess: string, attempt: number }
 *
 * puzzleId is "daily-<day>" or "practice-<order>" (missing = today's
 * daily). Guesses are validated and scored server-side; the answer and
 * its dictionary meaning are only included once the game is over.
 * Finished games are recorded to the signed-in user's history.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const guess =
      typeof body?.guess === "string" ? body.guess.trim().toLowerCase() : "";
    const attempt = Number(body?.attempt);
    const day = currentDayIndex();
    const parsed = parsePuzzleId(body?.puzzleId, day);

    if (!parsed) {
      return NextResponse.json(
        { valid: false, error: "Invalid puzzle id" },
        { status: 400 }
      );
    }
    if (parsed.mode === "daily" && parsed.index !== day) {
      return NextResponse.json(
        { valid: false, error: "This puzzle has expired — refresh the page" },
        { status: 400 }
      );
    }
    if (!new RegExp(`^[a-z]{${WORD_LENGTH}}$`).test(guess)) {
      return NextResponse.json(
        { valid: false, error: `Guess must be ${WORD_LENGTH} letters` },
        { status: 400 }
      );
    }
    if (!Number.isInteger(attempt) || attempt < 1 || attempt > MAX_ATTEMPTS) {
      return NextResponse.json(
        { valid: false, error: "Invalid attempt number" },
        { status: 400 }
      );
    }

    await dbConnect();

    // Reject words that aren't in the dictionary.
    const inDictionary = await Word.exists({ text: guess });
    if (!inDictionary) {
      return NextResponse.json({ valid: false, error: "Not in word list" });
    }

    const answerDoc = await resolveWordPuzzle(parsed);
    if (!answerDoc) {
      return NextResponse.json(
        { error: "Puzzle not found — did you run `npm run seed`?" },
        { status: 500 }
      );
    }

    const result = evaluateGuess(guess, answerDoc.text);
    const correct = result.every((r) => r === "correct");
    const gameOver = correct || attempt >= MAX_ATTEMPTS;

    // Once the game is over: fetch the meaning (cached in MongoDB) and
    // record the game in the signed-in user's history.
    let meanings: WordMeaning[] | undefined;
    if (gameOver) {
      meanings = await getMeaningsCached(answerDoc);

      const username = getSessionUsername(req);
      if (username) {
        await recordGameHistory({
          userId: username,
          game: "wordle",
          mode: parsed.mode,
          day,
          won: correct,
          guesses: attempt,
          answer: answerDoc.text,
        });
      }
    }

    return NextResponse.json({
      valid: true,
      day,
      mode: parsed.mode,
      result,
      correct,
      gameOver,
      // Reveal the answer only when there's nothing left to protect.
      ...(gameOver ? { answer: answerDoc.text, meanings } : {}),
    });
  } catch (err) {
    console.error("POST /api/wordle/guess failed:", err);
    return NextResponse.json(
      { error: "Failed to score guess" },
      { status: 500 }
    );
  }
}
