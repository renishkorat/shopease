import { useCallback, useRef, useState } from "react";
import {
  FiAlertCircle,
  FiCheckCircle,
  FiInfo,
  FiX,
} from "react-icons/fi";
import { ToastContext } from "./contexts";

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);
  const idRef = useRef(0);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (message, type = "success", duration = 3500) => {
      if (!message) return;
      const id = ++idRef.current;

      setToasts((prev) => [...prev.slice(-3), { id, message, type }]);

      if (duration > 0) {
        setTimeout(() => {
          dismissToast(id);
        }, duration);
      }
    },
    [dismissToast]
  );

  return (
    <ToastContext.Provider value={{ showToast, dismissToast }}>
      {children}

      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="pointer-events-none fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] left-1/2 z-[1200] flex w-[calc(100%-1.5rem)] max-w-sm -translate-x-1/2 flex-col gap-2.5 sm:bottom-6 sm:left-auto sm:right-6 sm:w-[calc(100%-2rem)] sm:translate-x-0 print:hidden"
        >
          {toasts.map((toast) => {
            const isError = toast.type === "error";
            const isInfo = toast.type === "info";

            return (
              <div
                key={toast.id}
                role="status"
                className="animate-fade-up pointer-events-auto flex items-start gap-3 rounded-2xl border border-slate-200/90 bg-white/95 p-3.5 shadow-xl shadow-slate-900/10 backdrop-blur-md"
              >
                <div
                  className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                    isError
                      ? "bg-rose-50 text-rose-600"
                      : isInfo
                        ? "bg-indigo-50 text-indigo-600"
                        : "bg-emerald-50 text-emerald-600"
                  }`}
                >
                  {isError ? (
                    <FiAlertCircle size={17} />
                  ) : isInfo ? (
                    <FiInfo size={17} />
                  ) : (
                    <FiCheckCircle size={17} />
                  )}
                </div>

                <div className="min-w-0 flex-1 pt-0.5">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    {isError ? "Notice" : isInfo ? "Update" : "Success"}
                  </p>
                  <p className="mt-0.5 break-words text-sm font-medium leading-snug text-slate-800">
                    {toast.message}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  aria-label="Dismiss notification"
                  className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                >
                  <FiX size={16} />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </ToastContext.Provider>
  );
};
