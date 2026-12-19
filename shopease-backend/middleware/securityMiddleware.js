// import rateLimit from "express-rate-limit";
import { rateLimit } from "express-rate-limit";
const isPlainObject = (value) =>
  value !== null &&
  typeof value === "object" &&
  !Array.isArray(value) &&
  !Buffer.isBuffer(value) &&
  !(value instanceof Date);

/**
 * Recursively strip MongoDB operator keys (`$` prefixes and `.` in keys)
 * in-place so Express 5 read-only req.query getters are never reassigned.
 */
const sanitizeObjectInPlace = (target) => {
  if (Array.isArray(target)) {
    for (let i = 0; i < target.length; i += 1) {
      if (isPlainObject(target[i]) || Array.isArray(target[i])) {
        sanitizeObjectInPlace(target[i]);
      }
    }
    return;
  }

  if (!isPlainObject(target)) return;

  for (const key of Object.keys(target)) {
    if (key.startsWith("$") || key.includes(".")) {
      delete target[key];
      continue;
    }

    const val = target[key];
    if (isPlainObject(val) || Array.isArray(val)) {
      sanitizeObjectInPlace(val);
    }
  }
};

export const sanitizeRequest = (req, _res, next) => {
  if (req.body && (isPlainObject(req.body) || Array.isArray(req.body))) {
    sanitizeObjectInPlace(req.body);
  }
  if (req.params && isPlainObject(req.params)) {
    sanitizeObjectInPlace(req.params);
  }
  // In Express 5, req.query is a getter that returns a fresh object on every read.
  // Sanitize it once and shadow the getter on `req` so downstream handlers read the sanitized object.
  const currentQuery = req.query;
  if (currentQuery && isPlainObject(currentQuery)) {
    sanitizeObjectInPlace(currentQuery);
    Object.defineProperty(req, "query", {
      value: currentQuery,
      enumerable: true,
      configurable: true,
      writable: true,
    });
  }
  next();
};

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many authentication attempts. Please try again in 15 minutes.",
  },
});

export const couponValidateRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many coupon validation requests. Please try again shortly.",
  },
});

export const tabClosingRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many session beacon requests. Please try again shortly.",
  },
});

export const enquiryRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many enquiry submissions. Please try again later.",
  },
});

export const apiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 600,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many requests from this IP. Please slow down.",
  },
});
