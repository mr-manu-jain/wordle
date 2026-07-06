import { NextRequest, NextResponse } from "next/server";
import { dbConnect } from "@/lib/mongodb";
import { GameStats } from "@/models/GameStats";
import { getSessionUsername } from "@/lib/auth";
import { MAX_ATTEMPTS } from "@/lib/wordle";

export const dynamic = "force-dynamic";

const GAMES = ["wordle", "worldle"] as const;
type Game = (typeof GAMES)[number];

const emptyDistribution = () =>
  Object.fromEntries(
    Array.from({ length: MAX_ATTEMPTS }, (_, i) => [String(i + 1), 0])
  );

const emptyStats = (userId: string, game: Game) => ({
  userId,
  game,
  gamesPlayed: 0,
  gamesWon: 0,
  currentStreak: 0,
  maxStreak: 0,
  guessDistribution: emptyDistribution(),
  lastCompletedDay: null,
});

/**
 * GET /api/stats?game=wordle|worldle
 * Stats for the signed-in user (from the session cookie).
 * The GameStats `userId` field stores the username.
 */
export async function GET(req: NextRequest) {
  try {
    const username = getSessionUsername(req);
    if (!username) {
      return NextResponse.json({ error: "Not signed in" }, { status: 401 });
    }

    const game = req.nextUrl.searchParams.get("game") as Game;
    if (!GAMES.includes(game)) {
      return NextResponse.json(
        { error: "game must be wordle or worldle" },
        { status: 400 }
      );
    }

    await dbConnect();
    const doc = await GameStats.findOne({ userId: username, game });

    return NextResponse.json({
      stats: doc
        ? doc.toObject({ flattenMaps: true })
        : emptyStats(username, game),
    });
  } catch (err) {
    console.error("GET /api/stats failed:", err);
    return NextResponse.json(
      { error: "Failed to load stats" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/stats
 * Body: { game: "wordle"|"worldle", day: number, won: boolean,
 *         guesses: number }   — the user comes from the session cookie.
 *
 * Records a finished daily puzzle. Idempotent per (user, game, day):
 * replaying the same day (e.g. after a page refresh) changes nothing.
 * Streak rule: a win extends the streak only if the previous completed
 * day was exactly day - 1; a loss resets it to zero.
 */
export async function POST(req: NextRequest) {
  try {
    const username = getSessionUsername(req);
    if (!username) {
      return NextResponse.json({ error: "Not signed in" }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const game = body?.game as Game;
    const day = Number(body?.day);
    const won = Boolean(body?.won);
    const guesses = Number(body?.guesses);

    if (
      !GAMES.includes(game) ||
      !Number.isInteger(day) ||
      !Number.isInteger(guesses) ||
      guesses < 1 ||
      guesses > MAX_ATTEMPTS
    ) {
      return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
    }

    await dbConnect();

    let doc = await GameStats.findOne({ userId: username, game });
    if (!doc) doc = new GameStats({ userId: username, game });

    // Already recorded this day — return current stats unchanged.
    if (doc.lastCompletedDay === day) {
      return NextResponse.json({
        stats: doc.toObject({ flattenMaps: true }),
        recorded: false,
      });
    }

    doc.gamesPlayed += 1;
    if (won) {
      doc.gamesWon += 1;
      doc.currentStreak =
        doc.lastCompletedDay === day - 1 ? doc.currentStreak + 1 : 1;
      doc.maxStreak = Math.max(doc.maxStreak, doc.currentStreak);
      const key = String(guesses);
      doc.guessDistribution.set(key, (doc.guessDistribution.get(key) ?? 0) + 1);
    } else {
      doc.currentStreak = 0;
    }
    doc.lastCompletedDay = day;
    await doc.save();

    return NextResponse.json({
      stats: doc.toObject({ flattenMaps: true }),
      recorded: true,
    });
  } catch (err) {
    console.error("POST /api/stats failed:", err);
    return NextResponse.json(
      { error: "Failed to save stats" },
      { status: 500 }
    );
  }
}
