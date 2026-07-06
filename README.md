# Daily Games — Wordle & Worldle

A self-hosted personal web app with two daily puzzles in one tabbed interface:

- **Wordle** — classic 5-letter word game, 6 attempts, color-coded tiles and an on-screen keyboard.
- **Worldle** (capital-city distance edition) — guess the hidden country; each wrong guess shows an explicit hint ("The target is 4,200 km away — head North-East ↗️") built from the **capital-to-capital distance** (Haversine formula) and **compass direction** (initial-bearing formula), plus a proximity percentage. Finishing a game shows an **LLM-generated fun fact** about the country (Groq).

Beyond the shared daily puzzle, both games offer unlimited **practice rounds** ("Play another…") that don't affect streaks, and a right-edge **history pane** listing every finished game with its result and correct answer. Word meanings at game over come from the same Groq LLM (dictionary-API fallback), cached in MongoDB.

Built with **Next.js (App Router, TypeScript)**, **Tailwind CSS** (light/dark mode), and **MongoDB Atlas** via **Mongoose**.

## Setup

1. Put your connection string and a session-signing secret in `.env`:

   ```
   MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>/wordle
   AUTH_SECRET=<any long random string, e.g. `openssl rand -hex 32`>
   GROQ_API_KEY=<your Groq API key — powers word meanings & country fun facts>
   ```

   Optional: `GROQ_MODEL` to override the default (`llama-3.3-70b-versatile`).

2. Install and seed the database (3,000 five-letter words + 197 countries with capital coordinates):

   ```bash
   npm install
   npm run seed
   ```

   Seeding is idempotent: it wipes and re-inserts `words` and `countries` with a **deterministic shuffle**, so the daily rotation never changes between re-seeds. Your `gamestats` are never touched.

3. Run it:

   ```bash
   npm run dev    # development
   npm run build && npm start   # production
   ```

## How the daily puzzle works

Each calendar day (server-local midnight) maps to an integer index from a fixed epoch (`src/lib/daily.ts`). The daily word/country is the document whose shuffled `order` field equals `dayIndex % collectionSize` — deterministic, no cron needed.

The answer **never reaches the browser mid-game**: guesses are scored server-side (`/api/wordle/guess`, `/api/worldle/guess`) and the solution is only included in the response once the game is over.

## Accounts

The app is gated behind a simple username/password login (create an account on first run). Passwords are scrypt-hashed; sessions are HMAC-signed httpOnly cookies (30 days), signed with `AUTH_SECRET`. Stats are stored per account, so streaks follow you across browsers. The session cookie is issued without the `Secure` flag so the app works over plain http on a LAN — add it in `src/lib/auth.ts` if you expose the app over the public internet.

## API routes

| Route | Method | Purpose |
|---|---|---|
| `/api/wordle/daily` | GET | Puzzle number + metadata (never the word) |
| `/api/wordle/guess` | POST | Validate + score a word guess (green/yellow/gray) |
| `/api/worldle/daily` | GET | Puzzle number + metadata (never the country) |
| `/api/worldle/guess` | POST | Score a country guess: distance, bearing, arrow, proximity; fun fact on game over |
| `/api/wordle/new` | POST | Start an extra practice Wordle round |
| `/api/worldle/new` | POST | Start an extra practice Worldle round |
| `/api/history` | GET | The signed-in user's finished games (results + answers) |
| `/api/countries` | GET | Country names + ISO codes for the autocomplete |
| `/api/stats` | GET/POST | Per-game streaks, win %, guess distribution (per signed-in user) |
| `/api/auth/register` | POST | Create an account (also signs you in) |
| `/api/auth/login` | POST | Sign in — sets an httpOnly session cookie |
| `/api/auth/logout` | POST | Sign out |
| `/api/auth/me` | GET | Current session user |

## Project layout

```
scripts/
  seed.mjs            # npm run seed
  data/words.txt      # 3,000 common five-letter words (frequency-ranked)
  data/countries.json # 197 countries, capitals, lat/lng
src/
  lib/                # db connection, Haversine/bearing math, daily index, scoring
  models/             # Word, Country, GameStats (Mongoose)
  app/api/            # route handlers
  components/         # Header/tabs, theme toggle, stats modal, both games
```

## Customizing

- **Word list**: edit `scripts/data/words.txt` (one lowercase 5-letter word per line) and re-run `npm run seed`.
- **Countries**: edit `scripts/data/countries.json` and re-seed.
- **Units**: distances are in km (`formatKm` in `src/lib/client.ts`).
