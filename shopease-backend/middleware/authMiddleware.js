import User from "../models/User.js";
import Admin from "../models/Admin.js";
import { getAdminSessionExpiry } from "../utils/adminSession.js";
import { verifyAdminToken, verifyUserToken } from "../utils/jwt.js";

const DEFAULT_SESSION_MINUTES = 60;
const getSessionTtlMs = () =>
  Math.max(
    Number(process.env.ADMIN_SESSION_TTL_MINUTES) || DEFAULT_SESSION_MINUTES,
    1
  ) *
  60 *
  1000;

const extractBearerToken = (req) => {
  const header = req.headers.authorization;
  if (header && header.startsWith("Bearer ")) {
    const token = header.split(" ")[1];
    return token ? token.trim() : null;
  }
  return null;
};

/**
 * Authenticate a customer request against the dedicated `users` collection.
 * Verifies the user JWT signing key, account status, and tokenVersion.
 */
export const protectUser = async (req, res, next) => {
  try {
    const token = extractBearerToken(req);

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Not authorized. Please login.",
      });
    }

    const decoded = verifyUserToken(token);
    if (!decoded?.id) {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired token",
      });
    }

    const user = await User.findById(decoded.id)
      .select("-password -resetPasswordToken -resetPasswordExpire")
      .lean();

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Account no longer exists",
      });
    }

    if (user.isBlocked || user.isActive === false) {
      return res.status(403).json({
        success: false,
        message: user.isBlocked
          ? "Your account has been blocked. Contact support."
          : "Your account is deactivated. Contact support.",
      });
    }

    if ((decoded.tokenVersion ?? 0) !== (user.tokenVersion ?? 0)) {
      return res.status(401).json({
        success: false,
        message: "Session expired due to password change. Please login again.",
      });
    }

    req.user = user;
    next();
  } catch {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired token",
    });
  }
};

/**
 * Authenticate an administrator request against the dedicated `admins` collection.
 * Verifies the admin JWT signing key and enforces the active rolling session lock.
 */
export const protectAdmin = async (req, res, next) => {
  try {
    const token = extractBearerToken(req);

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Not authorized. Admin login required.",
      });
    }

    const decoded = verifyAdminToken(token);
    if (!decoded?.id || !decoded?.sessionId) {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired admin token",
      });
    }

    const admin = await Admin.findById(decoded.id)
      .select(
        "-password -resetPasswordToken -resetPasswordExpire +activeSessionId +activeSessionExpiresAt +isTabClosing"
      )
      .lean();

    if (!admin) {
      return res.status(401).json({
        success: false,
        message: "Admin account no longer exists",
      });
    }

    const now = new Date();

    if (!admin.activeSessionId || admin.activeSessionId !== decoded.sessionId) {
      return res.status(401).json({
        success: false,
        message: "Admin session is no longer active. Please login again.",
      });
    }

    if (admin.activeSessionExpiresAt && admin.activeSessionExpiresAt <= now) {
      await Admin.updateOne(
        { _id: admin._id, activeSessionId: admin.activeSessionId },
        { $set: { activeSessionId: null, activeSessionExpiresAt: null } }
      );

      return res.status(401).json({
        success: false,
        message: "Admin session expired. Please login again.",
      });
    }

    // Throttle rolling expiry writes to avoid a blocking DB write on every GET.
    // Always write immediately if the tab was marked as closing (page reload reclaim).
    const ttlMs = getSessionTtlMs();
    const remainingMs = admin.activeSessionExpiresAt
      ? new Date(admin.activeSessionExpiresAt).getTime() - now.getTime()
      : 0;
    const shouldRefreshExpiry =
      Boolean(admin.isTabClosing) || remainingMs < ttlMs * 0.8;

    if (shouldRefreshExpiry) {
      await Admin.updateOne(
        { _id: admin._id },
        {
          $set: {
            activeSessionExpiresAt: getAdminSessionExpiry(),
            isTabClosing: false,
          },
        }
      );
    }

    delete admin.activeSessionId;
    delete admin.activeSessionExpiresAt;
    delete admin.isTabClosing;

    req.admin = admin;
    next();
  } catch {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired admin token",
    });
  }
};
