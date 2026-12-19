import crypto from "crypto";
import jwt from "jsonwebtoken";

const getBaseSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET environment variable is not configured");
  }
  return secret;
};

export const getUserJwtSecret = () => getBaseSecret();

export const getAdminJwtSecret = () => {
  if (process.env.JWT_ADMIN_SECRET) {
    return process.env.JWT_ADMIN_SECRET;
  }
  // Cryptographically derive a distinct signing key for admin tokens so user
  // JWTs cannot verify on admin endpoints and vice versa without RBAC role claims.
  return crypto
    .createHmac("sha256", getBaseSecret())
    .update("shopease:admin-jwt")
    .digest("hex");
};

export const signUserToken = (id, tokenVersion = 0) =>
  jwt.sign({ id, tokenVersion }, getUserJwtSecret(), {
    expiresIn: process.env.JWT_EXPIRE || "7d",
  });

export const signAdminToken = (id, sessionId) =>
  jwt.sign({ id, sessionId }, getAdminJwtSecret(), {
    expiresIn: process.env.JWT_EXPIRE || "7d",
  });

export const verifyUserToken = (token) =>
  jwt.verify(token, getUserJwtSecret());

export const verifyAdminToken = (token) =>
  jwt.verify(token, getAdminJwtSecret());
