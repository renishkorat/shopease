import mongoose from "mongoose";
import Admin from "../models/Admin.js";
import User from "../models/User.js";

/**
 * Move any legacy admin documents (from the old RBAC `users` collection)
 * into the dedicated `admins` collection so admins and customers stay separated.
 */
export async function migrateLegacyAdmins() {
  if (mongoose.connection.readyState !== 1) return;

  try {
    const legacyAdmins = await User.collection
      .find({ role: "admin" })
      .toArray();

    if (!legacyAdmins.length) return;

    for (const legacy of legacyAdmins) {
      const normalizedEmail = String(legacy.email || "").trim().toLowerCase();
      if (!normalizedEmail) continue;

      const existingAdmin = await Admin.findOne({ email: normalizedEmail });

      if (!existingAdmin) {
        await Admin.collection.insertOne({
          _id: legacy._id,
          name: legacy.name,
          email: normalizedEmail,
          password: legacy.password,
          phone: legacy.phone || "",
          ...(legacy.resetPasswordToken && {
            resetPasswordToken: legacy.resetPasswordToken,
          }),
          ...(legacy.resetPasswordExpire && {
            resetPasswordExpire: legacy.resetPasswordExpire,
          }),
          createdAt: legacy.createdAt || new Date(),
          updatedAt: legacy.updatedAt || new Date(),
        });
      }

      await User.collection.deleteOne({ _id: legacy._id });
    }

    console.log(
      `Migrated ${legacyAdmins.length} legacy admin account(s) to admins collection`
    );
  } catch (error) {
    console.error("Legacy admin migration error:", error.message);
  }
}
