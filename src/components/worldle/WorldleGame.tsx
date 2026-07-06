"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Lightbulb, Loader2, RotateCcw } from "lucide-react";
import CountrySelect, { type CountryOption } from "./CountrySelect";
import { flagEmoji, formatKm, loadJSON, saveJSON } from "@/lib/client";
import { MAX_ATTEMPTS } from "@/lib/wordle";

const STORAGE_KEY_BASE = "daily-games:worldle";

type Status = "playing" | "won" | "lost";
type Mode = "daily" | "practice";

/** Full compass names for the hint sentence ("head North-East ↗️"). */
const DIRECTION_NAMES: Record<string, string> = {
  N: "North",
  NE: "North-East",
  E: "East",
  SE: "South-East",
  S: "South",
  SW: "South-West",
  W: "West",
  NW: "North-West",
};

interface WorldleGuess {
  name: string;
  code: string;
  distanceKm: number;
  direction: string;
  arrow: string;
  proximity: number;
  correct: boolean;
}

interface Answer {
  name: string;
  code: string;
  capital: string;
}

interface StoredState {
  day: number;
  mode: Mode;
  puzzleId: string;
  guesses: WorldleGuess[];
  status: Status;
  answer: Answer | null;
  funFact: string | null;
}

/**
 * The Worldle tab: guess the hidden country in 6 tries. Every wrong
 * guess shows an explicit hint sentence — how far the target is
 * (capital-to-capital Haversine distance) and which compass direction
 * to head (initial bearing). One shared daily puzzle per day, plus
 * unlimited practice rounds. On game over, an LLM-generated fun fact
 * about the country is shown.
 */
