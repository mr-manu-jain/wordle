import mongoose, { Schema, InferSchemaType, Model } from "mongoose";

/**
 * One valid 5-letter word.
 *
 * `order` is a unique 0..N-1 index assigned (pre-shuffled) by the seed
 * script; the daily word is simply `order === dayIndex % N`.
 * `meanings` is a lazy cache of dictionary definitions, filled in the
 * first time the word's game ends (see src/lib/dailyWord.ts).
 */
const WordSchema = new Schema(
  {
    text: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      minlength: 5,
      maxlength: 5,
    },
    order: { type: Number, required: true, unique: true },
    meanings: {
      type: [
        new Schema(
          {
            partOfSpeech: { type: String, default: "" },
            definition: { type: String, required: true },
            example: { type: String },
          },
          { _id: false }
        ),
      ],
      default: undefined,
    },
  },
  { timestamps: false, versionKey: false }
);

export type WordDoc = InferSchemaType<typeof WordSchema>;

// Reuse the compiled model across Next.js hot reloads.
export const Word: Model<WordDoc> =
  mongoose.models.Word ?? mongoose.model<WordDoc>("Word", WordSchema);
