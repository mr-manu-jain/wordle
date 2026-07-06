"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Loader2, RotateCcw } from "lucide-react";
import Board, { FLIP_STAGGER_MS, type GuessRow } from "./Board";
import Keyboard from "./Keyboard";
import { loadJSON, saveJSON } from "@/lib/client";
import type { WordMeaning } from "@/lib/dictionary";
import { MAX_ATTEMPTS, WORD_LENGTH, type LetterResult } from "@/lib/wordle";

const STORAGE_KEY_BASE = "daily-games:wordle";

/** Time until the last tile of a row has finished flipping. */
const REVEAL_MS = (WORD_LENGTH - 1) * FLIP_STAGGER_MS + 600;

const PRAISE = [
  "Genius!",
  "Magnificent!",
  "Impressive!",
  "Splendid!",
  "Great!",
  "Phew!",
];

type Status = "playing" | "won" | "lost";
type Mode = "daily" | "practice";

interface StoredState {
  day: number;
  mode: Mode;
  puzzleId: string;
  guesses: GuessRow[];
  status: Status;
  answer: string | null;
  /** Dictionary meanings shown at game over; null = not fetched yet. */
  meanings: WordMeaning[] | null;
}

/**
 * The Wordle tab. One shared daily puzzle per day, plus unlimited
 * practice rounds via "Play another word" (practice rounds don't touch
 * streak stats). The server scores every guess, so the answer never
 * reaches the browser until the game is over. The current game —
 * daily or practice — is persisted to localStorage per user.
 */
