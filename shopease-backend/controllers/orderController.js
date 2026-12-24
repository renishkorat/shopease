import mongoose from "mongoose";
import Order from "../models/Order.js";
import Cart from "../models/Cart.js";
import Product from "../models/Product.js";
import Coupon from "../models/Coupon.js";
import Review from "../models/Review.js";
import StoreSettings from "../models/StoreSettings.js";
import { evaluateCouponForOrder } from "../utils/couponHelper.js";
import {
  getActiveDealDiscountMap,
  getEffectiveUnitPrice,
} from "../utils/dealHelper.js";
import { logAdminActivity } from "../utils/activityLogger.js";
import {
  PHONE_REGEX,
  PINCODE_REGEX,
  parsePagination,
  parseStrictNumber,
} from "../utils/validators.js";
import { handleControllerError } from "../middleware/errorMiddleware.js";

const ALLOWED_ORDER_STATUSES = [
  "PLACED",
  "CONFIRMED",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
  "RETURN_REQUESTED",
  "RETURNED",
];
const ALLOWED_PAYMENT_STATUSES = ["PENDING", "PAID", "FAILED", "REFUNDED"];

const createHttpError = (statusCode, message) =>
  Object.assign(new Error(message), { statusCode });

const CANCELLABLE_ORDER_STATUSES = ["PLACED", "CONFIRMED"];
const RETURN_WINDOW_DAYS = 7;
const RETURN_WINDOW_MS = RETURN_WINDOW_DAYS * 24 * 60 * 60 * 1000;

const isWithinReturnWindow = (order, now = new Date()) => {
  const referenceDate = order?.deliveredAt || order?.updatedAt || order?.createdAt;
  if (!referenceDate) return false;
  const deliveredTime = new Date(referenceDate).getTime();
  if (Number.isNaN(deliveredTime)) return false;
  return now.getTime() - deliveredTime <= RETURN_WINDOW_MS;
};
const ALLOWED_PAYMENT_METHODS = [
  "COD",
  "ONLINE",
  "Google Pay",
  "PhonePe",
  "Paytm",
];
const ADMIN_ORDER_TRANSITIONS = {
  PLACED: ["CONFIRMED", "SHIPPED", "DELIVERED", "CANCELLED"],
  CONFIRMED: ["SHIPPED", "DELIVERED", "CANCELLED"],
  SHIPPED: ["DELIVERED", "CANCELLED"],
  DELIVERED: [],
  RETURN_REQUESTED: ["RETURNED", "DELIVERED"],
  CANCELLED: [],
  RETURNED: [],
};

const restoreOrderStock = async (items = []) => {
  for (const item of items) {
    await Product.updateOne(
      { _id: item.product },
      { $inc: { stock: item.quantity } }
    );
  }
};

const restoreCouponUsage = async (couponCode, userId) => {
  if (!couponCode || !userId) return;
  const normalizedCode = String(couponCode).trim().toUpperCase();
  if (!normalizedCode) return;

  await Coupon.updateOne(
    {
      code: normalizedCode,
      usedCount: { $gt: 0 },
      usedBy: {
        $elemMatch: {
          user: userId,
          count: { $gt: 0 },
        },
      },
    },
    {
      $inc: {
        usedCount: -1,
        "usedBy.$.count": -1,
      },
    }
  );
};

const escapeRegex = (str) =>
  String(str).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const attachUserReviewsToOrders = async (orders = [], userId) => {
  if (!Array.isArray(orders) || orders.length === 0 || !userId) {
    return orders;
  }

  const orderIds = orders.map((order) => order._id);
  const reviews = await Review.find({
    user: userId,
    order: { $in: orderIds },
  }).lean();

  const reviewMap = new Map();
  for (const review of reviews) {
    reviewMap.set(`${String(review.order)}_${String(review.product)}`, review);
  }

  return orders.map((orderDoc) => {
    const plain =
      typeof orderDoc.toObject === "function" ? orderDoc.toObject() : orderDoc;
    const orderIdStr = String(plain._id);

    return {
      ...plain,
      items: Array.isArray(plain.items)
        ? plain.items.map((item) => {
            const match = reviewMap.get(`${orderIdStr}_${String(item.product)}`);
            return {
              ...item,
              userRating: match ? match.rating : null,
              userComment: match ? match.comment || "" : "",
              ratedAt: match ? match.updatedAt || match.createdAt : null,
            };
          })
        : [],
    };
  });
};

