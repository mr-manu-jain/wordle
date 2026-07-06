import { NextRequest, NextResponse } from "next/server";
import { dbConnect } from "@/lib/mongodb";
import { User } from "@/models/User";
import {
  createSessionToken,
  SESSION_COOKIE,
  sessionCookieOptions,
  verifyPassword,
} from "@/lib/auth";

/**
 * POST /api/auth/login
 * Body: { username: string, password: string }
 *
 * The error message is identical for "no such user" and "wrong password"
 * so the endpoint doesn't reveal which usernames exist.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const username =
      typeof body?.username === "string"
        ? body.username.trim().toLowerCase()
        : "";
    const password = typeof body?.password === "string" ? body.password : "";

    if (!username || !password) {
      return NextResponse.json(
        { error: "Username and password are required." },
        { status: 400 }
      );
    }

    await dbConnect();
    const user = await User.findOne({ username });
    const ok = user && (await verifyPassword(password, user.passwordHash));

    if (!ok) {
      return NextResponse.json(
        { error: "Invalid username or password." },
        { status: 401 }
      );
    }

    const res = NextResponse.json({ user: { username } });
    res.cookies.set(SESSION_COOKIE, createSessionToken(username), sessionCookieOptions);
    return res;
  } catch (err) {
    console.error("POST /api/auth/login failed:", err);
    return NextResponse.json({ error: "Login failed" }, { status: 500 });
  }
}
