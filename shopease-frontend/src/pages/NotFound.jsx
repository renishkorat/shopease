import { Link } from "react-router-dom";
import { FiArrowLeft, FiShoppingBag } from "react-icons/fi";

export default function NotFound() {
  return (
    <main className="flex min-h-[72vh] items-center justify-center bg-[#F8F9FC] px-4 py-16">
      <div className="w-full max-w-md rounded-3xl border border-slate-200/80 bg-white p-8 text-center shadow-xs sm:p-10">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-indigo-600">
          Error 404
        </p>
        <h1 className="mt-2 text-4xl font-extrabold tracking-tight text-slate-950 sm:text-5xl">
          Page Not Found
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-500">
          The page you are looking for might have been moved or does not exist.
        </p>

        <div className="mt-7 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
          <Link
            to="/"
            className="inline-flex items-center justify-center gap-2 rounded-full bg-slate-900 px-6 py-3 text-sm font-semibold text-white transition hover:bg-slate-800"
          >
            <FiArrowLeft size={15} /> Back to Home
          </Link>
          <Link
            to="/products"
            className="inline-flex items-center justify-center gap-2 rounded-full border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <FiShoppingBag size={15} /> Browse Catalog
          </Link>
        </div>
      </div>
    </main>
  );
}