// CREATE ORDER / CHECKOUT
export const createOrder = async (req, res) => {
  try {
    const {
      shippingAddress,
      paymentMethod = "COD",
      couponCode,
    } = req.body || {};

    if (couponCode !== undefined && couponCode !== null && typeof couponCode !== "string") {
      return res.status(400).json({
        success: false,
        message: "Coupon code must be a string",
      });
    }

    if (!shippingAddress || typeof shippingAddress !== "object") {
      return res.status(400).json({
        success: false,
        message: "Complete shipping address is required",
      });
    }

    if (
      typeof shippingAddress.fullName !== "string" ||
      shippingAddress.fullName.trim().length < 2 ||
      shippingAddress.fullName.trim().length > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Full name must be between 2 and 100 characters",
      });
    }

    if (
      typeof shippingAddress.phone !== "string" ||
      !PHONE_REGEX.test(shippingAddress.phone.trim())
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid 10 digit phone number is required",
      });
    }

    if (
      typeof shippingAddress.address !== "string" ||
      shippingAddress.address.trim().length < 5 ||
      shippingAddress.address.trim().length > 300
    ) {
      return res.status(400).json({
        success: false,
        message: "Complete address must be at least 5 characters",
      });
    }

    if (
      typeof shippingAddress.city !== "string" ||
      shippingAddress.city.trim().length < 2 ||
      shippingAddress.city.trim().length > 80
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid city name is required",
      });
    }

    if (
      typeof shippingAddress.state !== "string" ||
      shippingAddress.state.trim().length < 2 ||
      shippingAddress.state.trim().length > 80
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid state name is required",
      });
    }

    if (
      typeof shippingAddress.postalCode !== "string" ||
      !PINCODE_REGEX.test(shippingAddress.postalCode.trim())
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid 6 digit postal code is required",
      });
    }

    const sanitizedPaymentMethod =
      typeof paymentMethod === "string" ? paymentMethod.trim() : "";

    if (!ALLOWED_PAYMENT_METHODS.includes(sanitizedPaymentMethod)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment method",
      });
    }

    const sanitizedAddress = {
      fullName: shippingAddress.fullName.trim(),
      phone: shippingAddress.phone.trim(),
      address: shippingAddress.address.trim(),
      city: shippingAddress.city.trim(),
      state: shippingAddress.state.trim(),
      postalCode: shippingAddress.postalCode.trim(),
      country:
        typeof shippingAddress.country === "string" &&
        shippingAddress.country.trim().length >= 2
          ? shippingAddress.country.trim().slice(0, 60)
          : "India",
    };

    const settings = await StoreSettings.findOne({ key: "default" }).lean();
    const freeShippingThreshold = settings?.freeShippingThreshold ?? 999;
    const defaultShippingFee = settings?.shippingFee ?? 49;

    const executeOrder = async (session = null) => {
      const sessionOpt = session ? { session } : {};
      const cartQuery = Cart.findOne({ user: req.user._id });
      const cart = session ? await cartQuery.session(session) : await cartQuery;

      if (!cart || cart.items.length === 0) {
        throw createHttpError(400, "Your cart is empty");
      }

      const orderItems = [];
      const itemScopes = [];
      let subtotal = 0;
      const dealDiscountMap = await getActiveDealDiscountMap(
        cart.items.map((item) => item.product),
        session
      );

      for (const cartItem of cart.items) {
        const productQuery = Product.findOne({
          _id: cartItem.product,
          isActive: true,
        });
        const product = session
          ? await productQuery.session(session)
          : await productQuery;

        if (!product) {
          throw createHttpError(400, "A product in your cart is unavailable");
        }

        if (cartItem.quantity > product.stock) {
          throw createHttpError(
            400,
            `Only ${product.stock} units of ${product.title} are available`
          );
        }

        const { unitPrice: price } = getEffectiveUnitPrice(
          product,
          dealDiscountMap
        );

        subtotal += price * cartItem.quantity;

        orderItems.push({
          product: product._id,
          title: product.title,
          image: product.image,
          price,
          quantity: cartItem.quantity,
        });

        itemScopes.push({
          product: product._id,
          category: product.category,
          price,
          quantity: cartItem.quantity,
        });
      }

      subtotal = Number(subtotal.toFixed(2));

      let discount = 0;
      let appliedCouponCode = "";
      let couponIncremented = false;
      const decrementedItems = [];

      try {
        if (typeof couponCode === "string" && couponCode.trim()) {
          const couponQuery = Coupon.findOne({
            code: couponCode.trim().toUpperCase(),
          });
          const coupon = session
            ? await couponQuery.session(session)
            : await couponQuery;

          const evaluation = evaluateCouponForOrder({
            coupon,
            userId: req.user._id,
            orderSubtotal: subtotal,
            orderItems: itemScopes,
          });

          if (!evaluation.valid) {
            throw createHttpError(400, evaluation.message);
          }

          // Atomically enforce usageLimit and record per-user usage
          const usageMatch = { _id: coupon._id };
          if (coupon.usageLimit !== null && coupon.usageLimit !== undefined) {
            usageMatch.usedCount = { $lt: coupon.usageLimit };
          }

          const existingUserEntry = coupon.usedBy.find(
            (u) => String(u.user) === String(req.user._id)
          );

          let usageUpdateResult;
          if (existingUserEntry) {
            usageMatch["usedBy"] = {
              $elemMatch: {
                user: req.user._id,
                count: { $lt: coupon.perUserLimit || 1 },
              },
            };
            usageUpdateResult = await Coupon.updateOne(
              usageMatch,
              {
                $inc: {
                  usedCount: 1,
                  "usedBy.$.count": 1,
                },
              },
              sessionOpt
            );
          } else {
            usageMatch["usedBy.user"] = { $ne: req.user._id };
            usageUpdateResult = await Coupon.updateOne(
              usageMatch,
              {
                $inc: { usedCount: 1 },
                $push: { usedBy: { user: req.user._id, count: 1 } },
              },
              sessionOpt
            );
          }

          if (usageUpdateResult.modifiedCount !== 1) {
            throw createHttpError(
              400,
              "Coupon usage limit reached. Please try another coupon."
            );
          }

          couponIncremented = true;
          discount = evaluation.discount;
          appliedCouponCode = coupon.code;
        }

        const shippingFee =
          subtotal >= freeShippingThreshold ? 0 : defaultShippingFee;
        const totalAmount = Number(
          (Math.max(0, subtotal - discount) + shippingFee).toFixed(2)
        );

        for (const item of orderItems) {
          const stockUpdate = await Product.updateOne(
            {
              _id: item.product,
              stock: { $gte: item.quantity },
            },
            {
              $inc: { stock: -item.quantity },
            },
            sessionOpt
          );

          if (stockUpdate.modifiedCount !== 1) {
            throw createHttpError(400, `Insufficient stock for ${item.title}`);
          }
          decrementedItems.push(item);
        }

        const order = new Order({
          user: req.user._id,
          items: orderItems,
          shippingAddress: sanitizedAddress,
          subtotal,
          discount,
          shippingFee,
          totalAmount,
          couponCode: appliedCouponCode,
          paymentMethod: sanitizedPaymentMethod,
          paymentStatus: "PENDING",
          orderStatus: "PLACED",
        });

        await order.save(sessionOpt);

        cart.items = [];
        await cart.save(sessionOpt);

        return order;
      } catch (err) {
        if (!session) {
          if (decrementedItems.length > 0) {
            await restoreOrderStock(decrementedItems);
          }
          if (couponIncremented && appliedCouponCode) {
            await restoreCouponUsage(appliedCouponCode, req.user._id);
          }
        }
        throw err;
      }
    };

    let createdOrder;
    const topologyType =
      mongoose.connection.client?.topology?.description?.type || "";
    const supportsTransactions =
      topologyType.startsWith("ReplicaSet") || topologyType === "Sharded";

    if (supportsTransactions) {
      const session = await mongoose.startSession();
      try {
        await session.withTransaction(async () => {
          createdOrder = await executeOrder(session);
        });
      } finally {
        await session.endSession();
      }
    } else {
      createdOrder = await executeOrder(null);
    }

    res.status(201).json({
      success: true,
      message: "Order placed successfully",
      order: createdOrder,
    });
  } catch (error) {
    return handleControllerError(res, error, "Failed to place order");
  }
};

