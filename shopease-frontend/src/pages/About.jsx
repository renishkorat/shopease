import { Link } from "react-router-dom";
import {
  FiArrowRight,
  FiAward,
  FiCheckCircle,
  FiHeart,
  FiShield,
  FiTruck,
} from "react-icons/fi";

export default function About() {
  return (
    <main className="min-h-screen bg-[#F8F9FC]">
      {/* Hero */}
      <section className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-20 lg:px-8">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-indigo-700">
              About ShopEase
            </span>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-5xl">
              Built to make everyday online shopping calm, clear, and reliable.
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-slate-600 sm:mt-5 sm:text-lg">
              ShopEase started with a simple idea: eliminate the clutter, hidden
              fees, and guesswork from online retail. We curate high-utility
              electronics, apparel, and lifestyle essentials with transparent
              pricing and OTP-secured account protection.
            </p>
          </div>
        </div>
      </section>

      {/* Metrics */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {[
            { value: "100%", label: "OTP-Verified Security" },
            { value: "₹999+", label: "Free Express Shipping" },
            { value: "24/7", label: "Order Tracking & Receipts" },
            { value: "4.9★", label: "Customer Satisfaction" },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-slate-200/80 bg-white p-4 text-center sm:p-6"
            >
              <p className="text-2xl font-extrabold text-indigo-700 sm:text-4xl">
                {stat.value}
              </p>
              <p className="mt-1.5 text-xs font-semibold text-slate-500 sm:text-sm">
                {stat.label}
              </p>
            </div>
          ))}
        </div>

        {/* Pillars */}
        <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
          {[
            {
              icon: FiAward,
              title: "Curated Quality",
              desc: "Every item listed on ShopEase goes through strict quality and pricing checks before reaching our catalog.",
            },
            {
              icon: FiShield,
              title: "Privacy & Security First",
              desc: "From JWT-protected sessions to email OTP verification on sign-up and sign-in, your account stays protected.",
            },
            {
              icon: FiTruck,
              title: "Transparent Fulfillment",
              desc: "Track your order status step-by-step, print clean itemized invoices, and request returns directly from Order History.",
            },
          ].map(({ icon: Icon, title, desc }) => (
            <div
              key={title}
              className="rounded-3xl border border-slate-200/80 bg-white p-7"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-700">
                <Icon size={22} />
              </div>
              <h2 className="mt-5 text-xl font-bold text-slate-900">{title}</h2>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                {desc}
              </p>
            </div>
          ))}
        </div>

        {/* CTA Banner */}
        <div className="mt-10 flex flex-col items-start justify-between gap-6 rounded-3xl bg-slate-950 p-6 text-white sm:mt-12 sm:flex-row sm:items-center sm:p-10">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-400">
              <FiCheckCircle /> Ready to explore?
            </div>
            <h2 className="mt-2 text-2xl font-extrabold sm:text-3xl">
              Discover our latest arrivals and deals
            </h2>
          </div>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:flex-wrap">
            <Link
              to="/products"
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-bold text-slate-950 transition hover:bg-slate-100 sm:w-auto"
            >
              Shop Catalog <FiArrowRight size={15} />
            </Link>
            <Link
              to="/contact"
              className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-white/20 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/10 sm:w-auto"
            >
              <FiHeart size={15} /> Contact Us
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
