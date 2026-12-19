
import { useCallback, useEffect, useMemo, useState } from "react";
import api, { resolveMediaUrl } from "../services/api";
import { useAuth } from "../hooks/useAuth";
import { CartContext } from "./contexts";

const normalizeCartItem = (item) => {
  const product = item.product || {};

  const productId =
    product._id ||
    product.id ||
    item.productId ||
    item.product;

  return {
    ...item,
    id: String(productId || item._id || item.id),
    productId: String(productId || ""),
    title: item.title || product.title || "",
    category: item.category || product.category || "",
    image: resolveMediaUrl(item.image || product.image || ""),
    price: Number(item.price ?? product.price ?? 0),
    discount: Number(item.discount ?? product.discount ?? 0),
    stock: Number(item.stock ?? product.stock ?? 0),
    quantity: Number(item.quantity || 1),
  };
};

export const CartProvider = ({ children }) => {
  const { user } = useAuth();

  const [cart, setCart] = useState([]);
  const [appliedCoupon, setAppliedCoupon] = useState(null);

  const activeUserId = user?.id || user?._id || null;

  const [prevUserId, setPrevUserId] = useState(activeUserId);
  if (prevUserId !== activeUserId) {
    setPrevUserId(activeUserId);
    setCart([]);
    setAppliedCoupon(null);
  }

  const fetchCart = useCallback(async () => {
    if (!activeUserId) {
      setCart([]);
      return;
    }

    try {
      const { data } = await api.get("/cart");

      const items =
        data?.cart?.items ||
        data?.cart?.products ||
        data?.items ||
        [];

      setCart(
        Array.isArray(items) ? items.map(normalizeCartItem) : []
      );
    } catch (error) {
      console.error("Cart loading failed:", error);
    }
  }, [activeUserId]);

  useEffect(() => {
    if (!activeUserId) return;

    let cancelled = false;

    const loadCart = async () => {
      try {
        const { data } = await api.get("/cart");

        const items =
          data?.cart?.items ||
          data?.cart?.products ||
          data?.items ||
          [];

        if (!cancelled) {
          setCart(
            Array.isArray(items) ? items.map(normalizeCartItem) : []
          );
        }
      } catch (error) {
        console.error("Cart loading failed:", error);
      }
    };

    loadCart();

    return () => {
      cancelled = true;
    };
  }, [activeUserId]);

  const addToCart = async (product, qty = 1) => {
    if (!user) {
      throw new Error("Please login first");
    }

    const productId = product._id || product.id;
    const stock = Number(product.stock) || 0;
    const addQty = Math.max(1, Math.floor(Number(qty) || 1));

    if (!productId) {
      throw new Error("Invalid product");
    }

    if (stock < 1) {
      throw new Error("Product is out of stock");
    }

    const existing = cart.find(
      (item) => String(item.productId) === String(productId)
    );

    const newQuantity = existing
      ? existing.quantity + addQty
      : addQty;

    if (newQuantity > stock) {
      throw new Error("Maximum available stock reached");
    }

    if (existing) {
      await api.put(`/cart/${productId}`, {
        quantity: newQuantity,
      });
    } else {
      await api.post("/cart", {
        productId,
        quantity: addQty,
      });
    }

    await fetchCart();
  };

  const updateQuantity = async (id, quantity) => {
    const item = cart.find(
      (product) => String(product.id) === String(id)
    );
    const nextQty = Number(quantity);
    const stock = Number(item?.stock);

    if (
      !item ||
      !Number.isInteger(nextQty) ||
      nextQty < 1 ||
      !Number.isFinite(stock) ||
      nextQty > stock
    ) {
      return;
    }

    const previousCart = [...cart];

    setCart((prev) =>
      prev.map((product) =>
        String(product.id) === String(id)
          ? { ...product, quantity: nextQty }
          : product
      )
    );

    try {
      await api.put(`/cart/${item.productId}`, {
        quantity: nextQty,
      });

      await fetchCart();
    } catch (error) {
      setCart(previousCart);
      console.error("Quantity update failed:", error);
      throw error;
    }
  };

  const removeFromCart = async (id) => {
    const item = cart.find(
      (product) => String(product.id) === String(id)
    );

    if (!item) return;

    await api.delete(`/cart/${item.productId}`);

    setCart((prev) =>
      prev.filter(
        (product) => String(product.id) !== String(id)
      )
    );
  };

  const clearCart = async () => {
    await api.delete("/cart/clear");

    setCart([]);
    setAppliedCoupon(null);
  };

  const activeCart = useMemo(
    () => (activeUserId ? cart : []),
    [activeUserId, cart]
  );

  const getPrice = (item) =>
    Number(
      (
        (Number(item.price) || 0) *
        (1 - (Number(item.discount) || 0) / 100)
      ).toFixed(2)
    );

  const cartCount = activeCart.reduce(
    (total, item) => total + item.quantity,
    0
  );

  const totalPrice = Number(
    activeCart
      .reduce((total, item) => total + getPrice(item) * item.quantity, 0)
      .toFixed(2)
  );

  const eligibleCouponSubtotal = useMemo(() => {
    if (!activeUserId || !appliedCoupon || totalPrice <= 0) {
      return 0;
    }

    const allowedCategories = Array.isArray(appliedCoupon.applicableCategories)
      ? appliedCoupon.applicableCategories
          .map((c) => String(c).trim().toLowerCase())
          .filter(Boolean)
      : [];
    const allowedProducts = Array.isArray(appliedCoupon.applicableProducts)
      ? appliedCoupon.applicableProducts.map((p) => String(p?._id || p))
      : [];

    const hasScopedEligibility =
      allowedCategories.length > 0 || allowedProducts.length > 0;

    if (!hasScopedEligibility) {
      return totalPrice;
    }

    const matchingSubtotal = activeCart.reduce((sum, item) => {
      const itemCat = String(item.category || "").trim().toLowerCase();
      const itemProd = String(item.productId || item.id || "");
      const matchesCategory =
        allowedCategories.length > 0 && allowedCategories.includes(itemCat);
      const matchesProduct =
        allowedProducts.length > 0 && allowedProducts.includes(itemProd);

      if (matchesCategory || matchesProduct) {
        return sum + getPrice(item) * item.quantity;
      }
      return sum;
    }, 0);

    return Number(matchingSubtotal.toFixed(2));
  }, [activeUserId, appliedCoupon, activeCart, totalPrice]);

  const effectiveCoupon = useMemo(() => {
    if (!activeUserId || !appliedCoupon || totalPrice <= 0) {
      return null;
    }

    if (totalPrice < Number(appliedCoupon.minOrder || 0)) {
      return null;
    }

    if (eligibleCouponSubtotal <= 0) {
      return null;
    }

    return appliedCoupon;
  }, [activeUserId, appliedCoupon, totalPrice, eligibleCouponSubtotal]);

  const couponDiscount = useMemo(() => {
    if (!effectiveCoupon) return 0;

    let discount = 0;

    if (effectiveCoupon.type === "percentage") {
      discount =
        (eligibleCouponSubtotal * Number(effectiveCoupon.value || 0)) / 100;

      if (effectiveCoupon.maxDiscount != null) {
        discount = Math.min(
          discount,
          Number(effectiveCoupon.maxDiscount)
        );
      }
    } else if (effectiveCoupon.type === "fixed") {
      discount = Number(effectiveCoupon.value || 0);
      if (effectiveCoupon.maxDiscount != null) {
        discount = Math.min(discount, Number(effectiveCoupon.maxDiscount));
      }
    }

    return Number(
      Math.min(Math.max(0, discount), eligibleCouponSubtotal).toFixed(2)
    );
  }, [effectiveCoupon, eligibleCouponSubtotal]);

  return (
    <CartContext.Provider
      value={{
        cart: activeUserId ? cart : [],
        cartCount,
        totalPrice,
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
        fetchCart,
        getPrice,
        appliedCoupon: effectiveCoupon,
        setAppliedCoupon,
        couponDiscount,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};