// GET logged-in user's orders
export const getMyOrders = async (req, res) => {
  try {
    const orders = await Order.find({
      user: req.user._id,
    }).sort({ createdAt: -1 });

    const enrichedOrders = await attachUserReviewsToOrders(orders, req.user._id);

    res.status(200).json({
      success: true,
      orders: enrichedOrders,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// GET single order (owner only)
export const getOrderById = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID",
      });
    }

    const order = await Order.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    const [enrichedOrder] = await attachUserReviewsToOrders([order], req.user._id);

    res.status(200).json({
      success: true,
      order: enrichedOrder,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// USER: Cancel own order before it is shipped
export const cancelMyOrder = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID",
      });
    }

    const rawReason = req.body?.reason;
    if (rawReason !== undefined && rawReason !== null && typeof rawReason !== "string") {
      return res.status(400).json({
        success: false,
        message: "Cancellation reason must be a string",
      });
    }
    const cancelReason = typeof rawReason === "string" ? rawReason.trim() : "";
    if (cancelReason.length > 500) {
      return res.status(400).json({
        success: false,
        message: "Cancellation reason cannot exceed 500 characters",
      });
    }

    const existingOrder = await Order.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!existingOrder) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    if (existingOrder.orderStatus === "CANCELLED") {
      return res.status(400).json({
        success: false,
        message: "Order is already cancelled",
      });
    }

    if (!CANCELLABLE_ORDER_STATUSES.includes(existingOrder.orderStatus)) {
      return res.status(400).json({
        success: false,
        message: "Order cannot be cancelled after it has been shipped",
      });
    }

    const updatedOrder = await Order.findOneAndUpdate(
      {
        _id: req.params.id,
        user: req.user._id,
        orderStatus: { $in: CANCELLABLE_ORDER_STATUSES },
      },
      {
        $set: {
          orderStatus: "CANCELLED",
          cancelReason,
          cancelledAt: new Date(),
          cancelledBy: "USER",
        },
      },
      { returnDocument: "after" }
    );

    if (!updatedOrder) {
      return res.status(400).json({
        success: false,
        message: "Order cannot be cancelled because its status has changed",
      });
    }

    await restoreOrderStock(updatedOrder.items);
    await restoreCouponUsage(updatedOrder.couponCode, req.user._id);

    let finalOrder = updatedOrder;
    if (updatedOrder.paymentStatus === "PAID") {
      const refunded = await Order.findOneAndUpdate(
        { _id: updatedOrder._id, paymentStatus: "PAID" },
        { $set: { paymentStatus: "REFUNDED" } },
        { returnDocument: "after" }
      );
      if (refunded) {
        finalOrder = refunded;
      }
    }

    return res.status(200).json({
      success: true,
      message: "Order cancelled successfully",
      order: finalOrder,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// USER: Request return for a delivered order
export const requestOrderReturn = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID",
      });
    }

    const rawReason = req.body?.reason;
    if (typeof rawReason !== "string") {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid return reason (at least 3 characters)",
      });
    }
    const returnReason = rawReason.trim();

    if (returnReason.length < 3 || returnReason.length > 500) {
      return res.status(400).json({
        success: false,
        message: "Return reason must be between 3 and 500 characters",
      });
    }

    const existingOrder = await Order.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!existingOrder) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    if (existingOrder.orderStatus === "RETURN_REQUESTED") {
      return res.status(400).json({
        success: false,
        message: "Return has already been requested for this order",
      });
    }

    if (existingOrder.orderStatus === "RETURNED") {
      return res.status(400).json({
        success: false,
        message: "This order has already been returned",
      });
    }

    if (existingOrder.orderStatus !== "DELIVERED") {
      return res.status(400).json({
        success: false,
        message: "Only delivered orders can be returned",
      });
    }

    if (!isWithinReturnWindow(existingOrder)) {
      return res.status(400).json({
        success: false,
        message: `Return window has expired. Returns are only allowed within ${RETURN_WINDOW_DAYS} days of delivery.`,
      });
    }

    const updatedOrder = await Order.findOneAndUpdate(
      {
        _id: req.params.id,
        user: req.user._id,
        orderStatus: "DELIVERED",
      },
      {
        $set: {
          orderStatus: "RETURN_REQUESTED",
          returnReason,
          returnRequestedAt: new Date(),
        },
      },
      { returnDocument: "after" }
    );

    if (!updatedOrder) {
      return res.status(400).json({
        success: false,
        message: "Unable to submit return request because order status changed",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Return request submitted successfully",
      order: updatedOrder,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// USER: Rate a product from a completed (DELIVERED) order
export const rateOrderProduct = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID",
      });
    }

    const { productId, rating, comment = "" } = req.body || {};

    if (!productId || !mongoose.Types.ObjectId.isValid(String(productId))) {
      return res.status(400).json({
        success: false,
        message: "Valid productId is required",
      });
    }

    const numRating = parseStrictNumber(rating);
    if (
      numRating === null ||
      !Number.isInteger(numRating) ||
      numRating < 1 ||
      numRating > 5
    ) {
      return res.status(400).json({
        success: false,
        message: "Rating must be a whole number between 1 and 5 stars",
      });
    }

    if (comment !== undefined && comment !== null && typeof comment !== "string") {
      return res.status(400).json({
        success: false,
        message: "Review comment must be a string",
      });
    }

    const trimmedComment = typeof comment === "string" ? comment.trim() : "";
    if (trimmedComment.length > 500) {
      return res.status(400).json({
        success: false,
        message: "Review comment cannot exceed 500 characters",
      });
    }

    const order = await Order.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    if (order.orderStatus !== "DELIVERED") {
      return res.status(400).json({
        success: false,
        message: "You can rate products only after the order is delivered",
      });
    }

    const orderedItem = order.items.find(
      (item) => String(item.product) === String(productId)
    );
    if (!orderedItem) {
      return res.status(400).json({
        success: false,
        message: "This product is not part of the selected order",
      });
    }

    const productExists = await Product.exists({ _id: productId });
    if (!productExists) {
      return res.status(404).json({
        success: false,
        message: "Product no longer exists",
      });
    }

    const review = await Review.findOneAndUpdate(
      {
        order: order._id,
        product: productId,
        user: req.user._id,
      },
      {
        $set: {
          rating: numRating,
          comment: trimmedComment,
        },
      },
      {
        upsert: true,
        returnDocument: "after",
        runValidators: true,
        setDefaultsOnInsert: true,
      }
    );

    const stats = await Review.aggregate([
      { $match: { product: new mongoose.Types.ObjectId(String(productId)) } },
      {
        $group: {
          _id: "$product",
          avgRating: { $avg: "$rating" },
          numReviews: { $sum: 1 },
        },
      },
    ]);

    const avgRating = stats[0]
      ? Number(Number(stats[0].avgRating).toFixed(1))
      : numRating;
    const numReviews = stats[0] ? stats[0].numReviews : 1;

    await Product.findByIdAndUpdate(productId, {
      $set: {
        rating: avgRating,
        numReviews,
      },
    });

    return res.status(200).json({
      success: true,
      message: "Thank you for rating this product!",
      review,
      productRating: avgRating,
      numReviews,
    });
  } catch (error) {
    return handleControllerError(res, error, "Failed to submit rating");
  }
};

