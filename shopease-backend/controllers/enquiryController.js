import mongoose from "mongoose";
import Enquiry from "../models/Enquiry.js";
import User from "../models/User.js";
import { logAdminActivity } from "../utils/activityLogger.js";
import {
  EMAIL_REGEX,
  parsePagination,
  validateString,
} from "../utils/validators.js";
import { handleControllerError } from "../middleware/errorMiddleware.js";
import { verifyUserToken } from "../utils/jwt.js";

const VALID_ENQUIRY_STATUSES = ["NEW", "IN_PROGRESS", "RESOLVED"];

const escapeRegex = (str) =>
  String(str).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Optionally resolves a customer account ID from a Bearer token without
 * rejecting guest visitors who submit the Contact form.
 */
const resolveOptionalUserId = async (req) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
    const token = authHeader.split(" ")[1];
    if (!token) return null;

    const decoded = verifyUserToken(token);
    if (!decoded?.id) return null;

    const user = await User.findById(decoded.id)
      .select("_id isBlocked isActive tokenVersion")
      .lean();
    if (!user || user.isBlocked || user.isActive === false) return null;
    if ((decoded.tokenVersion ?? 0) !== (user.tokenVersion ?? 0)) return null;
    return user._id;
  } catch {
    return null;
  }
};

// PUBLIC: Submit a customer enquiry from the Contact page
export const createEnquiry = async (req, res) => {
  try {
    const { name, email, subject = "", message } = req.body || {};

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

    const emailCheck = validateString(email, {
      field: "Email",
      min: 5,
      max: 160,
      required: true,
    });
    if (!emailCheck.ok) {
      return res.status(400).json({
        success: false,
        message: emailCheck.message,
      });
    }
    const normalizedEmail = emailCheck.value.toLowerCase();
    if (!EMAIL_REGEX.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email address",
      });
    }

    const subjectCheck = validateString(subject, {
      field: "Subject",
      min: 1,
      max: 160,
      required: false,
    });
    if (!subjectCheck.ok) {
      return res.status(400).json({
        success: false,
        message: subjectCheck.message,
      });
    }

    const messageCheck = validateString(message, {
      field: "Message",
      min: 10,
      max: 2000,
      required: true,
    });
    if (!messageCheck.ok) {
      return res.status(400).json({
        success: false,
        message: messageCheck.message,
      });
    }

    const userId = await resolveOptionalUserId(req);

    const enquiry = await Enquiry.create({
      name: nameCheck.value,
      email: normalizedEmail,
      subject: subjectCheck.value,
      message: messageCheck.value,
      user: userId,
    });

    return res.status(201).json({
      success: true,
      message: "Message received! Our support team will reply within 24 hours.",
      enquiry: {
        _id: enquiry._id,
        name: enquiry.name,
        email: enquiry.email,
        subject: enquiry.subject,
        message: enquiry.message,
        status: enquiry.status,
        createdAt: enquiry.createdAt,
      },
    });
  } catch (error) {
    return handleControllerError(res, error, "Failed to submit enquiry");
  }
};

