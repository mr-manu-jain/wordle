import { Word } from "@/models/Word";
import { currentDayIndex, dailyOrder } from "./daily";
import { fetchMeanings, type WordMeaning } from "./dictionary";
import type { ParsedPuzzle } from "./puzzle";

/** Minimal shape of a lean Word document these helpers work with. */
export interface DailyWord {
  _id: unknown;
  text: string;
  meanings?: WordMeaning[];
}

/** Resolve a puzzle id to its answer word (null = not found/unseeded). */
export async function resolveWordPuzzle(
  parsed: ParsedPuzzle
): Promise<DailyWord | null> {
  const total = await Word.countDocuments();
  if (total === 0) return null;

  let order: number;
  if (parsed.mode === "daily") {
    order = dailyOrder(parsed.index, total);
  } else {
    if (parsed.index < 0 || parsed.index >= total) return null;
    order = parsed.index;
  }
  return (await Word.findOne({ order }).lean()) as DailyWord | null;
}

/** Today's answer document, or null if the collection is empty/unseeded. */
export async function getDailyWordDoc(): Promise<DailyWord | null> {
  return resolveWordPuzzle({ mode: "daily", index: currentDayIndex() });
}

/**
 * Random answer for a practice game — avoids today's daily word so an
 * extra round never spoils the shared daily puzzle.
 */
export async function randomPracticeWordOrder(): Promise<number | null> {
  const total = await Word.countDocuments();
  if (total === 0) return null;
  const todayOrder = dailyOrder(currentDayIndex(), total);
  let order = Math.floor(Math.random() * total);
  if (order === todayOrder) order = (order + 1) % total;
  return order;
}

/**
 * Meanings for a word, cached on its document: the LLM/dictionary is
 * hit at most once per word, then every later request (and every
 * repeat of this word in a future rotation) reads from MongoDB.
 */
export async function getMeaningsCached(doc: DailyWord): Promise<WordMeaning[]> {
  if (doc.meanings && doc.meanings.length > 0) return doc.meanings;

  const meanings = await fetchMeanings(doc.text);
  if (meanings.length > 0) {
    // Best-effort cache write; a failure here shouldn't fail the request.
    await Word.updateOne({ _id: doc._id }, { $set: { meanings } }).catch(
      () => {}
    );
  }
  return meanings;
}
