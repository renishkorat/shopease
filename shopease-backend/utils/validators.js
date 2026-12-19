export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const PHONE_REGEX = /^[0-9]{10}$/;
export const PINCODE_REGEX = /^[0-9]{6}$/;
export const OTP_REGEX = /^\d{6}$/;
export const COUPON_CODE_REGEX = /^[A-Z0-9_-]{3,30}$/;
export const HEX_TOKEN_64_REGEX = /^[a-f0-9]{64}$/i;

export const isValidHttpUrl = (value) => {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 1000) return false;
  try {
    const parsed = new URL(trimmed);
    return (
      (parsed.protocol === "http:" || parsed.protocol === "https:") &&
      Boolean(parsed.hostname)
    );
  } catch {
    return false;
  }
};

const buildUploadedImageRegex = (folder) =>
  new RegExp(`^/api/uploads/${folder}/[a-zA-Z0-9._-]+$`);

const UPLOADED_PRODUCT_IMAGE_REGEX = buildUploadedImageRegex("products");
const UPLOADED_CATEGORY_IMAGE_REGEX = buildUploadedImageRegex("categories");

const isValidImageReference = (value, uploadRegex) => {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 1000) return false;
  if (uploadRegex.test(trimmed) && !trimmed.includes("..")) {
    return true;
  }
  return isValidHttpUrl(trimmed);
};

export const isValidProductImage = (value) =>
  isValidImageReference(value, UPLOADED_PRODUCT_IMAGE_REGEX);

export const isValidCategoryImage = (value) =>
  isValidImageReference(value, UPLOADED_CATEGORY_IMAGE_REGEX);

/**
 * Strictly parses a finite number. Rejects "", null, undefined, booleans, arrays, and objects.
 * Returns null if invalid.
 */
export const parseStrictNumber = (value) => {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return null;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
};

/**
 * Strictly parses a boolean without coercing arbitrary strings like "false" to true.
 * Returns null if invalid.
 */
export const parseStrictBoolean = (value) => {
  if (typeof value === "boolean") return value;
  return null;
};

/**
 * Validates and trims a string within length bounds.
 * Returns { ok: true, value } or { ok: false, message }.
 */
export const validateString = (
  value,
  { field = "Field", min = 1, max = 500, required = true } = {}
) => {
  if (value === undefined || value === null || value === "") {
    if (!required) return { ok: true, value: "" };
    return { ok: false, message: `${field} is required` };
  }
  if (typeof value !== "string") {
    return { ok: false, message: `${field} must be a string` };
  }
  const trimmed = value.trim();
  if (!trimmed) {
    if (!required) return { ok: true, value: "" };
    return { ok: false, message: `${field} is required` };
  }
  if (trimmed.length < min) {
    return {
      ok: false,
      message: `${field} must be at least ${min} characters`,
    };
  }
  if (trimmed.length > max) {
    return {
      ok: false,
      message: `${field} cannot exceed ${max} characters`,
    };
  }
  return { ok: true, value: trimmed };
};

/**
 * Parses integer pagination query params safely.
 */
export const parsePagination = (
  query = {},
  { defaultLimit = 20, maxLimit = 100 } = {}
) => {
  const rawPage = Number.parseInt(query.page, 10);
  const rawLimit = Number.parseInt(query.limit, 10);

  const page = Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : 1;
  const limit =
    Number.isFinite(rawLimit) && rawLimit >= 1
      ? Math.min(maxLimit, rawLimit)
      : defaultLimit;

  return { page, limit };
};
