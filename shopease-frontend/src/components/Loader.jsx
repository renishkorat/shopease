import { FiLoader } from "react-icons/fi";

export default function Loader({ label = "Loading ShopEase..." }) {
  return (
    <div className="flex min-h-[340px] flex-col items-center justify-center gap-4 px-4 py-12">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <FiLoader className="animate-spin text-slate-900" size={26} />
      </div>
      <div className="text-center">
        <p className="text-sm font-semibold text-slate-900">{label}</p>
        <p className="mt-0.5 text-xs text-slate-500">
          Fetching the latest catalog &amp; details
        </p>
      </div>
    </div>
  );
}
