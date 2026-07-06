"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Loader2, X } from "lucide-react";
import type { GameTab } from "./Header";

interface Stats {
  gamesPlayed: number;
  gamesWon: number;
  currentStreak: number;
  maxStreak: number;
  guessDistribution: Record<string, number>;
}

interface StatsModalProps {
  game: GameTab;
  onClose: () => void;
}

/**
 * Personal stats for one game, loaded from /api/stats (session-based).
 *
 * Rendered through a portal to <body>: an ancestor with backdrop-filter
 * (the sticky header) would otherwise become the containing block for
 * position:fixed and pin this "fullscreen" overlay to the header strip.
 */
export default function StatsModal({ game, onClose }: StatsModalProps) {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/stats?game=${game}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Request failed");
        if (!cancelled) setStats(data.stats);
      } catch {
        if (!cancelled) setError("Couldn't load stats.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [game]);

  // Close on Escape.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const winPercent =
    stats && stats.gamesPlayed > 0
      ? Math.round((100 * stats.gamesWon) / stats.gamesPlayed)
      : 0;

  const distribution = Array.from({ length: 6 }, (_, i) => ({
    guesses: i + 1,
    count: stats?.guessDistribution?.[String(i + 1)] ?? 0,
  }));
  const maxCount = Math.max(1, ...distribution.map((d) => d.count));

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${game} statistics`}
        className="w-full max-w-sm rounded-2xl border border-line bg-card p-6 shadow-2xl animate-rise"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold capitalize">{game} statistics</h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="rounded-full p-1.5 text-muted hover:bg-foreground/10 hover:text-foreground"
          >
            <X size={18} />
          </button>
        </div>

        {error && <p className="py-8 text-center text-sm text-muted">{error}</p>}

        {!stats && !error && (
          <div className="flex justify-center py-8">
            <Loader2 className="animate-spin text-muted" size={22} />
          </div>
        )}

        {stats && (
          <>
            <div className="mb-6 grid grid-cols-4 gap-2 text-center">
              {[
                { value: stats.gamesPlayed, label: "Played" },
                { value: `${winPercent}%`, label: "Win rate" },
                { value: stats.currentStreak, label: "Streak" },
                { value: stats.maxStreak, label: "Best streak" },
              ].map(({ value, label }) => (
                <div key={label}>
                  <div className="text-2xl font-bold">{value}</div>
                  <div className="text-[11px] leading-tight text-muted">
                    {label}
                  </div>
                </div>
              ))}
            </div>

            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
              Guess distribution
            </h3>
            <div className="space-y-1">
              {distribution.map(({ guesses, count }) => (
                <div key={guesses} className="flex items-center gap-2 text-sm">
                  <span className="w-3 font-mono font-semibold">{guesses}</span>
                  <div className="flex-1">
                    <div
                      className="min-w-6 rounded-sm bg-correct px-1.5 py-0.5 text-right text-xs font-bold text-white"
                      style={{ width: `${Math.max(9, (100 * count) / maxCount)}%` }}
                    >
                      {count}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        <button
          onClick={onClose}
          className="mt-6 w-full rounded-lg bg-foreground py-2.5 text-sm font-bold text-background transition-opacity hover:opacity-90"
        >
          Close
        </button>
      </div>
    </div>,
    document.body
  );
}
