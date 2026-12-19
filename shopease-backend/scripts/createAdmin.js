import "dotenv/config";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import Admin from "../models/Admin.js";

const [, , emailArg, passwordArg, nameArg = "ShopEase Admin"] = process.argv;

const email = typeof emailArg === "string" ? emailArg.trim().toLowerCase() : "";
const password = typeof passwordArg === "string" ? passwordArg : "";
const name = typeof nameArg === "string" && nameArg.trim() ? nameArg.trim() : "ShopEase Admin";

if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 6) {
  console.error(
    "Usage: npm run create-admin -- <email> <password(min 6 chars)> [name]"
  );
  process.exit(1);
}

try {
  await mongoose.connect(process.env.MONGO_URI);
  const hashedPassword = await bcrypt.hash(password, 12);

  const existing = await Admin.findOne({ email });
  if (existing) {
    existing.name = name;
    existing.password = hashedPassword;
    existing.activeSessionId = null;
    existing.activeSessionExpiresAt = null;
    await existing.save();
    console.log(`Updated existing admin password & cleared active session: ${email}`);
  } else {
    await Admin.create({
      name,
      email,
      password: hashedPassword,
    });
    console.log(`Created new admin account: ${email}`);
  }
} catch (error) {
  console.error("Failed to create/update admin:", error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
