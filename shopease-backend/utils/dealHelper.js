import Deal from "../models/Deal.js";

/**
 * Fetch active deals for a set of product IDs and return a Map<productIdString, discountPercent>.
 */
export const getActiveDealDiscountMap = async (productIds = [], session = null) => {
  const validIds = (Array.isArray(productIds) ? productIds : []).filter(Boolean);
  const discountMap = new Map();
  if (validIds.length === 0) return discountMap;

  const now = new Date();
  const query = Deal.find({
    product: { $in: validIds },
    isActive: true,
    startDate: { $lte: now },
    endDate: { $gt: now },
  })
    .select("product discount createdAt")
    .sort({ createdAt: -1 })
    .lean();

  const deals = session ? await query.session(session) : await query;

  for (const deal of deals) {
    const pid = String(deal.product || "");
    if (!pid || discountMap.has(pid)) continue;
    const disc = Number(deal.discount) || 0;
    if (disc > 0) {
      discountMap.set(pid, Math.min(100, disc));
    }
  }

  return discountMap;
};

export const getEffectiveDiscount = (product, activeDealDiscountMap) => {
  if (!product) return 0;
  const dealDiscount = activeDealDiscountMap?.get(String(product._id));
  if (dealDiscount && dealDiscount > 0) {
    return dealDiscount;
  }
  return Number(product.discount) || 0;
};

export const getEffectiveUnitPrice = (product, activeDealDiscountMap) => {
  const effectiveDiscount = getEffectiveDiscount(product, activeDealDiscountMap);
  return {
    effectiveDiscount,
    unitPrice: Number(
      ((Number(product?.price) || 0) * (1 - effectiveDiscount / 100)).toFixed(2)
    ),
  };
};