export default function WorldleGame({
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
  const [countries, setCountries] = useState<CountryOption[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [guesses, setGuesses] = useState<WorldleGuess[]>([]);
  const [status, setStatus] = useState<Status>("playing");
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [funFact, setFunFact] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<CountryOption | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // -------------------------------------- load daily puzzle + countries
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [dailyRes, countriesRes] = await Promise.all([
          fetch("/api/worldle/daily"),
          fetch("/api/countries"),
        ]);
        const daily = await dailyRes.json();
        const countryData = await countriesRes.json();
        if (!dailyRes.ok || !countriesRes.ok) {
          throw new Error(daily.error ?? countryData.error);
        }
        if (cancelled) return;

        setCountries(countryData.countries);
        const stored = loadJSON<StoredState>(storageKey);
        if (stored && stored.day === daily.day) {
          // Restore whichever game (daily or practice) was in progress.
          setMode(stored.mode ?? "daily");
          setPuzzleId(stored.puzzleId ?? daily.puzzleId);
          setGuesses(stored.guesses);
          setStatus(stored.status);
          setAnswer(stored.answer);
          setFunFact(stored.funFact ?? null);
        } else {
          setPuzzleId(daily.puzzleId);
        }
        setDay(daily.day);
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

  // ------------------------------------------------- persist progress
  useEffect(() => {
    if (day === null || puzzleId === null) return;
    saveJSON(storageKey, {
      day,
      mode,
      puzzleId,
      guesses,
      status,
      answer,
      funFact,
    });
  }, [storageKey, day, mode, puzzleId, guesses, status, answer, funFact]);

  const showToast = useCallback((message: string, ms = 2000) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = setTimeout(() => setToast(null), ms);
  }, []);

  const recordStats = useCallback(
    (won: boolean, attempts: number, dayNumber: number) => {
      fetch("/api/stats", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          game: "worldle",
          day: dayNumber,
          won,
          guesses: attempts,
        }),
      }).catch(() => {});
    },
    []
  );

  // ----------------------------------------------------- submit guess
  const submit = useCallback(async () => {
    if (
      day === null ||
      puzzleId === null ||
      status !== "playing" ||
      busy ||
      !selected
    ) {
      return;
    }
    if (guesses.some((g) => g.code === selected.code)) {
      showToast("Already guessed that country");
      return;
    }

    setBusy(true);
    try {
      const attempt = guesses.length + 1;
      const res = await fetch("/api/worldle/guess", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ puzzleId, code: selected.code, attempt }),
      });
      const data = await res.json();

      if (!data.valid) {
        showToast(data.error ?? "Invalid guess");
        return;
      }

      setGuesses((g) => [
        ...g,
        {
          name: data.guess.name,
          code: data.guess.code,
          distanceKm: data.distanceKm,
          direction: data.direction,
          arrow: data.arrow,
          proximity: data.proximity,
          correct: data.correct,
        },
      ]);
      setQuery("");
      setSelected(null);

      if (data.correct) {
        setStatus("won");
        setAnswer(data.answer);
        setFunFact(data.funFact ?? null);
        showToast("🎉 Spot on!", 2500);
        // Only the shared daily puzzle counts toward streaks.
        if (mode === "daily") recordStats(true, attempt, day);
      } else if (data.gameOver) {
        setStatus("lost");
        setAnswer(data.answer);
        setFunFact(data.funFact ?? null);
        if (mode === "daily") recordStats(false, MAX_ATTEMPTS, day);
      }
    } catch {
      showToast("Network error — try again");
    } finally {
      setBusy(false);
    }
  }, [
    day,
    mode,
    puzzleId,
    status,
    busy,
    selected,
    guesses,
    showToast,
    recordStats,
  ]);

  // ------------------------------------------- start a practice round
  const playAgain = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/worldle/new", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setMode("practice");
      setPuzzleId(data.puzzleId);
      setGuesses([]);
      setStatus("playing");
      setAnswer(null);
      setFunFact(null);
      setQuery("");
      setSelected(null);
    } catch {
      showToast("Couldn't start a new game — try again");
    } finally {
      setBusy(false);
    }
  }, [busy, showToast]);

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
    <div className="relative flex flex-1 flex-col">
      {toast && (
        <div className="absolute left-1/2 top-2 z-40 -translate-x-1/2 whitespace-nowrap rounded-md bg-foreground px-3.5 py-1.5 text-sm font-semibold text-background animate-rise">
          {toast}
        </div>
      )}

      <p className="mt-4 mb-4 text-center text-xs text-muted">
        <span className="font-bold text-foreground">
          {mode === "daily" ? `Daily #${day}` : "Practice round"}
        </span>{" "}
        · guess the hidden country in {MAX_ATTEMPTS} tries
      </p>

      {/* Guess rows */}
      <div className="space-y-1.5">
        {Array.from({ length: MAX_ATTEMPTS }, (_, i) => {
          const guess = guesses[i];
          if (!guess) {
            return (
              <div
                key={i}
                className="h-[3.8rem] rounded-lg border border-dashed border-line"
              />
            );
          }
          return (
            <div
              key={i}
              className={`rounded-lg border px-3 py-2 animate-rise ${
                guess.correct
                  ? "border-correct bg-correct/15"
                  : "border-line bg-card"
              }`}
            >
              <div className="flex items-center gap-2 text-sm">
                <span className="text-lg leading-none">
                  {flagEmoji(guess.code)}
                </span>
                <span className="min-w-0 flex-1 truncate font-semibold">
                  {guess.name}
                </span>
                <span
                  className={`font-mono text-xs font-bold ${
                    guess.correct || guess.proximity >= 80
                      ? "text-correct"
                      : "text-muted"
                  }`}
                >
                  {guess.proximity}% close
                </span>
              </div>
              {guess.correct ? (
                <p className="mt-1 text-xs font-semibold text-correct">
                  🎯 That&apos;s the country!
                </p>
              ) : (
                <p className="mt-1 text-xs text-muted">
                  The target is{" "}
                  <span className="font-bold text-foreground">
                    {formatKm(guess.distanceKm)}
                  </span>{" "}
                  away — head{" "}
                  <span className="font-bold text-foreground">
                    {DIRECTION_NAMES[guess.direction] ?? guess.direction}
                  </span>{" "}
                  {guess.arrow}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {/* Input / end state */}
      <div className="mt-4">
        {status === "playing" ? (
          <div className="flex items-start gap-2">
            <CountrySelect
              countries={countries}
              excludeCodes={guesses.map((g) => g.code)}
              query={query}
              onQueryChange={setQuery}
              selected={selected}
              onSelect={setSelected}
              onSubmit={submit}
              disabled={busy}
            />
            <button
              onClick={submit}
              disabled={!selected || busy}
              className="rounded-lg bg-foreground px-5 py-2.5 text-sm font-bold text-background transition-opacity disabled:opacity-40"
            >
              {busy ? (
                <Loader2 size={18} className="animate-spin" />
              ) : (
                "Guess"
              )}
            </button>
          </div>
        ) : (
          <div className="animate-rise">
            <div className="rounded-lg border border-line bg-card p-4 text-center text-sm font-semibold">
              {status === "won" ? (
                <>
                  🎉 Got it in {guesses.length}/{MAX_ATTEMPTS} —{" "}
                  {answer && flagEmoji(answer.code)} {answer?.name}
                </>
              ) : (
                <>
                  The country was {answer && flagEmoji(answer.code)}{" "}
                  {answer?.name}
                  {answer?.capital ? ` (capital: ${answer.capital})` : ""}
                </>
              )}
            </div>

            {/* LLM-generated fun fact about the answer country */}
            {funFact && (
              <div className="mt-2 rounded-lg border border-line bg-card px-3.5 py-2.5">
                <p className="mb-1 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-muted">
                  <Lightbulb size={13} /> Fun fact · {answer?.name}
                </p>
                <p className="text-sm leading-snug">{funFact}</p>
              </div>
            )}

            <button
              onClick={playAgain}
              disabled={busy}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-foreground py-2.5 text-sm font-bold text-background transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {busy ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <>
                  <RotateCcw size={15} /> Play another country
                </>
              )}
            </button>

            <p className="mt-2 text-center text-xs text-muted">
              Extra rounds are practice — they don&apos;t count toward your
              daily streak. New daily at midnight.
            </p>
          </div>
        )}
      </div>

      <div className="mt-3 text-center text-[11px] text-muted">
        Distances are between capital cities; the arrow points from your
        guess&apos;s capital toward the target&apos;s.
      </div>
    </div>
  );
}
