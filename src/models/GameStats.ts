import mongoose, { Schema, InferSchemaType, Model } from "mongoose";

/**
 * Aggregated personal stats, one document per (userId, game).
 *
 * `guessDistribution[k]` = number of wins that took k guesses (1-6).
 * `lastCompletedDay` makes stat submission idempotent: finishing the
 * same daily puzzle twice (e.g. after a refresh) is only counted once,
 * and it also lets us detect streak continuation (day - 1).
 */
const GameStatsSchema = new Schema(
  {
    userId: { type: String, required: true },
    game: { type: String, required: true, enum: ["wordle", "worldle"] },
    gamesPlayed: { type: Number, default: 0 },
    gamesWon: { type: Number, default: 0 },
    currentStreak: { type: Number, default: 0 },
    maxStreak: { type: Number, default: 0 },
    guessDistribution: {
      type: Map,
      of: Number,
      default: () => new Map([["1", 0], ["2", 0], ["3", 0], ["4", 0], ["5", 0], ["6", 0]]),
    },
    lastCompletedDay: { type: Number, default: null },
  },
  { timestamps: true, versionKey: false }
);

GameStatsSchema.index({ userId: 1, game: 1 }, { unique: true });

export type GameStatsDoc = InferSchemaType<typeof GameStatsSchema>;

export const GameStats: Model<GameStatsDoc> =
  mongoose.models.GameStats ??
  mongoose.model<GameStatsDoc>("GameStats", GameStatsSchema);
