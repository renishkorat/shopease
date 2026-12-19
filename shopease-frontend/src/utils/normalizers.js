// Normalizes MongoDB documents into the field shapes expected across the frontend.
import { resolveMediaUrl } from "../services/api";

export const normalizeId = (value) => {
  if (!value) return "";
  if (typeof value === "object") {
    return String(value._id || value.id || "");
  }
  return String(value);
};

export const normalizeProduct = (product) => {
  if (!product) return null;
  const id = normalizeId(product);
  return {
    ...product,
    id,
    rating: Number(product.rating) || 0,
    numReviews: Number(product.numReviews) || 0,
    image: resolveMediaUrl(product.image || ""),
    images: Array.isArray(product.images)
      ? product.images.map((img) => resolveMediaUrl(img))
      : product.images,
  };
};

export const normalizeCategory = (category) => {
  if (!category) return null;
  return {
    ...category,
    id: normalizeId(category),
    image: resolveMediaUrl(category.image || ""),
  };
};

export const normalizeDeal = (deal) => {
  if (!deal) return null;
  const productObj =
    deal.product && typeof deal.product === "object" ? deal.product : null;

  return {
    ...deal,
    id: normalizeId(deal),
    image: resolveMediaUrl(deal.image || ""),
    productId: normalizeId(deal.product || deal.productId),
    productData: productObj ? normalizeProduct(productObj) : null,
    active: deal.isActive ?? deal.active ?? true,
    startDate: deal.startDate ? String(deal.startDate).slice(0, 10) : "",
    endDate: deal.endDate ? String(deal.endDate).slice(0, 10) : "",
  };
};

export const normalizeOrder = (order) => {
  if (!order) return null;
  const shippingAddr = order.shippingAddress || {};
  const userObj = order.user && typeof order.user === "object" ? order.user : null;

  return {
    ...order,
    id: normalizeId(order),
    userId: normalizeId(order.user || order.userId),
    customerName:
      shippingAddr.fullName ||
      userObj?.name ||
      order.customerName ||
      "Customer",
    phone: shippingAddr.phone || order.phone || "",
    address: shippingAddr.address || order.address || "",
    city: shippingAddr.city || order.city || "",
    state: shippingAddr.state || order.state || "",
    pincode: shippingAddr.postalCode || order.pincode || "",
    payment: order.paymentMethod || order.payment || "COD",
    status: order.orderStatus || order.status || "PLACED",
    deliveredAt: order.deliveredAt || null,
    subtotal: Number(order.subtotal ?? 0),
    couponDiscount: Number(order.discount ?? order.couponDiscount ?? 0),
    shipping: Number(order.shippingFee ?? order.shipping ?? 0),
    total: Number(order.totalAmount ?? order.total ?? 0),
    items: Array.isArray(order.items)
      ? order.items.map((item) => ({
          ...item,
          image: resolveMediaUrl(item.image || ""),
          productId: normalizeId(item.product || item.productId),
          discount: Number(item.discount || 0),
          userRating:
            item.userRating !== undefined && item.userRating !== null
              ? Number(item.userRating)
              : null,
          userComment: item.userComment || "",
          ratedAt: item.ratedAt || null,
        }))
      : [],
  };
};
