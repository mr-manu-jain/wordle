"use client";

import type { ReactNode } from "react";
import { Delete } from "lucide-react";
import type { LetterResult } from "@/lib/wordle";

interface KeyboardProps {
  /** Best-known result per letter, drives key coloring. */
  statuses: Record<string, LetterResult>;
  onKey: (key: string) => void;
  disabled: boolean;
}

const ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];

const STATUS_CLASS: Record<LetterResult, string> = {
  correct: "bg-correct text-white",
  present: "bg-present text-white",
  absent: "bg-absent text-white/70",
};

export default function Keyboard({ statuses, onKey, disabled }: KeyboardProps) {
  const keyClass = (letter: string) => {
    const status = statuses[letter];
    return status ? STATUS_CLASS[status] : "bg-key text-keyfg";
  };

  return (
    <div className="flex w-full flex-col gap-1.5 select-none">
      {ROWS.map((row, i) => (
        <div key={row} className="flex justify-center gap-1.5">
          {i === 2 && (
            <Key wide onClick={() => onKey("enter")} disabled={disabled}>
              Enter
            </Key>
          )}
          {row.split("").map((letter) => (
            <Key
              key={letter}
              onClick={() => onKey(letter)}
              disabled={disabled}
              className={keyClass(letter)}
            >
              {letter}
            </Key>
          ))}
          {i === 2 && (
            <Key
              wide
              onClick={() => onKey("backspace")}
              disabled={disabled}
              ariaLabel="Backspace"
            >
              <Delete size={20} />
            </Key>
          )}
        </div>
      ))}
    </div>
  );
}

function Key({
  children,
  onClick,
  disabled,
  wide = false,
  className = "bg-key text-keyfg",
  ariaLabel,
}: {
  children: ReactNode;
  onClick: () => void;
  disabled: boolean;
  wide?: boolean;
  className?: string;
  ariaLabel?: string;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      className={`flex h-12 items-center justify-center rounded-md text-sm font-bold uppercase transition-colors active:opacity-70 disabled:opacity-40 ${
        wide ? "flex-[1.6] text-[11px]" : "flex-1"
      } ${className}`}
    >
      {children}
    </button>
  );
}
