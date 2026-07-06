import mongoose, { Schema, InferSchemaType, Model } from "mongoose";

/**
 * One country with its capital city's coordinates.
 *
 * `lat`/`lng` are the capital's coordinates in decimal degrees — the
 * inputs to the Haversine (distance) and bearing (direction) formulas.
 * `order` is a unique shuffled index used to pick the daily country.
 */
const CountrySchema = new Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    /** ISO-3166 alpha-2 code, e.g. "FR" — also used for the flag emoji. */
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      minlength: 2,
      maxlength: 2,
    },
    capital: { type: String, required: true, trim: true },
    lat: { type: Number, required: true, min: -90, max: 90 },
    lng: { type: Number, required: true, min: -180, max: 180 },
    order: { type: Number, required: true, unique: true },
    /** LLM-generated fun fact, cached after the first lookup. */
    funFact: { type: String },
  },
  { timestamps: false, versionKey: false }
);

export type CountryDoc = InferSchemaType<typeof CountrySchema>;

export const Country: Model<CountryDoc> =
  mongoose.models.Country ?? mongoose.model<CountryDoc>("Country", CountrySchema);