export default function WordleGame({
  active,
  username,
}: {
  active: boolean;
  username: string;
}) {
  // Per-user key so two accounts on one browser don't share a board.
  const storageKey = `${STORAGE_KEY_BASE}:${username}`;
  const [day, setDay] = useState<number | null>(null);
  const [mode, setMode] = useState<Mode>("daily");
  const [puzzleId, setPuzzleId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [guesses, setGuesses] = useState<GuessRow[]>([]);
  const [current, setCurrent] = useState("");
  const [status, setStatus] = useState<Status>("playing");
  const [answer, setAnswer] = useState<string | null>(null);
  const [meanings, setMeanings] = useState<WordMeaning[] | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [shake, setShake] = useState(false);
  const [animateRow, setAnimateRow] = useState<number | null>(null);
  /** True while a guess is in flight or tiles are still flipping. */
  const [busy, setBusy] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ------------------------------------------------ load daily puzzle
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/wordle/daily");
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        if (cancelled) return;

        const stored = loadJSON<StoredState>(storageKey);
        if (stored && stored.day === data.day) {
          // Restore whichever game (daily or practice) was in progress.
          setMode(stored.mode ?? "daily");
          setPuzzleId(stored.puzzleId ?? data.puzzleId);
          setGuesses(stored.guesses);
          setStatus(stored.status);
          setAnswer(stored.answer);
          setMeanings(stored.meanings ?? null);

          // Finished daily restored without a definition (older save, or
          // the lookup failed at the time) — backfill it. The endpoint
          // returns meanings only, never the word.
          if (
            (stored.mode ?? "daily") === "daily" &&
            stored.status !== "playing" &&
            (!stored.meanings || stored.meanings.length === 0)
          ) {
            fetch("/api/wordle/meaning")
              .then((r) => r.json())
              .then((d) => {
                if (!cancelled) setMeanings(d.meanings ?? []);
              })
              .catch(() => {
                if (!cancelled) setMeanings([]);
              });
          }
        } else {
          setPuzzleId(data.puzzleId);
        }
        setDay(data.day);
      } catch {
        if (!cancelled) {
          setLoadError(
            "Couldn't load today's puzzle. Check that MongoDB is reachable and seeded (npm run seed)."
          );
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [storageKey]);

  // ------------------------------------------------ persist progress
  useEffect(() => {
    if (day === null || puzzleId === null) return;
    saveJSON(storageKey, {
      day,
      mode,
      puzzleId,
      guesses,
      status,
      answer,
      meanings,
    });
  }, [storageKey, day, mode, puzzleId, guesses, status, answer, meanings]);

  const showToast = useCallback((message: string, ms = 1800) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = setTimeout(() => setToast(null), ms);
  }, []);

  // Key colors come only from fully revealed rows, so the keyboard
  // doesn't spoil a row that is still flipping.
  const keyStatuses = useMemo(() => {
    const rank: Record<LetterResult, number> = {
      absent: 0,
      present: 1,
      correct: 2,
    };
    const map: Record<string, LetterResult> = {};
    const revealed = busy ? guesses.slice(0, -1) : guesses;
    for (const { word, result } of revealed) {
      word.split("").forEach((ch, i) => {
        if (!map[ch] || rank[result[i]] > rank[map[ch]]) map[ch] = result[i];
      });
    }
    return map;
  }, [guesses, busy]);

  const recordStats = useCallback(
    (won: boolean, attempts: number, dayNumber: number) => {
      fetch("/api/stats", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          game: "wordle",
          day: dayNumber,
          won,
          guesses: attempts,
        }),
        // Fire-and-forget: stats are a bonus, never block the game on them.
      }).catch(() => {});
    },
    []
  );

  // ------------------------------------------------------- submit row
  const submit = useCallback(async () => {
    if (day === null || puzzleId === null) return;
    if (current.length < WORD_LENGTH) {
      setShake(true);
      setTimeout(() => setShake(false), 500);
      showToast("Not enough letters");
      return;
    }

    setBusy(true);
    try {
      const attempt = guesses.length + 1;
      const res = await fetch("/api/wordle/guess", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ puzzleId, guess: current, attempt }),
      });
      const data = await res.json();

      if (!data.valid) {
        setBusy(false);
        setShake(true);
        setTimeout(() => setShake(false), 500);
        showToast(data.error ?? "Invalid guess");
        return;
      }

      const rowIndex = guesses.length;
      setGuesses((g) => [...g, { word: current, result: data.result }]);
      setCurrent("");
      setAnimateRow(rowIndex);

      // Resolve win/loss only after the flip animation finishes.
      setTimeout(() => {
        setBusy(false);
        if (data.correct) {
          setStatus("won");
          setAnswer(data.answer ?? current);
          setMeanings(data.meanings ?? []);
          showToast(PRAISE[attempt - 1] ?? "Great!", 2500);
          // Only the shared daily puzzle counts toward streaks.
          if (mode === "daily") recordStats(true, attempt, day);
        } else if (data.gameOver) {
          setStatus("lost");
          setAnswer(data.answer ?? null);
          setMeanings(data.meanings ?? []);
          if (mode === "daily") recordStats(false, MAX_ATTEMPTS, day);
        }
      }, REVEAL_MS);
    } catch {
      setBusy(false);
      showToast("Network error — try again");
    }
  }, [current, guesses, day, mode, puzzleId, showToast, recordStats]);

  // ------------------------------------------- start a practice round
  const playAgain = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/wordle/new", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setMode("practice");
      setPuzzleId(data.puzzleId);
      setGuesses([]);
      setCurrent("");
      setStatus("playing");
      setAnswer(null);
      setMeanings(null);
      setAnimateRow(null);
    } catch {
      showToast("Couldn't start a new game — try again");
    } finally {
      setBusy(false);
    }
  }, [busy, showToast]);

  const handleKey = useCallback(
    (key: string) => {
      if (status !== "playing" || busy || day === null) return;
      if (key === "enter") {
        void submit();
      } else if (key === "backspace") {
        setCurrent((c) => c.slice(0, -1));
      } else if (/^[a-z]$/.test(key)) {
        setCurrent((c) => (c.length < WORD_LENGTH ? c + key : c));
      }
    },
    [status, busy, day, submit]
  );

  // Physical keyboard — only while this tab is visible, and never while
  // the user is typing into a real input (e.g. the Worldle search box).
  useEffect(() => {
    if (!active) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      const key = e.key.toLowerCase();
      if (key === "enter" || key === "backspace" || /^[a-z]$/.test(key)) {
        e.preventDefault();
        handleKey(key);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [active, handleKey]);

  // ------------------------------------------------------------ render
  if (loadError) {
    return (
      <div className="flex flex-1 items-center justify-center p-8 text-center text-sm text-muted">
        {loadError}
      </div>
    );
  }

  if (day === null) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Loader2 className="animate-spin text-muted" size={26} />
      </div>
    );
  }

  return (
    <div className="relative flex flex-1 flex-col items-center">
      {toast && (
        <div className="absolute top-2 z-40 rounded-md bg-foreground px-3.5 py-1.5 text-sm font-semibold text-background animate-rise">
          {toast}
        </div>
      )}

      <p className="mt-4 mb-3 text-xs text-muted">
        <span className="font-bold text-foreground">
          {mode === "daily" ? `Daily #${day}` : "Practice round"}
        </span>{" "}
        · guess the {WORD_LENGTH}-letter word in {MAX_ATTEMPTS} tries
      </p>

      <Board
        guesses={guesses}
        current={current}
        animateRow={animateRow}
        shake={shake}
        status={status}
      />

      {status !== "playing" && (
        <div className="mt-4 w-full animate-rise">
          <p className="text-center text-sm font-semibold">
            {status === "won" ? (
              <>Solved in {guesses.length}/{MAX_ATTEMPTS} 🎉</>
            ) : (
              <>
                The word was{" "}
                <span className="font-mono font-bold uppercase tracking-wider">
                  {answer}
                </span>
              </>
            )}
          </p>

          {/* Dictionary meaning of the answer */}
          <div className="mt-2.5 rounded-lg border border-line bg-card px-3.5 py-2.5">
            <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-muted">
              {answer} · meaning
            </p>
            {meanings === null ? (
              <p className="text-xs text-muted">Looking up the definition…</p>
            ) : meanings.length === 0 ? (
              <p className="text-xs text-muted">
                No definition found for this word.
              </p>
            ) : (
              meanings.map((m, i) => (
                <p key={i} className="mb-1.5 text-sm leading-snug last:mb-0">
                  {m.partOfSpeech && (
                    <span className="mr-1.5 italic text-muted">
                      {m.partOfSpeech}
                    </span>
                  )}
                  {m.definition}
                  {m.example && (
                    <span className="mt-0.5 block text-xs italic text-muted">
                      &ldquo;{m.example}&rdquo;
                    </span>
                  )}
                </p>
              ))
            )}
          </div>

          <button
            onClick={playAgain}
            disabled={busy}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-foreground py-2.5 text-sm font-bold text-background transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {busy ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <>
                <RotateCcw size={15} /> Play another word
              </>
            )}
          </button>

          <p className="mt-2 text-center text-xs text-muted">
            Extra rounds are practice — they don&apos;t count toward your
            daily streak. New daily at midnight.
          </p>
        </div>
      )}

      <div className="mt-auto w-full pt-5">
        <Keyboard
          statuses={keyStatuses}
          onKey={handleKey}
          disabled={status !== "playing"}
        />
      </div>
    </div>
  );
}
