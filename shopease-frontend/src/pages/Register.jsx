import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  FiArrowRight,
  FiEye,
  FiEyeOff,
  FiLock,
  FiMail,
  FiShield,
  FiUser,
} from "react-icons/fi";

import { useAuth } from "../hooks/useAuth";
import OtpVerificationForm from "../components/OtpVerificationForm";
import { EMAIL_REGEX, OTP_REGEX } from "../utils/validators";
import shopEaseLogo from "../assets/ShopEase.png";

export default function Register() {
  const { register, verifyRegisterOTP, loading } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [otpStep, setOtpStep] = useState(false);
  const [otp, setOtp] = useState("");
  const [otpEmail, setOtpEmail] = useState("");
  const [resendTimer, setResendTimer] = useState(0);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (resendTimer <= 0) return;
    const timer = setTimeout(
      () => setResendTimer((prev) => Math.max(0, prev - 1)),
      1000
    );
    return () => clearTimeout(timer);
  }, [resendTimer]);

  const updateForm = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const trimmedName = form.name.trim();
    const trimmedEmail = form.email.trim();

    if (trimmedName.length < 2 || trimmedName.length > 100) {
      return setError("Full name must be between 2 and 100 characters");
    }
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      return setError("Please enter a valid email address");
    }
    if (form.password.trim().length < 6 || form.password.length > 128) {
      return setError("Password must be 6 to 128 characters (not spaces only)");
    }
    if (form.password !== form.confirmPassword) {
      return setError("Passwords do not match");
    }

    try {
      const result = await register(form.name, form.email, form.password);
      if (result?.requiresOTP) {
        setOtpEmail(result.email);
        setOtp("");
        setResendTimer(60);
        setOtpStep(true);
      } else {
        setError("OTP was not sent. Please try again.");
      }
    } catch (err) {
      setError(err.message || "Registration failed");
    }
  };

  const handleResendOTP = async () => {
    if (resendTimer > 0 || resending || loading) return;
    setError("");
    setResending(true);
    try {
      const result = await register(form.name, otpEmail, form.password);
      if (result?.requiresOTP) {
        setOtp("");
        setResendTimer(60);
      } else {
        setError("Unable to resend OTP. Please try again.");
      }
    } catch (err) {
      setError(err.message || "Unable to resend OTP");
    } finally {
      setResending(false);
    }
  };

  const handleVerifyOTP = async (e) => {
    e.preventDefault();
    setError("");

    if (!OTP_REGEX.test(otp)) {
      setError("Please enter a valid 6-digit OTP");
      return;
    }

    try {
      await verifyRegisterOTP(otpEmail, otp);
      navigate("/", { replace: true });
    } catch (err) {
      setError(err.message || "OTP verification failed");
    }
  };

  return (
    <main className="flex min-h-dvh w-full items-center justify-center bg-[#F4F5F9] px-3 py-6 sm:p-6">
      <div className="grid w-full max-w-5xl grid-cols-1 overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xl shadow-slate-900/5 lg:grid-cols-2">
        {/* Left Panel */}
        <section className="relative hidden flex-col justify-between overflow-hidden bg-slate-950 p-10 text-white lg:flex">
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-indigo-600/25 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-emerald-500/15 blur-3xl" />

          <Link
            to="/"
            className="relative z-10 inline-flex w-fit items-center rounded-xl bg-white px-3 py-1.5"
          >
            <img
              src={shopEaseLogo}
              alt="ShopEase"
              className="h-7 w-auto object-contain"
            />
          </Link>

          <div className="relative z-10 my-8">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-indigo-200">
              <FiShield size={11} /> Join ShopEase
            </span>

            <h1 className="mt-5 text-4xl font-extrabold leading-[1.12] tracking-tight">
              Create your{" "}
              <span className="text-indigo-400">ShopEase</span> account.
            </h1>

            <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-300">
              Enjoy personalized wishlists, synced shopping bags across devices,
              member-only promo coupons, and instant order receipts.
            </p>
          </div>

          <div className="relative z-10 grid grid-cols-3 gap-2.5 border-t border-white/10 pt-5 text-center text-[11px] font-semibold text-slate-300">
            <div className="rounded-xl bg-white/5 px-2 py-2.5">Free Shipping ₹999+</div>
            <div className="rounded-xl bg-white/5 px-2 py-2.5">Verified Deals</div>
            <div className="rounded-xl bg-white/5 px-2 py-2.5">Easy Returns</div>
          </div>
        </section>

        {/* Right Form Panel */}
        <section className="flex items-center justify-center p-5 sm:p-10 lg:p-12">
          <div className="w-full max-w-sm">
            <div className="mb-6 flex justify-center lg:hidden">
              <Link to="/">
                <img
                  src={shopEaseLogo}
                  alt="ShopEase"
                  className="h-9 w-auto object-contain"
                />
              </Link>
            </div>

            <div className="mb-5">
              <span className="inline-block rounded-full bg-indigo-50 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                {otpStep ? "Step 2 of 2 · Email OTP" : "Create Account"}
              </span>
              <h2 className="mt-2.5 text-2xl font-extrabold tracking-tight text-slate-900">
                {otpStep ? "Verify Your Email" : "Get started with ShopEase"}
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {otpStep
                  ? "Enter the 6-digit code sent to verify your registration."
                  : "Fill in your details below to create your account."}
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700"
              >
                {error}
              </div>
            )}

            {!otpStep ? (
              <form noValidate onSubmit={handleSubmit} className="space-y-3.5">
                <div>
                  <label
                    htmlFor="register-name"
                    className="mb-1.5 block text-xs font-bold text-slate-700"
                  >
                    Full Name
                  </label>
                  <div className="relative">
                    <FiUser
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                      size={16}
                    />
                    <input
                      id="register-name"
                      type="text"
                      required
                      minLength={2}
                      maxLength={100}
                      autoComplete="name"
                      placeholder="Your full name"
                      value={form.name}
                      onChange={(e) => updateForm("name", e.target.value)}
                      className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-base text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10 sm:text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="register-email"
                    className="mb-1.5 block text-xs font-bold text-slate-700"
                  >
                    Email Address
                  </label>
                  <div className="relative">
                    <FiMail
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                      size={16}
                    />
                    <input
                      id="register-email"
                      type="email"
                      required
                      autoComplete="email"
                      placeholder="you@example.com"
                      value={form.email}
                      onChange={(e) => updateForm("email", e.target.value)}
                      className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-base text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10 sm:text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="register-password"
                    className="mb-1.5 block text-xs font-bold text-slate-700"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <FiLock
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                      size={16}
                    />
                    <input
                      id="register-password"
                      type={showPassword ? "text" : "password"}
                      required
                      minLength={6}
                      maxLength={128}
                      autoComplete="new-password"
                      placeholder="Minimum 6 characters"
                      value={form.password}
                      onChange={(e) => updateForm("password", e.target.value)}
                      className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-10 text-base text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10 sm:text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    >
                      {showPassword ? <FiEyeOff size={16} /> : <FiEye size={16} />}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="register-confirm-password"
                    className="mb-1.5 block text-xs font-bold text-slate-700"
                  >
                    Confirm Password
                  </label>
                  <div className="relative">
                    <FiLock
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                      size={16}
                    />
                    <input
                      id="register-confirm-password"
                      type={showConfirmPassword ? "text" : "password"}
                      required
                      minLength={6}
                      maxLength={128}
                      autoComplete="new-password"
                      placeholder="Re-enter your password"
                      value={form.confirmPassword}
                      onChange={(e) =>
                        updateForm("confirmPassword", e.target.value)
                      }
                      className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-10 text-base text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10 sm:text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={
                        showConfirmPassword
                          ? "Hide confirm password"
                          : "Show confirm password"
                      }
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    >
                      {showConfirmPassword ? (
                        <FiEyeOff size={16} />
                      ) : (
                        <FiEye size={16} />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="mt-1 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 text-sm font-bold text-white transition hover:bg-slate-800 disabled:opacity-60"
                >
                  {loading ? "Sending OTP..." : "Create Account"}
                  {!loading && <FiArrowRight size={15} />}
                </button>
              </form>
            ) : (
              <OtpVerificationForm
                otp={otp}
                onChangeOtp={setOtp}
                email={otpEmail}
                onSubmit={handleVerifyOTP}
                onResend={handleResendOTP}
                resendTimer={resendTimer}
                resending={resending}
                loading={loading && !resending}
                submitLabel="Verify & Create Account"
                backLabel="Back to Registration"
                onBack={() => {
                  setOtpStep(false);
                  setOtp("");
                  setError("");
                  setResendTimer(0);
                }}
              />
            )}

            {!otpStep && (
              <p className="mt-6 text-center text-xs text-slate-500">
                Already have an account?{" "}
                <Link
                  to="/login"
                  className="font-bold text-indigo-600 hover:text-indigo-700"
                >
                  Sign In
                </Link>
              </p>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
