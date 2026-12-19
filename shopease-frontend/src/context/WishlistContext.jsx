


import { useCallback, useEffect, useState } from "react";
import api, { resolveMediaUrl } from "../services/api";
import { useAuth } from "../hooks/useAuth";
import { WishlistContext } from "./contexts";

const normalizeProduct = (product) => {
  const normalizedId = String(product._id || product.id || "");
  return {
    ...product,
    id: normalizedId,
    productId: normalizedId,
    image: resolveMediaUrl(product.image || ""),
    images: Array.isArray(product.images)
      ? product.images.map((img) => resolveMediaUrl(img))
      : product.images,
  };
};

export const WishlistProvider = ({ children }) => {
  const { user } = useAuth();

  const [wishlist, setWishlist] = useState([]);

  const activeUserId = user?.id || user?._id || null;

  const [prevUserId, setPrevUserId] = useState(activeUserId);
  if (prevUserId !== activeUserId) {
    setPrevUserId(activeUserId);
    setWishlist([]);
  }

  const fetchWishlist = useCallback(async () => {
    if (!activeUserId) {
      setWishlist([]);
      return;
    }

    try {
      const { data } = await api.get("/wishlist");

      const products =
        data?.wishlist?.products ||
        data?.wishlist ||
        data?.products ||
        [];

      setWishlist(
        Array.isArray(products)
          ? products.map((item) =>
              normalizeProduct(item.product || item)
            )
          : []
      );
    } catch (error) {
      console.error("Wishlist loading failed:", error);
    }
  }, [activeUserId]);

  useEffect(() => {
    if (!activeUserId) return;

    let cancelled = false;

    const loadWishlist = async () => {
      try {
        const { data } = await api.get("/wishlist");

        const products =
          data?.wishlist?.products ||
          data?.wishlist ||
          data?.products ||
          [];

        if (!cancelled) {
          setWishlist(
            Array.isArray(products)
              ? products.map((item) =>
                  normalizeProduct(item.product || item)
                )
              : []
          );
        }
      } catch (error) {
        console.error("Wishlist loading failed:", error);
      }
    };

    loadWishlist();

    return () => {
      cancelled = true;
    };
  }, [activeUserId]);

  const addToWishlist = async (product) => {
    if (!user) {
      throw new Error("Please login first");
    }

    const productId = product._id || product.id;

    if (!productId) {
      throw new Error("Invalid product");
    }

    const exists = wishlist.some(
      (item) => String(item.id) === String(productId)
    );

    if (exists) return;

    await api.post("/wishlist", {
      productId,
    });

    await fetchWishlist();
  };

  const removeFromWishlist = async (id) => {
    await api.delete(`/wishlist/${id}`);

    setWishlist((prev) =>
      prev.filter((item) => String(item.id) !== String(id))
    );
  };

  const isWishlisted = (productId) =>
    wishlist.some(
      (item) => String(item.id) === String(productId)
    );

  return (
    <WishlistContext.Provider
      value={{
        wishlist: activeUserId ? wishlist : [],
        addToWishlist,
        removeFromWishlist,
        isWishlisted,
        fetchWishlist,
      }}
    >
      {children}
    </WishlistContext.Provider>
  );
};
