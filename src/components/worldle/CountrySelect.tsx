"use client";

import { useMemo, useRef, useState } from "react";
import { Search } from "lucide-react";
import { flagEmoji } from "@/lib/client";

export interface CountryOption {
  name: string;
  code: string;
}

interface CountrySelectProps {
  countries: CountryOption[];
  /** Codes already guessed — hidden from the suggestions. */
  excludeCodes: string[];
  query: string;
  onQueryChange: (q: string) => void;
  selected: CountryOption | null;
  onSelect: (c: CountryOption | null) => void;
  onSubmit: () => void;
  disabled: boolean;
}

const MAX_SUGGESTIONS = 8;

/**
 * Searchable autocomplete for country names (typo-proof input).
 * Fully controlled by the parent so a submitted guess can clear it.
 */
export default function CountrySelect({
  countries,
  excludeCodes,
  query,
  onQueryChange,
  selected,
  onSelect,
  onSubmit,
  disabled,
}: CountrySelectProps) {
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || selected) return [];
    const excluded = new Set(excludeCodes);
    return countries
      .filter(
        (c) => !excluded.has(c.code) && c.name.toLowerCase().includes(q)
      )
      .sort((a, b) => {
        // Prefix matches first, then alphabetical.
        const aStarts = a.name.toLowerCase().startsWith(q) ? 0 : 1;
        const bStarts = b.name.toLowerCase().startsWith(q) ? 0 : 1;
        return aStarts - bStarts || a.name.localeCompare(b.name);
      })
      .slice(0, MAX_SUGGESTIONS);
  }, [countries, excludeCodes, query, selected]);

  const pick = (country: CountryOption) => {
    onSelect(country);
    onQueryChange(country.name);
    setOpen(false);
    inputRef.current?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (open && suggestions.length > 0) {
        pick(suggestions[Math.min(highlight, suggestions.length - 1)]);
      } else if (selected) {
        onSubmit();
      }
    } else if (e.key === "ArrowDown" && suggestions.length > 0) {
      e.preventDefault();
      setOpen(true);
      setHighlight((h) => (h + 1) % suggestions.length);
    } else if (e.key === "ArrowUp" && suggestions.length > 0) {
      e.preventDefault();
      setHighlight((h) => (h - 1 + suggestions.length) % suggestions.length);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  return (
    <div className="relative flex-1">
      <Search
        size={16}
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
      />
      <input
        ref={inputRef}
        type="text"
        value={query}
        disabled={disabled}
        placeholder="Country, e.g. Japan…"
        autoComplete="off"
        spellCheck={false}
        onChange={(e) => {
          onQueryChange(e.target.value);
          onSelect(null); // editing invalidates the previous selection
          setOpen(true);
          setHighlight(0);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={onKeyDown}
        className="w-full rounded-lg border border-line bg-card py-2.5 pl-9 pr-3 text-sm font-medium outline-none transition-colors focus:border-foreground/50 disabled:opacity-50"
      />

      {open && suggestions.length > 0 && (
        <ul
          role="listbox"
          className="absolute bottom-full z-40 mb-1.5 max-h-64 w-full overflow-y-auto rounded-lg border border-line bg-card py-1 shadow-xl"
        >
          {suggestions.map((c, i) => (
            <li key={c.code} role="option" aria-selected={i === highlight}>
              <button
                type="button"
                // onMouseDown fires before the input's blur closes the list.
                onMouseDown={(e) => {
                  e.preventDefault();
                  pick(c);
                }}
                onMouseEnter={() => setHighlight(i)}
                className={`flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm ${
                  i === highlight ? "bg-foreground/10" : ""
                }`}
              >
                <span className="text-base leading-none">
                  {flagEmoji(c.code)}
                </span>
                {c.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
