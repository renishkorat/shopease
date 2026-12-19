import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOADS_ROOT = path.resolve(__dirname, "..", "uploads");

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
];

export const detectImageExtension = (buffer) => {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "jpg";
  }
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return "png";
  }
  const gifHeader = buffer.subarray(0, 6).toString("ascii");
  if (gifHeader === "GIF87a" || gifHeader === "GIF89a") {
    return "gif";
  }
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "webp";
  }
  return null;
};

/**
 * Validates raw image magic bytes and writes the file under `uploads/<folder>`.
 * Returns `{ ok: true, url }` or `{ ok: false, status, message }`.
 */
export const saveUploadedImage = async (
  fileBuffer,
  { folder, prefix }
) => {
  if (!Buffer.isBuffer(fileBuffer) || fileBuffer.length === 0) {
    return {
      ok: false,
      status: 400,
      message: "Please select an image file to upload (JPG, PNG, WEBP, GIF)",
    };
  }

  const ext = detectImageExtension(fileBuffer);
  if (!ext) {
    return {
      ok: false,
      status: 400,
      message: "Unsupported image file. Allowed formats: JPG, PNG, WEBP, GIF",
    };
  }

  const targetDir = path.join(UPLOADS_ROOT, folder);
  await fs.mkdir(targetDir, { recursive: true });
  const filename = `${prefix}-${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${ext}`;
  const targetPath = path.join(targetDir, filename);
  await fs.writeFile(targetPath, fileBuffer);

  return {
    ok: true,
    url: `/api/uploads/${folder}/${filename}`,
  };
};
