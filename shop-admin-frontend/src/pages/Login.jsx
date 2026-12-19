import { useEffect, useRef, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import {
  ShieldCheck,
  Lock,
  Mail,
  Eye,
  EyeOff,
  AlertTriangle,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  KeyRound,
} from "lucide-react";
import { useAuth, useToast } from "../context/contexts";
import { getErrorMessage } from "../services/api";

export default function Login() {
  const {
    isAuthenticated,
    adminLogin,
    verifyAdminLoginOTP,
    sessionNotice,
    clearSessionNotice,
  } = useAuth();

  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [otpStep, setOtpStep] = useState(false);
  const [otp, setOtp] = useState("");
  const [otpEmail, setOtpEmail] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [sessionConflict, setSessionConflict] = useState(false);

  const [resendTimer, setResendTimer] = useState(0);
  const [otpForceLogin, setOtpForceLogin] = useState(false);

  const otpRefs = useRef([]);

  // OTP countdown
  useEffect(() => {
    if (resendTimer <= 0) return;

    const timer = setTimeout(() => {
      setResendTimer((prev) => Math.max(0, prev - 1));
    }, 1000);

    return () => clearTimeout(timer);
  }, [resendTimer]);

  if (isAuthenticated) {
    const destination = location.state?.from?.pathname || "/";
    return <Navigate to={destination} replace />;
  }

  // Step 1: Verify admin email/password and request OTP
  const handleLoginAttempt = async (forceLogin = false) => {
    setError("");
    setSessionConflict(false);
    clearSessionNotice();

    const trimmedEmail = email.trim().toLowerCase();

    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError("Please enter a valid administrator email address.");
      return;
    }

    if (!password.trim() || password.length < 6 || password.length > 256) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setSubmitting(true);

    try {
      const result = await adminLogin(
        trimmedEmail,
        password,
        forceLogin
      );

      if (result?.requiresOTP) {
        setOtpEmail(result.email || trimmedEmail);
        setOtp("");
        setOtpForceLogin(forceLogin);
        setResendTimer(60);
        setOtpStep(true);

        toast.success(
          "Verification code sent to your administrator email."
        );

        return;
      }

      setError(
        "OTP verification was not started. Please check your backend response."
      );
    } catch (err) {
      const msg = getErrorMessage(
        err,
        "Failed to authenticate admin account"
      );

      setError(msg);

      if (err?.response?.status === 409) {
        setSessionConflict(true);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    await handleLoginAttempt(false);
  };

  // OTP input handling
  const handleOtpChange = (value, index) => {
    const digits = value.replace(/\D/g, "");

    // Handle pasted OTP
    if (digits.length > 1) {
      const pasted = digits.slice(0, 6);

      setOtp(pasted);

      const nextIndex = Math.min(pasted.length, 5);
      otpRefs.current[nextIndex]?.focus();

      return;
    }

    const updated = Array.from({ length: 6 }, (_, i) =>
      /\d/.test(otp[i] || "") ? otp[i] : " "
    );
    updated[index] = digits ? digits.slice(-1) : " ";

    const newOtp = updated.join("").replace(/\s+$/, "").slice(0, 6);

    setOtp(newOtp);

    if (digits && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (e, index) => {
    const hasDigit = /\d/.test(otp[index] || "");
    if (
      e.key === "Backspace" &&
      !hasDigit &&
      index > 0
    ) {
      otpRefs.current[index - 1]?.focus();
    }

    if (e.key === "ArrowLeft" && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }

    if (e.key === "ArrowRight" && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  // Resend OTP
  const handleResendOTP = async () => {
    if (resendTimer > 0 || submitting) return;
    if (!otpEmail || !password) {
      setError("Session expired. Please go back and sign in again.");
      return;
    }

    setError("");
    setSubmitting(true);

    try {
      const result = await adminLogin(
        otpEmail,
        password,
        otpForceLogin
      );

      if (result?.requiresOTP) {
        setOtp("");
        setResendTimer(60);

        otpRefs.current[0]?.focus();

        toast.success("New OTP sent successfully!");
      }
    } catch (err) {
      setError(
        getErrorMessage(err, "Unable to resend OTP.")
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Step 2: Verify OTP and complete admin login
  const handleVerifyOTP = async (e) => {
    e.preventDefault();
    setError("");

    if (!/^\d{6}$/.test(otp)) {
      setError("Please enter a valid 6-digit OTP.");
      return;
    }

    setSubmitting(true);

    try {
      await verifyAdminLoginOTP(otpEmail, otp);

      toast.success("Admin login successful. Welcome to ShopEase!");

      const destination = location.state?.from?.pathname || "/";
      navigate(destination, { replace: true });
    } catch (err) {
      setError(
        getErrorMessage(err, "Invalid or expired OTP. Please try again.")
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleBackToLogin = () => {
    setOtpStep(false);
    setOtp("");
    setError("");
    setSessionConflict(false);
    setResendTimer(0);
  };

  return (
    <div className="min-h-screen relative overflow-hidden bg-[#0B0D0C] flex items-center justify-center p-4 sm:p-6">

      {/* Ambient Radial Lighting */}
      <div className="pointer-events-none absolute -top-32 -left-32 h-96 w-96 rounded-full bg-emerald-500/15 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-teal-500/15 blur-3xl" />
      <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[540px] w-[540px] rounded-full bg-emerald-400/[0.06] blur-3xl" />

      <div className="relative z-10 w-full max-w-4xl grid grid-cols-1 lg:grid-cols-5 rounded-3xl overflow-hidden shadow-2xl border border-white/[0.08] bg-[#141716]/90 backdrop-blur-xl">

        {/* Left Editorial Brand Panel */}
        <div className="lg:col-span-2 bg-gradient-to-br from-[#0F1311] via-[#121916] to-[#0D1914] p-7 sm:p-9 text-white flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-white/[0.08]">

          <div className="space-y-6">
            <div className="inline-flex items-center gap-2.5">

              <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-[#4ADE80] to-[#0D9488] flex items-center justify-center shadow-[0_0_24px_rgba(52,211,153,0.3)] ring-1 ring-white/20">
                <Sparkles className="h-5 w-5 text-[#06140D]" />
              </div>

              <div>
                <span className="text-lg font-extrabold tracking-tight block leading-none">
                  ShopEase
                </span>

                <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-400 mt-1 block">
                  Admin Suite
                </span>
              </div>
            </div>

            <div>
              <h2 className="text-2xl font-extrabold tracking-tight leading-snug text-[#F3F5F4]">
                Store Operations Command Center
              </h2>

              <p className="text-xs text-[#8B928E] mt-2.5 leading-relaxed">
                Manage catalog, coupons, deals, order fulfillment, customer
                accounts, and live revenue analytics from one secure workspace.
              </p>
            </div>
          </div>

          <div className="mt-8 space-y-2.5 pt-6 border-t border-white/[0.08] text-xs text-[#B8C0BC]">

            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
              <span>Dedicated admin auth &amp; JWT session lock</span>
            </div>

            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
              <span>Rate-limited &amp; NoSQL-sanitized endpoints</span>
            </div>

            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
              <span>Real-time MongoDB audit logging</span>
            </div>

          </div>
        </div>

        {/* Right Login / OTP Form */}
        <div className="lg:col-span-3 bg-[#151817] p-7 sm:p-10 flex flex-col justify-center">

          {!otpStep ? (
            <>
              <div className="mb-6">

                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/25 mb-3">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Administrator Sign In
                </span>

                <h1 className="text-2xl font-extrabold text-[#F3F5F4] tracking-tight">
                  Welcome back
                </h1>

                <p className="text-xs text-[#8B928E] mt-1">
                  Enter your administrator credentials to unlock the dashboard.
                </p>

              </div>

              <form noValidate onSubmit={handleSubmit} className="space-y-4">

                {sessionNotice && (
                  <div className="flex items-start gap-2.5 rounded-xl bg-amber-500/15 border border-amber-500/25 px-3.5 py-3 text-xs text-amber-200">
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-400" />
                    <span>{sessionNotice}</span>
                  </div>
                )}

                {error && (
                  <div className="rounded-xl bg-rose-500/15 border border-rose-500/25 px-3.5 py-3 text-xs font-semibold text-rose-300 space-y-2.5">
                    <p>{error}</p>

                    {sessionConflict && (
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => handleLoginAttempt(true)}
                        className="w-full py-2 px-3 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-bold transition-colors cursor-pointer"
                      >
                        {submitting
                          ? "Ending previous session..."
                          : "Logout Other Session & Sign In Here"}
                      </button>
                    )}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="admin-email"
                    className="block text-xs font-bold uppercase tracking-wider text-[#9BA39F] mb-1.5"
                  >
                    Admin Email
                  </label>

                  <div className="relative">
                    <Mail className="h-4 w-4 text-[#6D7671] absolute left-3.5 top-1/2 -translate-y-1/2" />

                    <input
                      id="admin-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Enter your admin email"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-white/[0.1] text-sm text-[#F3F5F4] placeholder-[#5F6762] bg-[#101312] focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500/50 transition-all"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="admin-password"
                    className="block text-xs font-bold uppercase tracking-wider text-[#9BA39F] mb-1.5"
                  >
                    Password
                  </label>

                  <div className="relative">
                    <Lock className="h-4 w-4 text-[#6D7671] absolute left-3.5 top-1/2 -translate-y-1/2" />

                    <input
                      id="admin-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-10 pr-11 py-2.5 rounded-xl border border-white/[0.1] text-sm text-[#F3F5F4] placeholder-[#5F6762] bg-[#101312] focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500/50 transition-all"
                      required
                    />

                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#737C77] hover:text-[#F3F5F4]"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full mt-2 py-3 px-4 rounded-xl bg-[#42B874] hover:bg-[#38A466] disabled:opacity-60 text-[#07140D] text-sm font-bold shadow-[0_8px_24px_rgba(66,184,116,0.28)] inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  <span>
                    {submitting
                      ? "Verifying credentials..."
                      : "Sign In to Admin Panel"}
                  </span>

                  {!submitting && <ArrowRight className="h-4 w-4" />}
                </button>

              </form>
            </>
          ) : (
            <>
              <div className="mb-6">

                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/25 mb-3">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Admin Email Verification
                </span>

                <div className="h-12 w-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center mb-4">
                  <KeyRound className="h-6 w-6 text-[#4ADE80]" />
                </div>

                <h1 className="text-2xl font-extrabold text-[#F3F5F4] tracking-tight">
                  Verify your email
                </h1>

                <p className="text-sm text-[#8B928E] mt-2 leading-relaxed">
                  We have sent a 6-digit verification code to:
                </p>

                <p className="text-sm font-bold text-[#4ADE80] mt-1 break-all">
                  {otpEmail}
                </p>

              </div>

              <form noValidate onSubmit={handleVerifyOTP} className="space-y-4">

                {error && (
                  <div className="rounded-xl bg-rose-500/15 border border-rose-500/25 px-3.5 py-3 text-xs font-semibold text-rose-300">
                    {error}
                  </div>
                )}

                {/* Six Premium OTP Boxes */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#9BA39F] mb-3">
                    Enter 6-Digit OTP
                  </label>

                  <div className="flex justify-between gap-2">
                    {Array.from({ length: 6 }).map((_, index) => (
                      <input
                        key={index}
                        ref={(el) => (otpRefs.current[index] = el)}
                        type="text"
                        inputMode="numeric"
                        autoComplete={index === 0 ? "one-time-code" : "off"}
                        value={/\d/.test(otp[index] || "") ? otp[index] : ""}
                        onChange={(e) =>
                          handleOtpChange(e.target.value, index)
                        }
                        onKeyDown={(e) =>
                          handleOtpKeyDown(e, index)
                        }
                        onFocus={(e) => e.target.select()}
                        className="w-11 h-13 sm:w-14 sm:h-14 rounded-xl border-2 border-white/[0.1] bg-[#101312] text-center text-xl font-extrabold text-[#4ADE80] outline-none transition-all duration-200 focus:border-emerald-400 focus:ring-4 focus:ring-emerald-500/15 hover:border-white/20"
                      />
                    ))}
                  </div>
                </div>

                {/* Resend OTP Countdown */}
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#8B928E]">
                    Didn't receive the code?
                  </span>

                  <button
                    type="button"
                    onClick={handleResendOTP}
                    disabled={resendTimer > 0 || submitting}
                    className={`font-bold transition-colors ${
                      resendTimer > 0 || submitting
                        ? "text-[#5F6762] cursor-not-allowed"
                        : "text-[#4ADE80] hover:text-emerald-300 cursor-pointer"
                    }`}
                  >
                    {resendTimer > 0
                      ? `Resend OTP in ${resendTimer}s`
                      : submitting
                        ? "Sending..."
                        : "Resend OTP"}
                  </button>
                </div>

                {/* Verify OTP */}
                <button
                  type="submit"
                  disabled={submitting || otp.length !== 6}
                  className="w-full py-3 px-4 rounded-xl bg-[#42B874] hover:bg-[#38A466] disabled:opacity-60 text-[#07140D] text-sm font-bold shadow-[0_8px_24px_rgba(66,184,116,0.28)] inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  {submitting ? "Verifying OTP..." : "Verify OTP & Sign In"}
                  {!submitting && <ArrowRight className="h-4 w-4" />}
                </button>

                {/* Back to Login */}
                <button
                  type="button"
                  onClick={handleBackToLogin}
                  disabled={submitting}
                  className="w-full py-2.5 px-4 rounded-xl border border-white/[0.1] text-[#C4CBC7] hover:bg-white/[0.04] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back to Login
                </button>

              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
