import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/mongodb";
import { randomPracticeCountryOrder } from "@/lib/dailyCountry";
import { practicePuzzleId } from "@/lib/puzzle";

/**
 * POST /api/worldle/new — start an extra (practice) Worldle round.
 * Returns only an opaque puzzle id; the target country stays server-side.
 */
export async function POST() {
  try {
    await dbConnect();
    const order = await randomPracticeCountryOrder();
    if (order === null) {
      return NextResponse.json(
        { error: "No countries found — did you run `npm run seed`?" },
        { status: 500 }
      );
    }
    return NextResponse.json({
      puzzleId: practicePuzzleId(order),
      mode: "practice",
    });
  } catch (err) {
    console.error("POST /api/worldle/new failed:", err);
    return NextResponse.json(
      { error: "Failed to start a new game" },
      { status: 500 }
    );
  }
}
