import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  FiArrowRight,
  FiEye,
  FiEyeOff,
  FiLock,
  FiMail,
  FiShield,
} from "react-icons/fi";

import { useAuth } from "../hooks/useAuth";
import OtpVerificationForm from "../components/OtpVerificationForm";
import { EMAIL_REGEX, OTP_REGEX } from "../utils/validators";
import shopEaseLogo from "../assets/ShopEase.png";

export default function Login() {
  const { login, verifyLoginOTP, loading } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);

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

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const trimmedEmail = form.email.trim();
    if (!trimmedEmail || !form.password) {
      setError("Please fill all fields");
      return;
    }
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      setError("Please enter a valid email address");
      return;
    }
    if (form.password.length > 256) {
      setError("Password is too long");
      return;
    }

    try {
      const result = await login(form.email, form.password);
      if (result?.requiresOTP) {
        setOtpEmail(result.email || form.email);
        setOtp("");
        setResendTimer(60);
        setOtpStep(true);
      } else {
        setError("OTP was not sent. Please try again.");
      }
    } catch (err) {
      setError(
        err.response?.data?.message || err.message || "Login failed"
      );
    }
  };

  const handleResendOTP = async () => {
    if (resendTimer > 0 || resending || loading) return;
    setError("");
    setResending(true);
    try {
      const result = await login(otpEmail, form.password);
      if (result?.requiresOTP) {
        setOtp("");
        setResendTimer(60);
      } else {
        setError("Unable to resend OTP. Please try again.");
      }
    } catch (err) {
      setError(
        err.response?.data?.message || err.message || "Unable to resend OTP"
      );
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
      await verifyLoginOTP(otpEmail, otp);
      navigate("/", { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message || err.message || "OTP verification failed"
      );
    }
  };

  return (
    <main className="flex min-h-dvh w-full items-center justify-center bg-[#F4F5F9] px-3 py-6 sm:p-6">
      <div className="grid w-full max-w-5xl grid-cols-1 overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xl shadow-slate-900/5 lg:grid-cols-2">
        {/* Left Editorial Panel */}
        <section className="relative hidden flex-col justify-between overflow-hidden bg-slate-950 p-10 text-white lg:flex">
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-indigo-600/25 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-violet-600/20 blur-3xl" />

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
              <FiShield size={11} /> OTP-Secured Sign In
            </span>

            <h1 className="mt-5 text-4xl font-extrabold leading-[1.12] tracking-tight">
              Welcome back to{" "}
              <span className="text-indigo-400">ShopEase.</span>
            </h1>

            <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-300">
              Access your saved wishlist, track active shipments, manage promo
              coupons, and check out in seconds.
            </p>
          </div>

          <div className="relative z-10 grid grid-cols-3 gap-2.5 border-t border-white/10 pt-5 text-center text-[11px] font-semibold text-slate-300">
            <div className="rounded-xl bg-white/5 px-2 py-2.5">Fast Bag Sync</div>
            <div className="rounded-xl bg-white/5 px-2 py-2.5">Email OTP Lock</div>
            <div className="rounded-xl bg-white/5 px-2 py-2.5">Live Tracking</div>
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

            <div className="mb-6">
              <span className="inline-block rounded-full bg-indigo-50 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                {otpStep ? "Step 2 of 2 · Verification" : "Member Sign In"}
              </span>
              <h2 className="mt-2.5 text-2xl font-extrabold tracking-tight text-slate-900">
                {otpStep ? "Verify Your Email" : "Sign in to your account"}
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {/* {otpStep
                  ? "Enter the one-time password sent to your inbox."
                  : "Enter your credentials to receive a login OTP."} */}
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
              <form noValidate onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="login-email"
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
                      id="login-email"
                      type="email"
                      required
                      autoComplete="email"
                      placeholder="you@example.com"
                      value={form.email}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, email: e.target.value }))
                      }
                      className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-base text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10 sm:text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="login-password"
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
                      id="login-password"
                      type={showPassword ? "text" : "password"}
                      required
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      value={form.password}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, password: e.target.value }))
                      }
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

                  <div className="mt-1.5 flex justify-end">
                    <Link
                      to="/forgot-password"
                      className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                    >
                      Forgot password?
                    </Link>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 text-sm font-bold text-white transition hover:bg-slate-800 disabled:opacity-60"
                >
                  {loading ? "Sending OTP..." : "Send OTP"}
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
                submitLabel="Verify & Sign In"
                backLabel="Back to Sign In"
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
                New to ShopEase?{" "}
                <Link
                  to="/register"
                  className="font-bold text-indigo-600 hover:text-indigo-700"
                >
                  Create an account
                </Link>
              </p>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
