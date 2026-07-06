"use client";

import type { CSSProperties } from "react";
import { MAX_ATTEMPTS, WORD_LENGTH, type LetterResult } from "@/lib/wordle";

export interface GuessRow {
  word: string;
  result: LetterResult[];
}

interface BoardProps {
  guesses: GuessRow[];
  /** Letters typed into the not-yet-submitted row. */
  current: string;
  /** Index of the row that should play the flip reveal (last submitted). */
  animateRow: number | null;
  /** Shake the active row (invalid guess). */
  shake: boolean;
  status: "playing" | "won" | "lost";
}

/** Per-column stagger for the flip reveal. */
export const FLIP_STAGGER_MS = 300;

const RESULT_BG: Record<LetterResult, string> = {
  correct: "var(--tile-correct)",
  present: "var(--tile-present)",
  absent: "var(--tile-absent)",
};

const STATIC_CLASS: Record<LetterResult, string> = {
  correct: "bg-correct border-correct text-white",
  present: "bg-present border-present text-white",
  absent: "bg-absent border-absent text-white",
};

export default function Board({
  guesses,
  current,
  animateRow,
  shake,
  status,
}: BoardProps) {
  const activeRow = status === "playing" ? guesses.length : -1;

  return (
    <div className="grid grid-rows-6 gap-1.5" role="grid" aria-label="Wordle board">
      {Array.from({ length: MAX_ATTEMPTS }, (_, row) => {
        const submitted = guesses[row];
        const isActive = row === activeRow;
        const letters = submitted ? submitted.word : isActive ? current : "";

        return (
          <div
            key={row}
            role="row"
            className={`grid grid-cols-5 gap-1.5 ${
              isActive && shake ? "animate-shake" : ""
            }`}
          >
            {Array.from({ length: WORD_LENGTH }, (_, col) => {
              const ch = letters[col] ?? "";

              // Submitted rows: flip animation for the freshest row,
              // static result colors for everything older (and reloads).
              if (submitted) {
                const result = submitted.result[col];
                if (row === animateRow) {
                  return (
                    <div
                      key={col}
                      className="tile tile-flip border-line"
                      style={
                        {
                          "--reveal-bg": RESULT_BG[result],
                          animationDelay: `${col * FLIP_STAGGER_MS}ms`,
                        } as CSSProperties
                      }
                    >
                      {ch}
                    </div>
                  );
                }
                return (
                  <div key={col} className={`tile ${STATIC_CLASS[result]}`}>
                    {ch}
                  </div>
                );
              }

              // Active/empty rows.
              return (
                <div
                  key={col}
                  className={`tile ${
                    ch ? "animate-pop border-foreground/50" : "border-line"
                  }`}
                >
                  {ch}
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
