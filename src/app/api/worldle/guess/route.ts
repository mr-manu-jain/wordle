import { NextRequest, NextResponse } from "next/server";
import { dbConnect } from "@/lib/mongodb";
import { getSessionUsername } from "@/lib/auth";
import { currentDayIndex } from "@/lib/daily";
import {
  getFunFactCached,
  resolveCountryPuzzle,
} from "@/lib/dailyCountry";
import {
  haversineKm,
  initialBearingDeg,
  bearingToCompass,
  proximityPercent,
} from "@/lib/geo";
import { recordGameHistory } from "@/lib/history";
import { parsePuzzleId } from "@/lib/puzzle";
import { MAX_ATTEMPTS } from "@/lib/wordle";
import { Country } from "@/models/Country";

/**
 * POST /api/worldle/guess
 * Body: { puzzleId?: string, code: string, attempt: number }
 *
 * puzzleId is "daily-<day>" or "practice-<order>" (missing = today's
 * daily). Distance (Haversine) and direction (initial bearing) are
 * computed capital-to-capital, server-side. On game over the response
 * also carries the answer and an LLM-generated fun fact (cached in
 * MongoDB), and the game is recorded to the user's history.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const code =
      typeof body?.code === "string" ? body.code.trim().toUpperCase() : "";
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
    if (!/^[A-Z]{2}$/.test(code)) {
      return NextResponse.json(
        { valid: false, error: "Invalid country code" },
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

    const guessed = await Country.findOne({ code }).lean();
    if (!guessed) {
      return NextResponse.json({ valid: false, error: "Unknown country" });
    }

    const target = await resolveCountryPuzzle(parsed);
    if (!target) {
      return NextResponse.json(
        { error: "Puzzle not found — did you run `npm run seed`?" },
        { status: 500 }
      );
    }

    const correct = guessed.code === target.code;
    const gameOver = correct || attempt >= MAX_ATTEMPTS;

    // Capital-to-capital distance (Haversine) and direction (bearing).
    const distanceKm = correct
      ? 0
      : Math.round(
          haversineKm(guessed.lat, guessed.lng, target.lat, target.lng)
        );
    const bearingDeg = correct
      ? 0
      : Math.round(
          initialBearingDeg(guessed.lat, guessed.lng, target.lat, target.lng)
        );
    const compass = correct
      ? { direction: "", arrow: "🎯" }
      : bearingToCompass(bearingDeg);

    // Once the game is over: fun fact (LLM, cached) + history entry.
    let funFact: string | null = null;
    if (gameOver) {
      funFact = await getFunFactCached(target);

      const username = getSessionUsername(req);
      if (username) {
        await recordGameHistory({
          userId: username,
          game: "worldle",
          mode: parsed.mode,
          day,
          won: correct,
          guesses: attempt,
          answer: target.name,
          answerCode: target.code,
        });
      }
    }

    return NextResponse.json({
      valid: true,
      day,
      mode: parsed.mode,
      correct,
      gameOver,
      guess: {
        name: guessed.name,
        code: guessed.code,
        capital: guessed.capital,
      },
      distanceKm,
      bearingDeg,
      direction: compass.direction,
      arrow: compass.arrow,
      proximity: correct ? 100 : proximityPercent(distanceKm),
      ...(gameOver
        ? {
            answer: {
              name: target.name,
              code: target.code,
              capital: target.capital,
            },
            funFact,
          }
        : {}),
    });
  } catch (err) {
    console.error("POST /api/worldle/guess failed:", err);
    return NextResponse.json(
      { error: "Failed to score guess" },
      { status: 500 }
    );
  }
}
