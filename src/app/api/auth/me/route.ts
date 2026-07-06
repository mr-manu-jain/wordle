import { NextRequest, NextResponse } from "next/server";
import { dbConnect } from "@/lib/mongodb";
import { User } from "@/models/User";
import { getSessionUsername } from "@/lib/auth";

export const dynamic = "force-dynamic";

/**
 * GET /api/auth/me — { user: { username } } when signed in, else
 * { user: null }. Confirms the account still exists in the database.
 */
export async function GET(req: NextRequest) {
  try {
    const username = getSessionUsername(req);
    if (!username) return NextResponse.json({ user: null });

    await dbConnect();
    const exists = await User.exists({ username });
    return NextResponse.json({ user: exists ? { username } : null });
  } catch (err) {
    console.error("GET /api/auth/me failed:", err);
    return NextResponse.json({ user: null });
  }
}
