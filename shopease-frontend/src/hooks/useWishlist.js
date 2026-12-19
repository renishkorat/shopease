import { useContext } from "react";
import { WishlistContext } from "../context/contexts";

export function useWishlist() {
  return useContext(WishlistContext);
}
