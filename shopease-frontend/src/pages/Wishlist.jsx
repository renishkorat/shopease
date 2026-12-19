import { useState } from "react";
import { Link } from "react-router-dom";
import {
  FiArrowRight,
  FiHeart,
  FiPackage,
  FiShoppingCart,
  FiTrash2,
} from "react-icons/fi";

import { useWishlist } from "../hooks/useWishlist";
import { useCart } from "../hooks/useCart";
import { useToast } from "../hooks/useToast";
import api from "../services/api";

export default function Wishlist() {
  const { wishlist, removeFromWishlist } = useWishlist();
  const { addToCart } = useCart();
  const { showToast } = useToast();

  const [addingItem, setAddingItem] = useState(null);
  const [removingItem, setRemovingItem] = useState(null);
  const [imageErrors, setImageErrors] = useState({});

  const handleRemoveWishlist = async (id) => {
    if (removingItem) return;
    try {
      setRemovingItem(id);
      await removeFromWishlist(id);
      showToast("Removed from wishlist", "info");
    } catch (error) {
      showToast(error.message || "Unable to remove item.", "error");
    } finally {
      setRemovingItem(null);
    }
  };

  const handleAddToCart = async (item) => {
    const productId = item.productId || item.id;
    try {
      setAddingItem(item.id);
      const { data } = await api.get(`/products/${productId}`);
      const product = data?.product || data;
      await addToCart(product);
      showToast(`${product.title || item.title} added to bag`);
    } catch (error) {
      showToast(error.message || "Unable to add product to bag.", "error");
    } finally {
      setAddingItem(null);
    }
  };

  if (!wishlist.length) {
    return (
      <main className="flex min-h-[70vh] items-center justify-center bg-[#F8F9FC] px-4 py-14">
        <div className="w-full max-w-md rounded-3xl border border-slate-200/80 bg-white p-8 text-center shadow-xs sm:p-10">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-rose-50 text-rose-500">
            <FiHeart size={34} />
          </div>

          <h1 className="mt-6 text-2xl font-extrabold text-slate-900">
            Your Wishlist is Empty
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-500">
            Save products you love to keep track of price drops and quickly move
            them to your bag later.
          </p>

          <Link
            to="/products"
            className="mt-7 inline-flex items-center justify-center gap-2 rounded-full bg-slate-900 px-7 py-3.5 text-sm font-semibold text-white transition hover:bg-slate-800"
          >
            Explore Catalog <FiArrowRight size={15} />
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#F8F9FC] py-8 sm:py-10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-rose-600">
              Saved Favorites
            </p>
            <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              My Wishlist
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {wishlist.length} {wishlist.length === 1 ? "item" : "items"} saved
            </p>
          </div>

          <Link
            to="/products"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
          >
            Browse More <FiArrowRight size={15} />
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
          {wishlist.map((item) => {
            const price = Number(item.price) || 0;
            const discount = Math.min(
              Math.max(Number(item.discount) || 0, 0),
              100
            );
            const discountedPrice = Math.round(price * (1 - discount / 100));
            const isAdding = addingItem === item.id;

            return (
              <article
                key={item.id}
                className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white transition-all duration-300 hover:-translate-y-1 hover:border-indigo-200 hover:shadow-lg"
              >
                <div className="relative flex aspect-square items-center justify-center overflow-hidden bg-[#F6F7FA] p-2.5 sm:p-4">
                  <Link
                    to={`/product/${item.productId || item.id}`}
                    className="flex h-full w-full items-center justify-center"
                  >
                    {item.image && !imageErrors[item.id] ? (
                      <img
                        src={item.image}
                        alt={item.title || "Wishlist product"}
                        onError={() =>
                          setImageErrors((prev) => ({
                            ...prev,
                            [item.id]: true,
                          }))
                        }
                        loading="lazy"
                        className="h-full w-full object-contain transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <FiPackage className="h-10 w-10 text-slate-300" />
                    )}
                  </Link>

                  {discount > 0 && (
                    <span className="absolute left-2 top-2 rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white sm:left-3 sm:top-3 sm:px-2.5 sm:py-1 sm:text-[11px]">
                      -{Math.round(discount)}%
                    </span>
                  )}

                  <button
                    type="button"
                    disabled={removingItem === item.id}
                    onClick={() => handleRemoveWishlist(item.id)}
                    aria-label={`Remove ${item.title} from wishlist`}
                    className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full border border-slate-200/80 bg-white text-rose-500 shadow-xs transition hover:bg-rose-500 hover:text-white disabled:opacity-40 sm:right-3 sm:top-3 sm:h-9 sm:w-9"
                  >
                    <FiTrash2 size={14} />
                  </button>
                </div>

                <div className="flex flex-1 flex-col p-3 sm:p-5">
                  <Link
                    to={`/product/${item.productId || item.id}`}
                    className="line-clamp-2 min-h-[2.2rem] text-xs font-bold leading-snug text-slate-900 hover:text-indigo-700 sm:min-h-[2.75rem] sm:text-[15px]"
                  >
                    {item.title || "Untitled Product"}
                  </Link>

                  <div className="mt-2 flex flex-wrap items-baseline gap-1.5 sm:mt-3 sm:gap-2">
                    <span className="tabular-nums text-base font-extrabold text-slate-900 sm:text-lg">
                      ₹{discountedPrice.toLocaleString("en-IN")}
                    </span>
                    {discount > 0 && (
                      <span className="tabular-nums text-[11px] text-slate-400 line-through sm:text-xs">
                        ₹{Math.round(price).toLocaleString("en-IN")}
                      </span>
                    )}
                  </div>

                  <div className="mt-auto space-y-2 pt-3 sm:pt-4">
                    <button
                      type="button"
                      onClick={() => handleAddToCart(item)}
                      disabled={isAdding}
                      className="flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-slate-900 px-2.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60 sm:gap-2 sm:px-4 sm:py-2.5 sm:text-sm"
                    >
                      <FiShoppingCart size={14} />
                      {isAdding ? "Adding..." : "Move to Bag"}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </main>
  );
}
