"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, History, Loader2 } from "lucide-react";
import Header, { type GameTab } from "@/components/Header";
import HistoryPanel from "@/components/HistoryPanel";
import LoginScreen, { type SessionUser } from "@/components/LoginScreen";
import WordleGame from "@/components/wordle/WordleGame";
import WorldleGame from "@/components/worldle/WorldleGame";

const TAB_KEY = "daily-games:tab";

/**
 * Single-page shell for both games, gated behind login.
 *
 * Both game components stay mounted the whole time — switching tabs only
 * toggles visibility — so in-progress boards, typed input, etc. survive
 * tab switches. They are keyed by username so switching accounts starts
 * from that user's own saved progress.
 */
export default function Home() {
  const [tab, setTab] = useState<GameTab>("wordle");
  const [user, setUser] = useState<SessionUser | null>(null);
  /** True once the session check has completed (either way). */
  const [authChecked, setAuthChecked] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem(TAB_KEY);
    if (saved === "wordle" || saved === "worldle") setTab(saved);

    (async () => {
      try {
        const res = await fetch("/api/auth/me");
        const data = await res.json();
        setUser(data.user ?? null);
      } catch {
        setUser(null);
      } finally {
        setAuthChecked(true);
      }
    })();
  }, []);

  const switchTab = (next: GameTab) => {
    setTab(next);
    localStorage.setItem(TAB_KEY, next);
  };

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    setUser(null);
  };

  if (!authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="animate-spin text-muted" size={26} />
      </div>
    );
  }

  if (!user) {
    return <LoginScreen onLogin={setUser} />;
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header
        activeTab={tab}
        onTabChange={switchTab}
        username={user.username}
        onLogout={logout}
      />

      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col px-4 pb-6">
        <section
          key={`wordle-${user.username}`}
          className={tab === "wordle" ? "flex flex-1 flex-col" : "hidden"}
        >
          <WordleGame active={tab === "wordle"} username={user.username} />
        </section>
        <section
          key={`worldle-${user.username}`}
          className={tab === "worldle" ? "flex flex-1 flex-col" : "hidden"}
        >
          <WorldleGame active={tab === "worldle"} username={user.username} />
        </section>
      </main>

      {/* Edge handle that expands the game-history pane on the right. */}
      <button
        onClick={() => setHistoryOpen(true)}
        aria-label="Open game history"
        title="Game history"
        className="fixed right-0 top-1/2 z-30 flex -translate-y-1/2 flex-col items-center gap-1 rounded-l-xl border border-r-0 border-line bg-card px-1.5 py-3 text-muted shadow-md transition-colors hover:text-foreground"
      >
        <History size={15} />
        <ChevronLeft size={14} />
      </button>

      <HistoryPanel open={historyOpen} onClose={() => setHistoryOpen(false)} />
    </div>
  );
}
