import mongoose, { Schema, InferSchemaType, Model } from "mongoose";

/**
 * One finished game (daily or practice), recorded server-side by the
 * guess routes the moment a game ends. Powers the history side panel:
 * result, attempts used and the correct answer of every past game.
 */
const GameHistorySchema = new Schema(
  {
    /** Username (see src/lib/auth.ts). */
    userId: { type: String, required: true },
    game: { type: String, required: true, enum: ["wordle", "worldle"] },
    mode: { type: String, required: true, enum: ["daily", "practice"] },
    /** Day index the game was played on (daily: identifies the puzzle). */
    day: { type: Number, required: true },
    won: { type: Boolean, required: true },
    guesses: { type: Number, required: true },
    /** The correct answer: the word, or the country name. */
    answer: { type: String, required: true },
    /** ISO-3166 code for Worldle answers (drives the flag emoji). */
    answerCode: { type: String },
  },
  { timestamps: true, versionKey: false }
);

// Newest-first listing per user.
GameHistorySchema.index({ userId: 1, createdAt: -1 });
// One history entry per daily puzzle per user (enforced in recordGameHistory).
GameHistorySchema.index(
  { userId: 1, game: 1, mode: 1, day: 1 },
  { unique: true, partialFilterExpression: { mode: "daily" } }
);

export type GameHistoryDoc = InferSchemaType<typeof GameHistorySchema>;

export const GameHistory: Model<GameHistoryDoc> =
  mongoose.models.GameHistory ??
  mongoose.model<GameHistoryDoc>("GameHistory", GameHistorySchema);
