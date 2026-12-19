import { useState } from "react";
import { Link } from "react-router-dom";
import {
  FiArrowRight,
  FiCheckCircle,
  FiFacebook,
  FiInstagram,
  FiMail,
  FiMapPin,
  FiPhone,
  FiShield,
  FiTwitter,
} from "react-icons/fi";
import { useToast } from "../hooks/useToast";
import { EMAIL_REGEX } from "../utils/validators";
import shopEaseLogo from "../assets/ShopEase.png";

export default function Footer() {
  const { showToast } = useToast();
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);

  const handleSubscribe = (e) => {
    e.preventDefault();
    const trimmed = email.trim().toLowerCase();
    if (!EMAIL_REGEX.test(trimmed)) {
      showToast("Please enter a valid email address", "error");
      return;
    }
    setSubscribed(true);
    setEmail("");
    showToast("Subscribed! Watch your inbox for curated ShopEase offers.");
  };

  return (
    <footer className="border-t border-slate-200 bg-slate-950 text-slate-300 print:hidden">
      {/* Top Newsletter Strip */}
      <div className="border-b border-white/10 bg-slate-900/70">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 py-10 sm:px-6 lg:flex-row lg:items-center lg:px-8">
          <div className="max-w-lg">
            <span className="inline-block text-[11px] font-bold uppercase tracking-[0.16em] text-indigo-400">
              ShopEase Insider
            </span>
            <h3 className="mt-1.5 text-xl font-bold tracking-tight text-white sm:text-2xl">
              Get early access to drops &amp; exclusive deals
            </h3>
            <p className="mt-1.5 text-sm text-slate-400">
              Curated collections, flash deal alerts, and subscriber-only coupons. No spam.
            </p>
          </div>

          <form
            onSubmit={handleSubscribe}
            className="flex w-full max-w-md flex-col gap-2.5 sm:flex-row"
          >
            <div className="relative flex-1">
              <FiMail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (subscribed) setSubscribed(false);
                }}
                placeholder="you@example.com"
                aria-label="Newsletter email address"
                className="w-full rounded-xl border border-white/15 bg-white/5 py-3 pl-10 pr-4 text-base text-white placeholder:text-slate-400 outline-none transition focus:border-indigo-400 focus:bg-white/10 sm:text-sm"
              />
            </div>
            <button
              type="submit"
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700"
            >
              {subscribed ? (
                <>
                  <FiCheckCircle size={16} /> Subscribed
                </>
              ) : (
                <>
                  Subscribe <FiArrowRight size={15} />
                </>
              )}
            </button>
          </form>
        </div>
      </div>

      {/* Main Footer Columns */}
      <div className="mx-auto max-w-7xl px-4 py-10 pb-[calc(2.5rem+env(safe-area-inset-bottom))] sm:px-6 lg:px-8 lg:py-14">
        <div className="grid grid-cols-2 gap-8 sm:gap-10 lg:grid-cols-12">
          {/* Brand Column */}
          <div className="col-span-2 lg:col-span-4">
            <Link to="/" className="inline-flex items-center gap-2.5 rounded-xl bg-white px-3 py-1.5">
              <img
                src={shopEaseLogo}
                alt="ShopEase"
                className="h-7 w-auto object-contain"
              />
            </Link>

            <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-400">
              ShopEase brings together thoughtful design, everyday essentials,
              and transparent pricing with verified quality and reliable delivery.
            </p>

            <div className="mt-5 flex items-center gap-2.5">
              {[
                { Icon: FiInstagram, label: "Instagram" },
                { Icon: FiTwitter, label: "Twitter" },
                { Icon: FiFacebook, label: "Facebook" },
              ].map(({ Icon, label }) => (
                <a
                  key={label}
                  href={`#${label.toLowerCase()}`}
                  onClick={(e) => e.preventDefault()}
                  aria-label={label}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-300 transition hover:border-indigo-400/50 hover:bg-indigo-600 hover:text-white"
                >
                  <Icon size={16} />
                </a>
              ))}
            </div>
          </div>

          {/* Shop Links */}
          <div className="lg:col-span-2">
            <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-white">
              Shop
            </h4>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link to="/products" className="text-slate-400 transition hover:text-white">
                  All Products
                </Link>
              </li>
              <li>
                <Link to="/categories" className="text-slate-400 transition hover:text-white">
                  Categories
                </Link>
              </li>
              <li>
                <Link to="/deals" className="text-slate-400 transition hover:text-white">
                  Special Deals
                </Link>
              </li>
              <li>
                <Link
                  to="/products?collection=new-arrivals"
                  className="text-slate-400 transition hover:text-white"
                >
                  New Arrivals
                </Link>
              </li>
              <li>
                <Link
                  to="/products?collection=best-sellers"
                  className="text-slate-400 transition hover:text-white"
                >
                  Best Sellers
                </Link>
              </li>
            </ul>
          </div>

          {/* Account Links */}
          <div className="lg:col-span-3">
            <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-white">
              Customer Care
            </h4>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link to="/profile" className="text-slate-400 transition hover:text-white">
                  My Profile
                </Link>
              </li>
              <li>
                <Link to="/orders" className="text-slate-400 transition hover:text-white">
                  Order History &amp; Tracking
                </Link>
              </li>
              <li>
                <Link to="/cart" className="text-slate-400 transition hover:text-white">
                  Shopping Bag
                </Link>
              </li>
              <li>
                <Link to="/wishlist" className="text-slate-400 transition hover:text-white">
                  Saved Wishlist
                </Link>
              </li>
              <li>
                <Link to="/about" className="text-slate-400 transition hover:text-white">
                  About ShopEase
                </Link>
              </li>
              <li>
                <Link to="/contact" className="text-slate-400 transition hover:text-white">
                  Help &amp; Contact
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact Info */}
          <div className="col-span-2 lg:col-span-3">
            <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-white">
              Get in Touch
            </h4>
            <ul className="mt-4 space-y-3 text-sm text-slate-400">
              <li className="flex items-start gap-2.5">
                <FiMail className="mt-0.5 shrink-0 text-indigo-400" size={16} />
                <a
                  href="mailto:support@shopease.com"
                  className="transition hover:text-white"
                >
                  support@shopease.com
                </a>
              </li>
              <li className="flex items-start gap-2.5">
                <FiPhone className="mt-0.5 shrink-0 text-indigo-400" size={16} />
                <span>+91 1800-200-4500 (Mon–Sat, 9AM–7PM)</span>
              </li>
              <li className="flex items-start gap-2.5">
                <FiMapPin className="mt-0.5 shrink-0 text-indigo-400" size={16} />
                <span>Bengaluru, Karnataka, India</span>
              </li>
            </ul>

            <div className="mt-5 inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-slate-300">
              <FiShield className="text-emerald-400" size={15} />
              <span>100% Secure OTP &amp; Encrypted Checkout</span>
            </div>
          </div>
        </div>

        {/* Bottom Legal Bar */}
        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-6 text-center text-xs text-slate-500 sm:mt-12 sm:flex-row sm:text-left">
          <p>© {new Date().getFullYear()} ShopEase Commerce. All rights reserved.</p>
          <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-end sm:gap-4">
            <span className="rounded border border-white/10 bg-white/5 px-2 py-1 text-[11px] font-semibold text-slate-300">
              UPI / GPay / PhonePe
            </span>
            <span className="rounded border border-white/10 bg-white/5 px-2 py-1 text-[11px] font-semibold text-slate-300">
              Cash on Delivery
            </span>
            <span className="rounded border border-white/10 bg-white/5 px-2 py-1 text-[11px] font-semibold text-slate-300">
              256-bit SSL
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
