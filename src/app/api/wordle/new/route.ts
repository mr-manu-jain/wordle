import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/mongodb";
import { randomPracticeWordOrder } from "@/lib/dailyWord";
import { practicePuzzleId } from "@/lib/puzzle";

/**
 * POST /api/wordle/new — start an extra (practice) Wordle round.
 * Returns only an opaque puzzle id; the answer stays server-side.
 */
export async function POST() {
  try {
    await dbConnect();
    const order = await randomPracticeWordOrder();
    if (order === null) {
      return NextResponse.json(
        { error: "No words found — did you run `npm run seed`?" },
        { status: 500 }
      );
    }
    return NextResponse.json({
      puzzleId: practicePuzzleId(order),
      mode: "practice",
    });
  } catch (err) {
    console.error("POST /api/wordle/new failed:", err);
    return NextResponse.json(
      { error: "Failed to start a new game" },
      { status: 500 }
    );
  }
}
