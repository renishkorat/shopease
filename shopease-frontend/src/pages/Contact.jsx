import { useState } from "react";
import {
  FiCheckCircle,
  FiClock,
  FiMail,
  FiMapPin,
  FiMessageSquare,
  FiPhone,
  FiSend,
} from "react-icons/fi";
import { useAuth } from "../hooks/useAuth";
import { useToast } from "../hooks/useToast";
import api from "../services/api";
import { EMAIL_REGEX } from "../utils/validators";

const FAQS = [
  {
    q: "How can I track or cancel an order?",
    a: "Visit My Orders from the navigation bar. Orders in Placed or Confirmed status can be cancelled directly, and delivered orders can be returned within 7 days of delivery.",
  },
  {
    q: "When is shipping free?",
    a: "All orders of ₹999 or above qualify automatically for complimentary shipping. Orders under ₹999 carry a flat ₹49 shipping fee.",
  },
  {
    q: "How do I apply a promo code?",
    a: "Open your Shopping Bag or proceed to Checkout, choose an active coupon from the Promo Code dropdown (or enter a code manually), and click Apply.",
  },
];

export default function Contact() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [form, setForm] = useState({
    name: null,
    email: null,
    subject: "",
    message: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const nameValue = form.name ?? user?.name ?? "";
  const emailValue = form.email ?? user?.email ?? "";

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    const name = nameValue.trim();
    const email = emailValue.trim();
    const subject = form.subject.trim();
    const message = form.message.trim();

    if (name.length < 2) {
      showToast("Please enter your name", "error");
      return;
    }
    if (!EMAIL_REGEX.test(email)) {
      showToast("Please enter a valid email address", "error");
      return;
    }
    if (subject.length > 160) {
      showToast("Subject cannot exceed 160 characters", "error");
      return;
    }
    if (message.length < 10) {
      showToast("Please share at least 10 characters in your message", "error");
      return;
    }

    setSubmitting(true);
    setSubmitted(false);
    try {
      const { data } = await api.post("/enquiries", {
        name,
        email,
        subject,
        message,
      });
      setSubmitted(true);
      setForm({
        name: null,
        email: null,
        subject: "",
        message: "",
      });
      showToast(
        data?.message ||
          "Message received! Our support team will reply within 24 hours."
      );
    } catch (error) {
      showToast(
        error?.response?.data?.message ||
          "Could not send your message. Please try again.",
        "error"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    "w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-base text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10 sm:text-sm";

  return (
    <main className="min-h-screen bg-[#F8F9FC]">
      <section className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-indigo-700">
            <FiMessageSquare size={12} /> Customer Care
          </span>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            How can we help?
          </h1>
          <p className="mt-2 max-w-xl text-sm text-slate-500 sm:text-base">
            Have a question about an order, delivery, or product? Reach out to
            our dedicated support team.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Contact Info + FAQs */}
          <div className="space-y-6 lg:col-span-5">
            <div className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6">
              <h2 className="text-lg font-extrabold text-slate-900">
                Direct Channels
              </h2>
              <div className="mt-5 space-y-4 text-sm">
                <div className="flex items-start gap-3.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
                    <FiMail size={18} />
                  </div>
                  <div>
                    <p className="font-bold text-slate-900">Email Support</p>
                    <a
                      href="mailto:support@shopease.com"
                      className="text-indigo-600 hover:underline"
                    >
                      support@shopease.com
                    </a>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
                    <FiPhone size={18} />
                  </div>
                  <div>
                    <p className="font-bold text-slate-900">Toll-Free Line</p>
                    <p className="text-slate-600">+91 1800-200-4500</p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
                    <FiClock size={18} />
                  </div>
                  <div>
                    <p className="font-bold text-slate-900">Support Hours</p>
                    <p className="text-slate-600">
                      Monday – Saturday, 9:00 AM – 7:00 PM IST
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
                    <FiMapPin size={18} />
                  </div>
                  <div>
                    <p className="font-bold text-slate-900">Office</p>
                    <p className="text-slate-600">
                      HSR Layout, Bengaluru, Karnataka 560102
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-3xl border border-slate-200/80 bg-white p-6">
              <h2 className="text-lg font-extrabold text-slate-900">
                Quick Answers
              </h2>
              <div className="mt-4 space-y-4">
                {FAQS.map((item) => (
                  <div
                    key={item.q}
                    className="border-b border-slate-100 pb-3.5 last:border-b-0 last:pb-0"
                  >
                    <p className="text-sm font-bold text-slate-900">{item.q}</p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-500">
                      {item.a}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Inquiry Form */}
          <div className="lg:col-span-7">
            <div className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-8">
              <h2 className="text-xl font-extrabold text-slate-900">
                Send Us a Message
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Fill out the form below and we will get back to you promptly.
              </p>

              {submitted && (
                <div className="mt-5 flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-800">
                  <FiCheckCircle className="shrink-0 text-emerald-600" size={18} />
                  Thank you! Your inquiry has been logged for our support team.
                </div>
              )}

              <form noValidate onSubmit={handleSubmit} className="mt-6 space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-slate-700">
                      Your Name
                    </label>
                    <input
                      type="text"
                      required
                      value={nameValue}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, name: e.target.value }))
                      }
                      placeholder="Full name"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-slate-700">
                      Email Address
                    </label>
                    <input
                      type="email"
                      required
                      value={emailValue}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, email: e.target.value }))
                      }
                      placeholder="you@example.com"
                      className={inputClass}
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-700">
                    Subject (Optional)
                  </label>
                  <input
                    type="text"
                    value={form.subject}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, subject: e.target.value }))
                    }
                    placeholder="Order inquiry, product question, feedback..."
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-700">
                    Message
                  </label>
                  <textarea
                    rows={5}
                    required
                    value={form.message}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, message: e.target.value }))
                    }
                    placeholder="Tell us how we can assist you..."
                    className={inputClass}
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-slate-900 px-7 py-3.5 text-sm font-bold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                >
                  <FiSend size={15} /> {submitting ? "Sending..." : "Send Message"}
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