// ADMIN: List enquiries with search, status filter, summary counts, and pagination
export const getAdminEnquiries = async (req, res) => {
  try {
    const { search = "", status = "ALL" } = req.query;
    const filter = {};

    const normalizedStatus = String(status || "ALL").toUpperCase();
    if (
      normalizedStatus !== "ALL" &&
      VALID_ENQUIRY_STATUSES.includes(normalizedStatus)
    ) {
      filter.status = normalizedStatus;
    }

    if (typeof search === "string" && search.trim()) {
      const safe = escapeRegex(search);
      filter.$or = [
        { name: { $regex: safe, $options: "i" } },
        { email: { $regex: safe, $options: "i" } },
        { subject: { $regex: safe, $options: "i" } },
        { message: { $regex: safe, $options: "i" } },
      ];
    }

    const { page: currentPage, limit: pageLimit } = parsePagination(req.query, {
      defaultLimit: 12,
      maxLimit: 100,
    });

    const [total, enquiries, statusCountsRaw] = await Promise.all([
      Enquiry.countDocuments(filter),
      Enquiry.find(filter)
        .select("-__v")
        .populate("user", "name email phone")
        .populate("resolvedBy", "name email")
        .sort({ createdAt: -1 })
        .skip((currentPage - 1) * pageLimit)
        .limit(pageLimit)
        .lean(),
      Enquiry.aggregate([
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
    ]);

    const statusCountsMap = new Map(
      statusCountsRaw.map((row) => [row._id, row.count])
    );
    const newCount = statusCountsMap.get("NEW") || 0;
    const inProgressCount = statusCountsMap.get("IN_PROGRESS") || 0;
    const resolvedCount = statusCountsMap.get("RESOLVED") || 0;
    const allCount = statusCountsRaw.reduce((sum, row) => sum + row.count, 0);

    return res.status(200).json({
      success: true,
      total,
      page: currentPage,
      totalPages: Math.max(1, Math.ceil(total / pageLimit)),
      counts: {
        all: allCount,
        NEW: newCount,
        IN_PROGRESS: inProgressCount,
        RESOLVED: resolvedCount,
      },
      enquiries,
    });
  } catch (error) {
    return handleControllerError(res, error, "Failed to load enquiries");
  }
};

// ADMIN: Update enquiry status and/or internal admin note
export const updateEnquiry = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid enquiry ID",
      });
    }

    const enquiry = await Enquiry.findById(id);
    if (!enquiry) {
      return res.status(404).json({
        success: false,
        message: "Enquiry not found",
      });
    }

    const { status, adminNote } = req.body || {};

    if (status === undefined && adminNote === undefined) {
      return res.status(400).json({
        success: false,
        message: "Provide status or adminNote to update",
      });
    }

    if (status !== undefined) {
      const normalizedStatus = String(status).trim().toUpperCase();
      if (!VALID_ENQUIRY_STATUSES.includes(normalizedStatus)) {
        return res.status(400).json({
          success: false,
          message: "Invalid enquiry status",
        });
      }
      enquiry.status = normalizedStatus;
      if (normalizedStatus === "RESOLVED") {
        enquiry.resolvedAt = new Date();
        enquiry.resolvedBy = req.admin._id;
      } else {
        enquiry.resolvedAt = null;
        enquiry.resolvedBy = null;
      }
    }

    if (adminNote !== undefined) {
      const noteCheck = validateString(adminNote, {
        field: "Admin note",
        min: 1,
        max: 1000,
        required: false,
      });
      if (!noteCheck.ok) {
        return res.status(400).json({
          success: false,
          message: noteCheck.message,
        });
      }
      enquiry.adminNote = noteCheck.value;
    }

    await enquiry.save();

    const populated = await Enquiry.findById(enquiry._id)
      .select("-__v")
      .populate("user", "name email phone")
      .populate("resolvedBy", "name email")
      .lean();

    await logAdminActivity(req, {
      action: "UPDATE_ENQUIRY",
      module: "ENQUIRY",
      targetId: enquiry._id,
      details: `Updated enquiry from ${enquiry.email} to ${enquiry.status}`,
    });

    return res.status(200).json({
      success: true,
      message: "Enquiry updated successfully",
      enquiry: populated,
    });
  } catch (error) {
    return handleControllerError(res, error, "Failed to update enquiry");
  }
};

// ADMIN: Delete enquiry
export const deleteEnquiry = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid enquiry ID",
      });
    }

    const enquiry = await Enquiry.findByIdAndDelete(id);
    if (!enquiry) {
      return res.status(404).json({
        success: false,
        message: "Enquiry not found",
      });
    }

    await logAdminActivity(req, {
      action: "DELETE_ENQUIRY",
      module: "ENQUIRY",
      targetId: id,
      details: `Deleted enquiry from ${enquiry.email}`,
    });

    return res.status(200).json({
      success: true,
      message: "Enquiry deleted successfully",
    });
  } catch (error) {
    return handleControllerError(res, error, "Failed to delete enquiry");
  }
};
