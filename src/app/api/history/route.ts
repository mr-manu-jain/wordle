import { NextRequest, NextResponse } from "next/server";
import { dbConnect } from "@/lib/mongodb";
import { getSessionUsername } from "@/lib/auth";
import { GameHistory } from "@/models/GameHistory";

export const dynamic = "force-dynamic";

/**
 * GET /api/history?limit=50
 * The signed-in user's finished games (both games, daily + practice),
 * newest first — including each game's correct answer.
 */
export async function GET(req: NextRequest) {
  try {
    const username = getSessionUsername(req);
    if (!username) {
      return NextResponse.json({ error: "Not signed in" }, { status: 401 });
    }

    const limit = Math.min(
      Math.max(Number(req.nextUrl.searchParams.get("limit")) || 50, 1),
      200
    );

    await dbConnect();
    const docs = await GameHistory.find({ userId: username })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    return NextResponse.json({
      entries: docs.map((d) => ({
        id: String(d._id),
        game: d.game,
        mode: d.mode,
        day: d.day,
        won: d.won,
        guesses: d.guesses,
        answer: d.answer,
        answerCode: d.answerCode ?? null,
        playedAt: d.createdAt,
      })),
    });
  } catch (err) {
    console.error("GET /api/history failed:", err);
    return NextResponse.json(
      { error: "Failed to load history" },
      { status: 500 }
    );
  }
}
