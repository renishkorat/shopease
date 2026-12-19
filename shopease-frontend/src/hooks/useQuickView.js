import { useContext } from "react";
import { QuickViewContext } from "../context/contexts";

export const useQuickView = () => useContext(QuickViewContext);
