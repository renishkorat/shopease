import User from "../models/User.js";
import Order from "../models/Order.js";
import {
  PHONE_REGEX,
  PINCODE_REGEX,
  parsePagination,
  validateString,
} from "../utils/validators.js";
import { handleControllerError } from "../middleware/errorMiddleware.js";

const escapeRegex = (str) =>
  String(str).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// GET LOGGED-IN USER PROFILE
export const getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select("-password");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Account not found",
      });
    }

    res.status(200).json({
      success: true,
      user,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// UPDATE LOGGED-IN USER PROFILE
export const updateProfile = async (req, res) => {
  try {
    const { name, phone, address, city, state, pincode } = req.body || {};

    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Account not found",
      });
    }

    if (name !== undefined) {
      const nameCheck = validateString(name, {
        field: "Name",
        min: 2,
        max: 100,
        required: true,
      });
      if (!nameCheck.ok) {
        return res.status(400).json({
          success: false,
          message: nameCheck.message,
        });
      }
      user.name = nameCheck.value;
    }

    if (phone !== undefined) {
      if (typeof phone !== "string") {
        return res.status(400).json({
          success: false,
          message: "Phone number must be a string",
        });
      }
      const trimmedPhone = phone.trim();
      if (trimmedPhone && !PHONE_REGEX.test(trimmedPhone)) {
        return res.status(400).json({
          success: false,
          message: "Phone number must be 10 digits",
        });
      }
      user.phone = trimmedPhone;
    }

    if (address !== undefined) {
      const addrCheck = validateString(address, {
        field: "Address",
        min: 1,
        max: 300,
        required: false,
      });
      if (!addrCheck.ok) {
        return res.status(400).json({
          success: false,
          message: addrCheck.message,
        });
      }
      user.address = addrCheck.value;
    }

    if (city !== undefined) {
      const cityCheck = validateString(city, {
        field: "City",
        min: 1,
        max: 80,
        required: false,
      });
      if (!cityCheck.ok) {
        return res.status(400).json({
          success: false,
          message: cityCheck.message,
        });
      }
      user.city = cityCheck.value;
    }

    if (state !== undefined) {
      const stateCheck = validateString(state, {
        field: "State",
        min: 1,
        max: 80,
        required: false,
      });
      if (!stateCheck.ok) {
        return res.status(400).json({
          success: false,
          message: stateCheck.message,
        });
      }
      user.state = stateCheck.value;
    }

    if (pincode !== undefined) {
      if (typeof pincode !== "string") {
        return res.status(400).json({
          success: false,
          message: "Pincode must be a string",
        });
      }
      const trimmedPin = pincode.trim();
      if (trimmedPin && !PINCODE_REGEX.test(trimmedPin)) {
        return res.status(400).json({
          success: false,
          message: "Pincode must be 6 digits",
        });
      }
      user.pincode = trimmedPin;
    }

    await user.save();

    res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        address: user.address,
        city: user.city,
        state: user.state,
        pincode: user.pincode,
      },
    });
  } catch (error) {
    return handleControllerError(res, error, "Failed to update profile");
  }
};

// ADMIN: GET ALL CUSTOMERS WITH ORDER STATS (NEVER EXPOSES PASSWORDS)
export const getAllUsers = async (req, res) => {
  try {
    const { page, limit } = parsePagination(req.query, {
      defaultLimit: 12,
      maxLimit: 100,
    });
    const skip = (page - 1) * limit;
    const status = req.query.status || "all";

    const filter = {};

    if (status === "active") {
      filter.isActive = { $ne: false };
      filter.isBlocked = { $ne: true };
    } else if (status === "inactive") {
      filter.isActive = false;
    } else if (status === "blocked") {
      filter.isBlocked = true;
    }

    if (typeof req.query.search === "string" && req.query.search.trim()) {
      const safe = escapeRegex(req.query.search.slice(0, 100));
      filter.$or = [
        { name: { $regex: safe, $options: "i" } },
        { email: { $regex: safe, $options: "i" } },
        { phone: { $regex: safe, $options: "i" } },
      ];
    }

    const [users, total] = await Promise.all([
      User.find(filter)
        .select("-password -resetPasswordToken -resetPasswordExpire")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      User.countDocuments(filter),
    ]);

    const userIds = users.map((u) => u._id);
    const orderStats = userIds.length
      ? await Order.aggregate([
          { $match: { user: { $in: userIds } } },
          {
            $group: {
              _id: "$user",
              totalOrders: { $sum: 1 },
              totalSpent: {
                $sum: {
                  $cond: [
                    { $not: { $in: ["$orderStatus", ["CANCELLED", "RETURNED"]] } },
                    "$totalAmount",
                    0,
                  ],
                },
              },
              lastOrderDate: { $max: "$createdAt" },
            },
          },
        ])
      : [];

    const statsMap = new Map(
      orderStats.map((entry) => [String(entry._id), entry])
    );

    const enrichedUsers = users.map((user) => {
      const stat = statsMap.get(String(user._id));
      return {
        ...user,
        isActive: user.isActive !== false,
        isBlocked: Boolean(user.isBlocked),
        totalOrders: stat?.totalOrders || 0,
        totalSpent: Number((stat?.totalSpent || 0).toFixed(2)),
        lastOrderDate: stat?.lastOrderDate || null,
      };
    });

    res.status(200).json({
      success: true,
      total,
      page,
      pages: Math.ceil(total / limit),
      totalPages: Math.ceil(total / limit),
      users: enrichedUsers,
    });
  } catch (error) {
    return handleControllerError(res, error, "Failed to load customers");
  }
};
