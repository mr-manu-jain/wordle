/**
 * Small browser-only helpers shared by both games.
 * (Only call these from client components / effects.)
 */

export function loadJSON<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function saveJSON(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full/unavailable — the game still works, just won't persist.
  }
}

/** "12345" → "12,345 km" */
export function formatKm(km: number): string {
  return `${km.toLocaleString("en-US")} km`;
}

/** ISO-3166 alpha-2 code → flag emoji ("FR" → 🇫🇷). */
export function flagEmoji(code: string): string {
  return code
    .toUpperCase()
    .replace(/./g, (ch) => String.fromCodePoint(0x1f1a5 + ch.charCodeAt(0)));
}
