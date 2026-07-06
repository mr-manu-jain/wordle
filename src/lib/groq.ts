import type { WordMeaning } from "./dictionary";

/**
 * Tiny Groq client (OpenAI-compatible chat completions, no SDK).
 * Everything is best-effort: any failure returns null/[] so gameplay
 * never blocks on the LLM.
 */

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const DEFAULT_MODEL = "llama-3.3-70b-versatile";
const TIMEOUT_MS = 8000;

interface GroqOptions {
  maxTokens?: number;
  temperature?: number;
}

export async function groqChat(
  prompt: string,
  { maxTokens = 200, temperature = 0.7 }: GroqOptions = {}
): Promise<string | null> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return null;

  try {
    const res = await fetch(GROQ_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: process.env.GROQ_MODEL ?? DEFAULT_MODEL,
        messages: [{ role: "user", content: prompt }],
        temperature,
        max_tokens: maxTokens,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) {
      console.error("Groq API error:", res.status, await res.text());
      return null;
    }
    const data = await res.json();
    const content = data.choices?.[0]?.message?.content;
    return typeof content === "string" && content.trim() ? content.trim() : null;
  } catch (err) {
    console.error("Groq request failed:", err);
    return null;
  }
}

/** One short, surprising fun fact about a country. */
export async function fetchCountryFunFact(
  country: string
): Promise<string | null> {
  const fact = await groqChat(
    `Share one surprising, delightful fun fact about ${country}. ` +
      `Answer in 1-2 sentences with just the fact itself — no preamble, no quotes.`,
    { temperature: 0.8, maxTokens: 120 }
  );
  return fact;
}

/**
 * Dictionary-style meanings for a word, asked as strict JSON.
 * Returns [] when the model is unavailable or replies unparseably
 * (callers fall back to the classic dictionary API).
 */
export async function fetchMeaningsLLM(word: string): Promise<WordMeaning[]> {
  const text = await groqChat(
    `Define the English word "${word}". Reply with ONLY a JSON array (no ` +
      `markdown, no commentary) of at most 2 senses, each an object with ` +
      `keys "partOfSpeech", "definition" and optionally "example". ` +
      `Example format: [{"partOfSpeech":"noun","definition":"...","example":"..."}]`,
    { temperature: 0.2, maxTokens: 250 }
  );
  if (!text) return [];

  try {
    // Tolerate stray prose/code fences around the JSON array.
    const start = text.indexOf("[");
    const end = text.lastIndexOf("]");
    if (start === -1 || end <= start) return [];
    const parsed = JSON.parse(text.slice(start, end + 1));
    if (!Array.isArray(parsed)) return [];

    return parsed
      .filter((m) => typeof m?.definition === "string" && m.definition.trim())
      .slice(0, 2)
      .map((m) => ({
        partOfSpeech:
          typeof m.partOfSpeech === "string" ? m.partOfSpeech : "",
        definition: m.definition.trim(),
        ...(typeof m.example === "string" && m.example.trim()
          ? { example: m.example.trim() }
          : {}),
      }));
  } catch {
    return [];
  }
}
