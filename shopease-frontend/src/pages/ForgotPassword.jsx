import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  FiArrowLeft,
  FiArrowRight,
  FiMail,
} from "react-icons/fi";

import api from "../services/api";
import OtpVerificationForm from "../components/OtpVerificationForm";
import { EMAIL_REGEX, OTP_REGEX } from "../utils/validators";
import shopEaseLogo from "../assets/ShopEase.png";

export default function ForgotPassword() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const fromAdmin = searchParams.get("from") === "admin";
  const backLoginPath = "/login";

  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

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

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !EMAIL_REGEX.test(normalizedEmail)) {
      setError("Please enter a valid email address");
      return;
    }

    setLoading(true);
    try {
      const { data } = await api.post("/auth/forgot-password", {
        email: normalizedEmail,
        accountType: fromAdmin ? "admin" : "user",
      });

      if (data?.requiresOTP) {
        setOtpEmail(data.email || normalizedEmail);
        setOtp("");
        setResendTimer(60);
        setOtpStep(true);
      } else {
        setError("OTP was not sent. Please try again.");
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Could not process password reset request"
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResendOTP = async () => {
    if (resendTimer > 0 || resending || loading) return;
    setError("");
    setResending(true);
    try {
      const { data } = await api.post("/auth/forgot-password", {
        email: otpEmail,
        accountType: fromAdmin ? "admin" : "user",
      });
      if (data?.requiresOTP) {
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

    setLoading(true);
    try {
      const { data } = await api.post("/auth/verify-forgot-password-otp", {
        email: otpEmail,
        otp,
      });

      const resetPath =
        data?.resetPath ||
        (data?.resetToken ? `/reset-password/${data.resetToken}` : "");

      if (!resetPath) {
        setError("Verification succeeded, but reset session could not start.");
        return;
      }

      navigate(fromAdmin ? `${resetPath}?from=admin` : resetPath, {
        replace: true,
      });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "OTP verification failed"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-dvh w-full items-center justify-center bg-[#F4F5F9] px-3 py-6 sm:p-4">
      <div className="w-full max-w-md rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xl shadow-slate-900/5 sm:p-9">
        <div className="mb-6 flex justify-center">
          <Link to="/">
            <img
              src={shopEaseLogo}
              alt="ShopEase"
              className="h-9 w-auto object-contain"
            />
          </Link>
        </div>

        <div className="mb-6 text-center">
          <span className="inline-block rounded-full bg-indigo-50 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-indigo-700">
            {otpStep ? "Step 2 of 2 · Verification" : "Account Recovery"}
          </span>
          <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-slate-900">
            {otpStep ? "Verify Your Email" : "Forgot your password?"}
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
            {otpStep
              ? "Enter the 6-digit OTP sent to your inbox to reset your password."
              : "Enter your registered email address to receive a password reset OTP."}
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
                htmlFor="forgot-email"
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
                  id="forgot-email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-base text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10 sm:text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 text-sm font-bold text-white transition hover:bg-slate-800 disabled:opacity-60"
            >
              {loading ? "Sending OTP..." : "Send Reset OTP"}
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
            loading={loading}
            submitLabel="Verify & Continue"
            backLabel="Change Email"
            onBack={() => {
              setOtpStep(false);
              setOtp("");
              setError("");
              setResendTimer(0);
            }}
          />
        )}

        {!otpStep && (
          <div className="mt-6 border-t border-slate-100 pt-4 text-center">
            <Link
              to={backLoginPath}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:text-indigo-700"
            >
              <FiArrowLeft size={14} />
              Back to {fromAdmin ? "Admin Login" : "Sign In"}
            </Link>
          </div>
        )}
      </div>
    </main>
  );
}
