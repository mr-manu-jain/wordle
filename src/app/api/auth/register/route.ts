import { NextRequest, NextResponse } from "next/server";
import { dbConnect } from "@/lib/mongodb";
import { User } from "@/models/User";
import {
  createSessionToken,
  hashPassword,
  MIN_PASSWORD_LENGTH,
  SESSION_COOKIE,
  sessionCookieOptions,
  USERNAME_PATTERN,
} from "@/lib/auth";

/**
 * POST /api/auth/register
 * Body: { username: string, password: string }
 *
 * Creates an account and signs the user in (sets the session cookie).
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const username =
      typeof body?.username === "string"
        ? body.username.trim().toLowerCase()
        : "";
    const password = typeof body?.password === "string" ? body.password : "";

    if (!USERNAME_PATTERN.test(username)) {
      return NextResponse.json(
        {
          error:
            "Username must be 3-20 characters: letters, numbers, - or _.",
        },
        { status: 400 }
      );
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      return NextResponse.json(
        { error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.` },
        { status: 400 }
      );
    }

    await dbConnect();

    try {
      await User.create({ username, passwordHash: await hashPassword(password) });
    } catch (err: unknown) {
      // 11000 = duplicate key (username already taken).
      if ((err as { code?: number })?.code === 11000) {
        return NextResponse.json(
          { error: "That username is already taken." },
          { status: 409 }
        );
      }
      throw err;
    }

    const res = NextResponse.json({ user: { username } });
    res.cookies.set(SESSION_COOKIE, createSessionToken(username), sessionCookieOptions);
    return res;
  } catch (err) {
    console.error("POST /api/auth/register failed:", err);
    return NextResponse.json({ error: "Registration failed" }, { status: 500 });
  }
}
