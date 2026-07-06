/**
 * Word definitions: Groq LLM first (same call family as the country
 * fun facts), falling back to the free Dictionary API
 * (dictionaryapi.dev) when the LLM is unavailable or unparseable.
 * Client components may `import type { WordMeaning }` from here; the
 * fetches themselves only run server-side.
 */

import { fetchMeaningsLLM } from "./groq";

export interface WordMeaning {
  /** e.g. "noun", "verb" — may be empty if the API omits it. */
  partOfSpeech: string;
  definition: string;
  example?: string;
}

const MAX_MEANINGS = 3;
const LOOKUP_TIMEOUT_MS = 4000;

/**
 * Look up a word's meanings. Best-effort: returns [] when the word is
 * unknown everywhere or all lookups fail — the game must never break
 * because a definition couldn't be fetched.
 */
export async function fetchMeanings(word: string): Promise<WordMeaning[]> {
  const llm = await fetchMeaningsLLM(word);
  if (llm.length > 0) return llm;
  return fetchMeaningsFromDictionaryApi(word);
}

async function fetchMeaningsFromDictionaryApi(
  word: string
): Promise<WordMeaning[]> {
  try {
    const res = await fetch(
      `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`,
      { cache: "no-store", signal: AbortSignal.timeout(LOOKUP_TIMEOUT_MS) }
    );
    if (!res.ok) return [];

    const data = await res.json();
    const meanings: WordMeaning[] = [];

    // Response shape: [{ meanings: [{ partOfSpeech, definitions: [...] }] }]
    for (const entry of Array.isArray(data) ? data : []) {
      for (const m of entry?.meanings ?? []) {
        const def = m?.definitions?.[0];
        if (typeof def?.definition === "string") {
          meanings.push({
            partOfSpeech:
              typeof m.partOfSpeech === "string" ? m.partOfSpeech : "",
            definition: def.definition,
            ...(typeof def.example === "string"
              ? { example: def.example }
              : {}),
          });
        }
        if (meanings.length >= MAX_MEANINGS) return meanings;
      }
    }
    return meanings;
  } catch {
    return [];
  }
}
