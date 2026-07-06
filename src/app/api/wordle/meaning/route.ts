import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/mongodb";
import { getDailyWordDoc, getMeaningsCached } from "@/lib/dailyWord";

export const dynamic = "force-dynamic";

/**
 * GET /api/wordle/meaning
 *
 * Dictionary meanings of TODAY's word — but never the word itself, so a
 * finished game restored from localStorage (which already knows the
 * outcome, but predates the meanings feature or failed the lookup) can
 * backfill the definition without creating a new way to leak the answer.
 */
export async function GET() {
  try {
    await dbConnect();
    const doc = await getDailyWordDoc();
    if (!doc) {
      return NextResponse.json(
        { error: "No daily word found — did you run `npm run seed`?" },
        { status: 500 }
      );
    }

    return NextResponse.json({ meanings: await getMeaningsCached(doc) });
  } catch (err) {
    console.error("GET /api/wordle/meaning failed:", err);
    return NextResponse.json(
      { error: "Failed to load meaning" },
      { status: 500 }
    );
  }
}
