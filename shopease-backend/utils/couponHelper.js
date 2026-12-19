/**
 * Shared server-side coupon validation and discount calculation.
 * Never trusts discount amounts sent by any frontend.
 */
export const evaluateCouponForOrder = ({
  coupon,
  userId,
  orderSubtotal,
  orderItems = null,
  now = new Date(),
}) => {
  if (!coupon || !coupon.isActive) {
    return { valid: false, message: "Invalid or inactive coupon" };
  }

  const start = coupon.startDate ? new Date(coupon.startDate) : null;
  const expiry = new Date(coupon.expiryDate);

  if (start && start > now) {
    return { valid: false, message: "This coupon is not active yet" };
  }

  if (Number.isNaN(expiry.getTime()) || expiry <= now) {
    return { valid: false, message: "This coupon has expired" };
  }

  if (
    coupon.usageLimit !== null &&
    coupon.usageLimit !== undefined &&
    Number(coupon.usedCount || 0) >= Number(coupon.usageLimit)
  ) {
    return { valid: false, message: "Coupon usage limit has been reached" };
  }

  if (userId && coupon.perUserLimit) {
    const userEntry = Array.isArray(coupon.usedBy)
      ? coupon.usedBy.find((u) => String(u.user) === String(userId))
      : null;
    if (userEntry && Number(userEntry.count || 0) >= Number(coupon.perUserLimit)) {
      return {
        valid: false,
        message: "You have already reached the usage limit for this coupon",
      };
    }
  }

  if (orderSubtotal < Number(coupon.minOrderAmount || 0)) {
    return {
      valid: false,
      message: `Minimum order amount is ₹${coupon.minOrderAmount}`,
    };
  }

  const allowedCategories = Array.isArray(coupon.applicableCategories)
    ? coupon.applicableCategories.map((c) => String(c).trim().toLowerCase()).filter(Boolean)
    : [];
  const allowedProducts = Array.isArray(coupon.applicableProducts)
    ? coupon.applicableProducts.map((p) => String(p._id || p))
    : [];

  const hasScopeRestriction =
    allowedCategories.length > 0 || allowedProducts.length > 0;

  let discountableAmount = orderSubtotal;

  if (hasScopeRestriction) {
    if (!Array.isArray(orderItems) || orderItems.length === 0) {
      return {
        valid: false,
        message: "This coupon applies only to specific categories or products",
      };
    }

    const matchingSubtotal = orderItems.reduce((sum, item) => {
      const itemCat = String(item.category || "").trim().toLowerCase();
      const itemProd = String(item.product || item.productId || "");
      const matchesCategory =
        allowedCategories.length > 0 && allowedCategories.includes(itemCat);
      const matchesProduct =
        allowedProducts.length > 0 && allowedProducts.includes(itemProd);

      if (matchesCategory || matchesProduct) {
        return sum + Number(item.price || 0) * Number(item.quantity || 1);
      }
      return sum;
    }, 0);

    if (matchingSubtotal <= 0) {
      return {
        valid: false,
        message: "Coupon is not applicable to the items in your cart",
      };
    }

    discountableAmount = Number(matchingSubtotal.toFixed(2));
  }

  let discount =
    coupon.discountType === "percentage"
      ? (discountableAmount * Number(coupon.discountValue)) / 100
      : Number(coupon.discountValue);

  if (coupon.maxDiscount !== null && coupon.maxDiscount !== undefined) {
    discount = Math.min(discount, Number(coupon.maxDiscount));
  }

  discount = Number(Math.min(discount, discountableAmount).toFixed(2));

  return {
    valid: true,
    discount,
    finalAmount: Number(Math.max(0, orderSubtotal - discount).toFixed(2)),
  };
};
