import AdminActivityLog from "../models/AdminActivityLog.js";

/**
 * Record an administrative action without blocking or failing the primary request.
 */
export const logAdminActivity = async (
  req,
  { action, module, targetId = "", details = "", adminOverride = null }
) => {
  try {
    const actor = adminOverride || req.admin;
    await AdminActivityLog.create({
      admin: actor?._id || null,
      adminName: actor?.name || "System",
      adminEmail: actor?.email || "",
      action,
      module,
      targetId: targetId ? String(targetId) : "",
      details: details ? String(details).slice(0, 500) : "",
      ip: req.ip || req.headers["x-forwarded-for"] || "",
      userAgent: String(req.headers["user-agent"] || "").slice(0, 250),
    });
  } catch (err) {
    console.error("Admin activity log error:", err.message);
  }
};
