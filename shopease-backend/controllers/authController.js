import crypto from "crypto";
import User from "../models/User.js";
import Admin from "../models/Admin.js";
import bcrypt from "bcryptjs";
import {
  createAndSendOTP,
  verifyOTP,
} from "../utils/emailOtp.js";
import { EMAIL_REGEX, OTP_REGEX } from "../utils/validators.js";
import { handleControllerError } from "../middleware/errorMiddleware.js";
import { signUserToken } from "../utils/jwt.js";

// Register: First send OTP, do not create user yet
export const registerUser = async (req, res) => {
  try {
    const { name, email, password } = req.body || {};

    if (
      typeof name !== "string" ||
      name.trim().length < 2 ||
      name.trim().length > 100 ||
      typeof email !== "string" ||
      !EMAIL_REGEX.test(email.trim()) ||
      typeof password !== "string" ||
      password.trim().length < 6 ||
      password.length > 128
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide valid name, email and password.",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    if (await User.findOne({ email: normalizedEmail })) {
      return res.status(400).json({
        success: false,
        message: "Email already exists",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    await createAndSendOTP({
      email: normalizedEmail,
      purpose: "register",
      pendingData: {
        name: name.trim(),
        password: hashedPassword,
      },
    });

    return res.status(200).json({
      success: true,
      requiresOTP: true,
      email: normalizedEmail,
      message: "OTP sent to your email. Verify to complete registration.",
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode
        ? error.message
        : "Unable to send verification email.",
    });
  }
};

// Verify Registration OTP
export const verifyRegisterOTP = async (req, res) => {
  try {
    const { email, otp } = req.body || {};
    const normalizedEmail =
      typeof email === "string" ? email.trim().toLowerCase() : "";

    if (
      !EMAIL_REGEX.test(normalizedEmail) ||
      typeof otp !== "string" ||
      !OTP_REGEX.test(otp)
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid email and 6-digit OTP are required.",
      });
    }

    const result = await verifyOTP({
      email: normalizedEmail,
      purpose: "register",
      otp,
    });

    if (!result.valid) {
      return res.status(400).json({
        success: false,
        message: result.message,
      });
    }

    if (!result.pendingData?.name || !result.pendingData?.password) {
      return res.status(400).json({
        success: false,
        message: "Registration session expired. Please register again.",
      });
    }

    const existingUser = await User.findOne({ email: normalizedEmail });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email already exists.",
      });
    }

    const user = await User.create({
      name: result.pendingData.name,
      email: normalizedEmail,
      password: result.pendingData.password,
    });

    const token = signUserToken(user._id, user.tokenVersion ?? 0);

    return res.status(201).json({
      success: true,
      message: "Email verified and registration successful.",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
      },
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Email already exists.",
      });
    }
    return handleControllerError(res, error, "Registration verification failed.");
  }
};

// User Login: Password check, then send OTP
export const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body || {};
    const normalizedEmail =
      typeof email === "string" ? email.trim().toLowerCase() : "";

    if (
      !EMAIL_REGEX.test(normalizedEmail) ||
      typeof password !== "string" ||
      !password ||
      password.length > 256
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid email and password are required.",
      });
    }

    const user = await User.findOne({
      email: normalizedEmail,
    }).select("+password");

    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    if (user.isBlocked || user.isActive === false) {
      return res.status(403).json({
        success: false,
        message: user.isBlocked
          ? "Your account has been blocked."
          : "Your account is deactivated.",
      });
    }

    await createAndSendOTP({
      email: normalizedEmail,
      purpose: "user-login",
      accountId: user._id,
    });

    return res.status(200).json({
      success: true,
      requiresOTP: true,
      email: normalizedEmail,
      message: "Login OTP sent to your email.",
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode
        ? error.message
        : "Unable to send login OTP.",
    });
  }
};

// Verify User Login OTP
export const verifyLoginOTP = async (req, res) => {
  try {
    const { email, otp } = req.body || {};
    const normalizedEmail =
      typeof email === "string" ? email.trim().toLowerCase() : "";

    if (
      !EMAIL_REGEX.test(normalizedEmail) ||
      typeof otp !== "string" ||
      !OTP_REGEX.test(otp)
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid email and 6-digit OTP are required.",
      });
    }

    const result = await verifyOTP({
      email: normalizedEmail,
      purpose: "user-login",
      otp,
    });

    if (!result.valid) {
      return res.status(400).json({
        success: false,
        message: result.message,
      });
    }

    const user = await User.findById(result.accountId);

    if (
      !user ||
      user.email !== normalizedEmail ||
      user.isBlocked ||
      user.isActive === false
    ) {
      return res.status(403).json({
        success: false,
        message: "Account is unavailable.",
      });
    }

    const token = signUserToken(user._id, user.tokenVersion ?? 0);

    return res.status(200).json({
      success: true,
      message: "Login successful.",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
      },
    });
  } catch {
    return res.status(500).json({
      success: false,
      message: "Login verification failed.",
    });
  }
};

