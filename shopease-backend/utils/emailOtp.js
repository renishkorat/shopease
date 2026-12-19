
import crypto from "crypto";
import { randomInt } from "crypto";
import EmailOTP from "../models/EmailOTP.js";
import { sendOTPEmail } from "../config/email.js";

const hashOTP = (otp) => {
  const secret = process.env.OTP_SECRET;
  if (!secret) {
    throw new Error("OTP_SECRET environment variable is not configured");
  }
  return crypto
    .createHmac("sha256", secret)
    .update(String(otp))
    .digest("hex");
};

export const createAndSendOTP = async ({
  email,
  purpose,
  accountId = null,
  pendingData = null,
}) => {
  const existing = await EmailOTP.findOne({ email, purpose });

  if (
    existing &&
    Date.now() - existing.lastSentAt.getTime() < 60 * 1000
  ) {
    const error = new Error("Please wait 60 seconds before requesting another OTP.");
    error.statusCode = 429;
    throw error;
  }

  const otp = String(randomInt(100000, 1000000));

  console.log("Generated OTP:", otp);

  await EmailOTP.findOneAndUpdate(
    { email, purpose },
    {
      email,
      purpose,
      accountId,
      pendingData,
      codeHash: hashOTP(otp),
      attempts: 0,
      lastSentAt: new Date(),
      expiresAt: new Date(Date.now() + 5 * 60 * 1000),
    },
    {
  upsert: true,
  returnDocument: "after",
  setDefaultsOnInsert: true
}
  );

  try {
    await sendOTPEmail(email, otp, purpose);
  } catch (error) {
    await EmailOTP.deleteOne({ email, purpose });
    throw error;
  }
};

export const verifyOTP = async ({ email, purpose, otp }) => {
  const now = new Date();
  const record = await EmailOTP.findOne({ email, purpose }).select(
    "+pendingData"
  );

  if (!record) {
    return { valid: false, message: "OTP not found. Please request a new OTP." };
  }

  if (record.expiresAt <= now) {
    await EmailOTP.deleteOne({ _id: record._id });
    return { valid: false, message: "OTP expired. Please request a new OTP." };
  }

  if (record.attempts >= 5) {
    await EmailOTP.deleteOne({ _id: record._id });
    return { valid: false, message: "Too many incorrect attempts. Request a new OTP." };
  }

  const submittedHash = hashOTP(otp);
  const submittedBuf = Buffer.from(submittedHash, "hex");
  const storedBuf = Buffer.from(String(record.codeHash || ""), "hex");
  const isValidHash =
    submittedBuf.length === storedBuf.length &&
    crypto.timingSafeEqual(submittedBuf, storedBuf);

  if (!isValidHash) {
    const updated = await EmailOTP.findOneAndUpdate(
      { _id: record._id, attempts: { $lt: 5 } },
      { $inc: { attempts: 1 } },
      { returnDocument: "after" }
    );
    if (!updated || updated.attempts >= 5) {
      await EmailOTP.deleteOne({ _id: record._id });
      return { valid: false, message: "Too many incorrect attempts. Request a new OTP." };
    }

    return { valid: false, message: "Invalid OTP." };
  }

  const consumed = await EmailOTP.findOneAndDelete({
    _id: record._id,
    codeHash: record.codeHash,
    expiresAt: { $gt: now },
    attempts: { $lt: 5 },
  }).select("+pendingData");

  if (!consumed) {
    return {
      valid: false,
      message: "OTP is invalid, expired, or already used. Please request a new OTP.",
    };
  }

  return {
    valid: true,
    accountId: consumed.accountId,
    pendingData: consumed.pendingData,
  };
};
