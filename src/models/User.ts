import mongoose, { Schema, InferSchemaType, Model } from "mongoose";

/**
 * A login account. Passwords are stored as scrypt "salt:hash" strings
 * (see src/lib/auth.ts) — never in plain text.
 */
const UserSchema = new Schema(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      minlength: 3,
      maxlength: 20,
    },
    passwordHash: { type: String, required: true },
  },
  { timestamps: true, versionKey: false }
);

export type UserDoc = InferSchemaType<typeof UserSchema>;

export const User: Model<UserDoc> =
  mongoose.models.User ?? mongoose.model<UserDoc>("User", UserSchema);
