"use client";

import { useState } from "react";
import { Globe, LayoutGrid, Loader2, Lock, User } from "lucide-react";

export interface SessionUser {
  username: string;
}

interface LoginScreenProps {
  onLogin: (user: SessionUser) => void;
}

/**
 * Full-page sign-in / sign-up gate shown until a session exists.
 * Posts to /api/auth/login or /api/auth/register; both set the
 * httpOnly session cookie on success.
 */
export default function LoginScreen({ onLogin }: LoginScreenProps) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Something went wrong — try again.");
        return;
      }
      onLogin(data.user);
    } catch {
      setError("Couldn't reach the server — try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4">
      <div className="w-full max-w-sm animate-rise">
        {/* Branding */}
        <div className="mb-8 text-center">
          <div className="mb-3 flex items-center justify-center gap-2 text-muted">
            <LayoutGrid size={22} />
            <Globe size={22} />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight">
            Daily Games
          </h1>
          <p className="mt-1 text-sm text-muted">
            Wordle &amp; Worldle — sign in to play and track your streaks.
          </p>
        </div>

        <form
          onSubmit={submit}
          className="rounded-2xl border border-line bg-card p-6 shadow-sm"
        >
          <h2 className="mb-4 text-base font-bold">
            {mode === "login" ? "Sign in" : "Create your account"}
          </h2>

          <label className="mb-1.5 block text-xs font-semibold text-muted">
            Username
          </label>
          <div className="relative mb-4">
            <User
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
            />
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. manu"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              required
              className="w-full rounded-lg border border-line bg-background py-2.5 pl-9 pr-3 text-sm font-medium outline-none transition-colors focus:border-foreground/50"
            />
          </div>

          <label className="mb-1.5 block text-xs font-semibold text-muted">
            Password
          </label>
          <div className="relative mb-5">
            <Lock
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
            />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === "register" ? "At least 6 characters" : "••••••••"}
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
              required
              className="w-full rounded-lg border border-line bg-background py-2.5 pl-9 pr-3 text-sm font-medium outline-none transition-colors focus:border-foreground/50"
            />
          </div>

          {error && (
            <p className="mb-4 rounded-lg bg-present/15 px-3 py-2 text-xs font-semibold text-present animate-rise">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="flex w-full items-center justify-center rounded-lg bg-foreground py-2.5 text-sm font-bold text-background transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {busy ? (
              <Loader2 size={18} className="animate-spin" />
            ) : mode === "login" ? (
              "Sign in"
            ) : (
              "Create account"
            )}
          </button>

          <p className="mt-4 text-center text-xs text-muted">
            {mode === "login" ? (
              <>
                No account yet?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setMode("register");
                    setError(null);
                  }}
                  className="font-bold text-foreground hover:underline"
                >
                  Create one
                </button>
              </>
            ) : (
              <>
                Already have an account?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setError(null);
                  }}
                  className="font-bold text-foreground hover:underline"
                >
                  Sign in
                </button>
              </>
            )}
          </p>
        </form>
      </div>
    </div>
  );
}
