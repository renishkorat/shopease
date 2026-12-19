
import mongoose from "mongoose";

const emailOTPSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    purpose: {
      type: String,
      enum: ["register", "user-login", "admin-login", "forgot-password"],
      required: true,
    },
    accountId: {
      type: mongoose.Schema.Types.ObjectId,
    },
    codeHash: {
      type: String,
      required: true,
    },
    pendingData: {
      type: mongoose.Schema.Types.Mixed,
      select: false,
    },
    attempts: {
      type: Number,
      default: 0,
    },
    lastSentAt: {
      type: Date,
      default: Date.now,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
  },
  { timestamps: true }
);

emailOTPSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
emailOTPSchema.index(
  { email: 1, purpose: 1 },
  { unique: true }
);

export default mongoose.model("EmailOTP", emailOTPSchema);
