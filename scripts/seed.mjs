/**
 * Database seed script.
 *
 * Usage:  npm run seed
 *
 * - Loads MONGODB_URI from .env.local / .env (no dotenv dependency —
 *   uses Node's built-in process.loadEnvFile, Node 20.12+).
 * - Wipes and re-inserts the `words` and `countries` collections.
 * - Assigns each document a unique `order` index after a DETERMINISTIC
 *   shuffle, so the daily rotation is scrambled (not alphabetical) but
 *   identical every time you re-seed — re-seeding never changes which
 *   word/country falls on which day.
 * - Leaves the `gamestats` collection untouched.
 */

import mongoose from "mongoose";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// ---------------------------------------------------------------- env
for (const file of [".env.local", ".env"]) {
  try {
    process.loadEnvFile(file);
  } catch {
    /* file missing — fine */
  }
}

const MONGODB_URI = process.env.MONGODB_URI;
if (!MONGODB_URI) {
  console.error("✖ MONGODB_URI is not set. Add it to .env and retry.");
  process.exit(1);
}

// ------------------------------------------------- deterministic shuffle
/** Tiny seeded PRNG (mulberry32). */
function mulberry32(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher–Yates with a seeded PRNG — same seed, same order, every run. */
function seededShuffle(array, seed) {
  const rand = mulberry32(seed);
  const out = [...array];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// ------------------------------------------------------------- schemas
// Plain-JS mirrors of src/models/*.ts (kept minimal; the app's TS models
// are the source of truth for validation rules).
const Word = mongoose.model(
  "Word",
  new mongoose.Schema(
    {
      text: { type: String, required: true, unique: true },
      order: { type: Number, required: true, unique: true },
    },
    { versionKey: false }
  )
);

const Country = mongoose.model(
  "Country",
  new mongoose.Schema(
    {
      name: { type: String, required: true, unique: true },
      code: { type: String, required: true, unique: true },
      capital: { type: String, required: true },
      lat: { type: Number, required: true },
      lng: { type: Number, required: true },
      order: { type: Number, required: true, unique: true },
    },
    { versionKey: false }
  )
);

// ---------------------------------------------------------------- data
const dataDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "data");

const words = readFileSync(path.join(dataDir, "words.txt"), "utf8")
  .split("\n")
  .map((w) => w.trim().toLowerCase())
  .filter((w) => /^[a-z]{5}$/.test(w));

const countries = JSON.parse(
  readFileSync(path.join(dataDir, "countries.json"), "utf8")
);

// ---------------------------------------------------------------- main
console.log(`Connecting to MongoDB…`);
await mongoose.connect(MONGODB_URI);

const WORD_SEED = 0x5eed1;
const COUNTRY_SEED = 0x5eed2;

console.log(`Seeding ${words.length} words…`);
await Word.deleteMany({});
await Word.insertMany(
  seededShuffle(words, WORD_SEED).map((text, order) => ({ text, order })),
  { ordered: false }
);

console.log(`Seeding ${countries.length} countries…`);
await Country.deleteMany({});
await Country.insertMany(
  seededShuffle(countries, COUNTRY_SEED).map((c, order) => ({ ...c, order })),
  { ordered: false }
);

const [wordCount, countryCount] = await Promise.all([
  Word.countDocuments(),
  Country.countDocuments(),
]);
console.log(`✔ Done. words=${wordCount}, countries=${countryCount}`);

await mongoose.disconnect();