// Get Logged-in User
export const getMe = async (req, res) => {
  try {
    return res.status(200).json({
      success: true,
      user: req.user,
    });
  } catch {
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};

// Forgot Password: Send Email OTP
export const forgotPassword = async (req, res) => {
  try {
    const { email, accountType } = req.body || {};

    if (typeof email !== "string" || !EMAIL_REGEX.test(email.trim())) {
      return res.status(400).json({
        success: false,
        message: "Valid email address is required",
      });
    }

    if (accountType !== undefined && !["admin", "user"].includes(accountType)) {
      return res.status(400).json({
        success: false,
        message: "Invalid account type",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    let account = null;
    let resolvedType = "user";

    if (accountType === "admin") {
      account = await Admin.findOne({ email: normalizedEmail });
      resolvedType = "admin";
    } else if (accountType === "user") {
      account = await User.findOne({ email: normalizedEmail });
      resolvedType = "user";
    } else {
      account = await User.findOne({ email: normalizedEmail });
      if (account) {
        resolvedType = "user";
      } else {
        account = await Admin.findOne({ email: normalizedEmail });
        resolvedType = "admin";
      }
    }

    const genericMessage =
      "If an account with that email exists, a password reset OTP has been sent to your email.";

    if (
      !account ||
      (resolvedType === "user" &&
        (account.isBlocked || account.isActive === false))
    ) {
      return res.status(200).json({
        success: true,
        requiresOTP: true,
        email: normalizedEmail,
        message: genericMessage,
      });
    }

    await createAndSendOTP({
      email: normalizedEmail,
      purpose: "forgot-password",
      accountId: account._id,
      pendingData: {
        accountType: resolvedType,
      },
    });

    return res.status(200).json({
      success: true,
      requiresOTP: true,
      email: normalizedEmail,
      message: genericMessage,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode
        ? error.message
        : "Unable to send password reset OTP.",
    });
  }
};

// Verify Forgot Password OTP & issue reset token
export const verifyForgotPasswordOTP = async (req, res) => {
  try {
    const { email, otp } = req.body || {};
    const normalizedEmail =
      typeof email === "string" ? email.trim().toLowerCase() : "";

    if (
      !EMAIL_REGEX.test(normalizedEmail) ||
      typeof otp !== "string" ||
      !OTP_REGEX.test(otp)
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid email and 6-digit OTP are required.",
      });
    }

    const result = await verifyOTP({
      email: normalizedEmail,
      purpose: "forgot-password",
      otp,
    });

    if (!result.valid) {
      return res.status(400).json({
        success: false,
        message: result.message,
      });
    }

    const targetType = result.pendingData?.accountType;
    let account = null;
    let resolvedType = targetType === "admin" ? "admin" : "user";

    if (targetType === "admin") {
      account = await Admin.findById(result.accountId);
    } else if (targetType === "user") {
      account = await User.findById(result.accountId);
    } else {
      account = await User.findById(result.accountId);
      if (account) {
        resolvedType = "user";
      } else {
        account = await Admin.findById(result.accountId);
        resolvedType = "admin";
      }
    }

    if (
      !account ||
      account.email !== normalizedEmail ||
      (resolvedType === "user" &&
        (account.isBlocked || account.isActive === false))
    ) {
      return res.status(403).json({
        success: false,
        message: "Account is unavailable.",
      });
    }

    const resetToken = crypto.randomBytes(32).toString("hex");
    account.resetPasswordToken = crypto
      .createHash("sha256")
      .update(resetToken)
      .digest("hex");
    account.resetPasswordExpire = new Date(Date.now() + 15 * 60 * 1000);

    await account.save({ validateBeforeSave: false });

    const resetPath = `/reset-password/${resetToken}`;

    return res.status(200).json({
      success: true,
      message: "OTP verified. You can now reset your password.",
      resetToken,
      resetPath,
    });
  } catch (error) {
    console.log("Error in verifyForgotPasswordOTP controller:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to verify password reset OTP.",
    });
  }
};

// Reset Password
export const resetPassword = async (req, res) => {
  try {
    const { token } = req.params;
    const { password } = req.body || {};

    if (
      typeof token !== "string" ||
      token.trim().length < 10 ||
      token.trim().length > 200
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid reset token",
      });
    }

    if (
      typeof password !== "string" ||
      password.trim().length < 6 ||
      password.length > 128
    ) {
      return res.status(400).json({
        success: false,
        message: "Password must be 6 to 128 characters (not spaces only)",
      });
    }

    const hashedToken = crypto
      .createHash("sha256")
      .update(token.trim())
      .digest("hex");

    const resetFilter = {
      resetPasswordToken: hashedToken,
      resetPasswordExpire: { $gt: Date.now() },
    };
    const resetSelect = "+password +resetPasswordToken +resetPasswordExpire";

    const userAccount = await User.findOne(resetFilter).select(resetSelect);
    const adminAccount = userAccount
      ? null
      : await Admin.findOne(resetFilter).select(resetSelect);

    const account = userAccount || adminAccount;

    if (!account) {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired password reset token",
      });
    }

    account.password = await bcrypt.hash(password, 12);
    account.resetPasswordToken = undefined;
    account.resetPasswordExpire = undefined;

    if (adminAccount) {
      account.activeSessionId = null;
      account.activeSessionExpiresAt = null;
      account.isTabClosing = false;
    } else {
      account.tokenVersion = (account.tokenVersion || 0) + 1;
    }

    await account.save();

    return res.status(200).json({
      success: true,
      message: "Password reset successful. Please log in with your new password.",
    });
  } catch (error) {
    console.log("Error in resetPassword controller:", error.message);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};
