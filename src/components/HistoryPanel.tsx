"use client";

import { useEffect, useState } from "react";
import { Globe, History, LayoutGrid, Loader2, X } from "lucide-react";
import { flagEmoji } from "@/lib/client";

interface HistoryEntry {
  id: string;
  game: "wordle" | "worldle";
  mode: "daily" | "practice";
  day: number;
  won: boolean;
  guesses: number;
  answer: string;
  answerCode: string | null;
  playedAt: string;
}

interface HistoryPanelProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Right-hand slide-out drawer listing every finished game — result,
 * attempts used and the correct answer. Fetches fresh on each open.
 */
export default function HistoryPanel({ open, onClose }: HistoryPanelProps) {
  const [entries, setEntries] = useState<HistoryEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setEntries(null);
    setError(null);
    (async () => {
      try {
        const res = await fetch("/api/history?limit=100");
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        if (!cancelled) setEntries(data.entries);
      } catch {
        if (!cancelled) setError("Couldn't load history.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open]);

  // Close on Escape while open.
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

  return (
    <>
      {/* Backdrop */}
      <div
        aria-hidden
        onClick={onClose}
        className={`fixed inset-0 z-40 bg-black/40 transition-opacity duration-300 ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />

      {/* Drawer */}
      <aside
        aria-label="Game history"
        aria-hidden={!open}
        className={`fixed inset-y-0 right-0 z-50 flex w-80 max-w-[85vw] flex-col border-l border-line bg-background shadow-2xl transition-transform duration-300 ${
          open ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <History size={16} /> Game history
          </h2>
          <button
            onClick={onClose}
            aria-label="Close history"
            className="rounded-full p-1.5 text-muted hover:bg-foreground/10 hover:text-foreground"
          >
            <X size={17} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {error && (
            <p className="p-6 text-center text-sm text-muted">{error}</p>
          )}

          {!entries && !error && (
            <div className="flex justify-center py-10">
              <Loader2 className="animate-spin text-muted" size={22} />
            </div>
          )}

          {entries && entries.length === 0 && (
            <p className="p-6 text-center text-sm text-muted">
              No finished games yet — results will show up here as soon as
              you complete a round.
            </p>
          )}

          {entries &&
            entries.map((e) => (
              <div
                key={e.id}
                className="flex items-center gap-2.5 border-b border-line px-4 py-2.5"
              >
                <span className="text-muted" title={e.game}>
                  {e.game === "wordle" ? (
                    <LayoutGrid size={15} />
                  ) : (
                    <Globe size={15} />
                  )}
                </span>

                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold">
                    {e.game === "wordle" ? (
                      <span className="font-mono uppercase tracking-wider">
                        {e.answer}
                      </span>
                    ) : (
                      <>
                        {e.answerCode && `${flagEmoji(e.answerCode)} `}
                        {e.answer}
                      </>
                    )}
                  </div>
                  <div className="text-[11px] text-muted">
                    {e.mode === "daily" ? `Daily #${e.day}` : "Practice"} ·{" "}
                    {formatDate(e.playedAt)}
                  </div>
                </div>

                <span
                  className={`text-sm font-bold ${
                    e.won ? "text-correct" : "text-red-500"
                  }`}
                  title={e.won ? `Won in ${e.guesses} guesses` : "Lost"}
                >
                  {e.won ? `${e.guesses}/6` : "✗"}
                </span>
              </div>
            ))}
        </div>
      </aside>
    </>
  );
}
