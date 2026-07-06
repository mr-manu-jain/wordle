import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/mongodb";
import { Country } from "@/models/Country";
import { currentDayIndex } from "@/lib/daily";
import { dailyPuzzleId } from "@/lib/puzzle";
import { MAX_ATTEMPTS } from "@/lib/wordle";

export const dynamic = "force-dynamic";

/**
 * GET /api/worldle/daily
 *
 * Puzzle metadata only — the target country stays server-side.
 */
export async function GET() {
  try {
    await dbConnect();
    const totalCountries = await Country.countDocuments();

    const day = currentDayIndex();
    return NextResponse.json({
      game: "worldle",
      day,
      puzzleId: dailyPuzzleId(day),
      maxAttempts: MAX_ATTEMPTS,
      totalCountries,
    });
  } catch (err) {
    console.error("GET /api/worldle/daily failed:", err);
    return NextResponse.json(
      { error: "Failed to load daily puzzle" },
      { status: 500 }
    );
  }
}