// ADMIN: GET all orders (supports search, orderStatus, paymentStatus, pagination)
export const getAllOrders = async (req, res) => {
  try {
    const {
      search = "",
      orderStatus = "ALL",
      paymentStatus = "ALL",
    } = req.query;

    const filter = {};
    if (orderStatus && orderStatus !== "ALL") {
      if (
        typeof orderStatus !== "string" ||
        !ALLOWED_ORDER_STATUSES.includes(orderStatus)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid orderStatus filter",
        });
      }
      filter.orderStatus = orderStatus;
    }
    if (paymentStatus && paymentStatus !== "ALL") {
      if (
        typeof paymentStatus !== "string" ||
        !ALLOWED_PAYMENT_STATUSES.includes(paymentStatus)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid paymentStatus filter",
        });
      }
      filter.paymentStatus = paymentStatus;
    }

    if (typeof search === "string" && search.trim()) {
      const safe = escapeRegex(search.slice(0, 100));
      const orConditions = [
        { "shippingAddress.fullName": { $regex: safe, $options: "i" } },
        { "shippingAddress.phone": { $regex: safe, $options: "i" } },
        { couponCode: { $regex: safe, $options: "i" } },
      ];
      if (mongoose.Types.ObjectId.isValid(search.trim())) {
        orConditions.push({ _id: search.trim() });
      }
      filter.$or = orConditions;
    }

    const { page: currentPage, limit: pageLimit } = parsePagination(req.query, {
      defaultLimit: 50,
      maxLimit: 200,
    });

    const [total, orders] = await Promise.all([
      Order.countDocuments(filter),
      Order.find(filter)
        .populate("user", "name email phone")
        .sort({ createdAt: -1 })
        .skip((currentPage - 1) * pageLimit)
        .limit(pageLimit)
        .lean(),
    ]);

    res.status(200).json({
      success: true,
      total,
      page: currentPage,
      totalPages: Math.ceil(total / pageLimit),
      orders,
    });
  } catch (error) {
    return handleControllerError(res, error, "Failed to load orders");
  }
};

