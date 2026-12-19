import { useRef } from "react";
import { FiArrowLeft, FiShield } from "react-icons/fi";

export default function OtpVerificationForm({
  otp,
  onChangeOtp,
  email,
  onSubmit,
  onResend,
  resendTimer = 0,
  resending = false,
  loading = false,
  submitLabel = "Verify & Continue",
  backLabel = "Back",
  onBack,
}) {
  const otpRefs = useRef([]);

  const handleOtpChange = (value, index) => {
    const digits = value.replace(/\D/g, "");

    if (digits.length > 1) {
      const pasted = digits.slice(0, 6);
      onChangeOtp(pasted);
      const nextIndex = Math.min(pasted.length, 5);
      otpRefs.current[nextIndex]?.focus();
      return;
    }

    const updated = Array.from({ length: 6 }, (_, i) =>
      /\d/.test(otp[i] || "") ? otp[i] : " "
    );
    updated[index] = digits ? digits.slice(-1) : " ";
    const nextOtp = updated.join("").replace(/\s+$/, "").slice(0, 6);
    onChangeOtp(nextOtp);

    if (digits && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (e, index) => {
    const hasDigit = /\d/.test(otp[index] || "");
    if (e.key === "Backspace" && !hasDigit && index > 0) {
      otpRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowLeft" && index > 0) {
      otpRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  return (
    <form noValidate onSubmit={onSubmit} className="space-y-5">
      <div className="flex flex-col items-center rounded-2xl border border-indigo-100 bg-indigo-50/60 p-5 text-center">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-indigo-600 shadow-xs">
          <FiShield size={23} />
        </div>
        <p className="text-sm font-bold text-slate-900">
          Verification Code Sent
        </p>
        <p className="mt-1 break-all text-xs text-slate-500">
          Enter the 6-digit code emailed to{" "}
          <span className="font-semibold text-slate-700">{email}</span>
        </p>
      </div>

      <div>
        <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500">
          6-Digit OTP
        </label>

        <div className="grid grid-cols-6 gap-1.5 sm:gap-2">
          {Array.from({ length: 6 }).map((_, index) => (
            <input
              key={index}
              ref={(el) => {
                otpRefs.current[index] = el;
              }}
              type="text"
              inputMode="numeric"
              autoComplete={index === 0 ? "one-time-code" : "off"}
              value={/\d/.test(otp[index] || "") ? otp[index] : ""}
              onChange={(e) => handleOtpChange(e.target.value, index)}
              onKeyDown={(e) => handleOtpKeyDown(e, index)}
              onFocus={(e) => e.target.select()}
              aria-label={`OTP digit ${index + 1}`}
              className="tabular-nums h-12 w-full rounded-xl border border-slate-200 bg-slate-50 text-center text-lg font-extrabold text-slate-900 outline-none transition focus:border-indigo-600 focus:bg-white focus:ring-4 focus:ring-indigo-500/10 sm:h-13 sm:text-xl"
            />
          ))}
        </div>
      </div>

      {onResend && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-slate-500">Didn’t receive the email?</span>
          <button
            type="button"
            onClick={onResend}
            disabled={resendTimer > 0 || resending || loading}
            className={`font-bold transition ${
              resendTimer > 0 || resending || loading
                ? "cursor-not-allowed text-slate-400"
                : "text-indigo-600 hover:text-indigo-700"
            }`}
          >
            {resendTimer > 0
              ? `Resend in ${resendTimer}s`
              : resending
                ? "Sending..."
                : "Resend OTP"}
          </button>
        </div>
      )}

      <button
        type="submit"
        disabled={loading || otp.length !== 6}
        className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 text-sm font-bold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {loading ? "Verifying..." : submitLabel}
      </button>

      <button
        type="button"
        disabled={loading || resending}
        onClick={onBack}
        className="flex w-full items-center justify-center gap-1.5 py-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-700"
      >
        <FiArrowLeft size={14} />
        {backLabel}
      </button>
    </form>
  );
}