// ADMIN: GET single order by ID
export const getAdminOrderById = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID",
      });
    }

    const order = await Order.findById(req.params.id)
      .populate("user", "name email phone address city state pincode")
      .lean();

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    res.status(200).json({
      success: true,
      order,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ADMIN: UPDATE order status & payment/refund status
export const updateOrderStatus = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID",
      });
    }

    const { orderStatus, paymentStatus } = req.body || {};

    const allowedOrderStatuses = [
      "PLACED",
      "CONFIRMED",
      "SHIPPED",
      "DELIVERED",
      "CANCELLED",
      "RETURN_REQUESTED",
      "RETURNED",
    ];
    const allowedPaymentStatuses = ["PENDING", "PAID", "FAILED", "REFUNDED"];

    if (!orderStatus && !paymentStatus) {
      return res.status(400).json({
        success: false,
        message: "Provide orderStatus or paymentStatus to update",
      });
    }

    if (orderStatus && !allowedOrderStatuses.includes(orderStatus)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order status",
      });
    }

    if (paymentStatus && !allowedPaymentStatuses.includes(paymentStatus)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment status",
      });
    }

    const order = await Order.findById(req.params.id).populate(
      "user",
      "name email phone"
    );

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    const previousOrderStatus = order.orderStatus;
    let shouldRestoreStock = false;

    if (orderStatus && orderStatus !== previousOrderStatus) {
      const allowedNext = ADMIN_ORDER_TRANSITIONS[previousOrderStatus] || [];

      if (allowedNext.length === 0) {
        return res.status(400).json({
          success: false,
          message:
            previousOrderStatus === "DELIVERED"
              ? "Delivered orders can only be returned after a customer submits a return request"
              : "Cancelled or returned orders cannot change order status",
        });
      }

      if (!allowedNext.includes(orderStatus)) {
        return res.status(400).json({
          success: false,
          message: `Cannot change order status from ${previousOrderStatus} to ${orderStatus}`,
        });
      }

      order.orderStatus = orderStatus;

      if (orderStatus === "CANCELLED") {
        order.cancelledAt = new Date();
        order.cancelledBy = "ADMIN";
        shouldRestoreStock = true;
        if (order.paymentStatus === "PAID" && !paymentStatus) {
          order.paymentStatus = "REFUNDED";
        }
      } else if (orderStatus === "RETURNED") {
        order.returnedAt = new Date();
        shouldRestoreStock = true;
        if (order.paymentStatus === "PAID" && !paymentStatus) {
          order.paymentStatus = "REFUNDED";
        }
      } else if (orderStatus === "DELIVERED") {
        if (previousOrderStatus !== "RETURN_REQUESTED") {
          order.deliveredAt = order.deliveredAt || new Date();
          if (!paymentStatus && order.paymentMethod === "COD") {
            order.paymentStatus = "PAID";
          }
        }
      }
    }

    if (paymentStatus) {
      order.paymentStatus = paymentStatus;
    }

    const atomicFields = {
      orderStatus: order.orderStatus,
      paymentStatus: order.paymentStatus,
    };
    if (order.orderStatus === "DELIVERED" && order.deliveredAt) {
      atomicFields.deliveredAt = order.deliveredAt;
    }
    if (order.orderStatus === "CANCELLED") {
      atomicFields.cancelledAt = order.cancelledAt;
      atomicFields.cancelledBy = order.cancelledBy;
    }
    if (order.orderStatus === "RETURNED") {
      atomicFields.returnedAt = order.returnedAt;
    }

    const lockedOrder = await Order.findOneAndUpdate(
      { _id: order._id, orderStatus: previousOrderStatus },
      { $set: atomicFields },
      { returnDocument: "after" }
    ).populate("user", "name email phone");

    if (!lockedOrder) {
      return res.status(409).json({
        success: false,
        message: "Order status was modified concurrently. Please refresh and try again.",
      });
    }

    if (shouldRestoreStock) {
      await restoreOrderStock(lockedOrder.items);
      await restoreCouponUsage(
        lockedOrder.couponCode,
        lockedOrder.user?._id || lockedOrder.user
      );
    }

    const responseOrder = lockedOrder;

    await logAdminActivity(req, {
      action: "UPDATE_ORDER",
      module: "order",
      targetId: responseOrder._id,
      details: `Updated order ${responseOrder._id} (status: ${responseOrder.orderStatus}, payment: ${responseOrder.paymentStatus})`,
    });

    res.status(200).json({
      success: true,
      message: "Order updated successfully",
      order: responseOrder,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
