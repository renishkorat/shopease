import { useState } from "react";
import { Link } from "react-router-dom";
import {
  FiCheckCircle,
  FiHeart,
  FiLock,
  FiMail,
  FiMapPin,
  FiPackage,
  FiPhone,
  FiSave,
  FiShield,
  FiShoppingBag,
  FiUser,
} from "react-icons/fi";

import { useAuth } from "../hooks/useAuth";
import { useToast } from "../hooks/useToast";
import { PHONE_REGEX, PINCODE_REGEX } from "../utils/validators";

export default function Profile() {
  const { user, updateProfile } = useAuth();
  const { showToast } = useToast();

  const [prevUser, setPrevUser] = useState(user);
  const [name, setName] = useState(user?.name || "");
  const [email, setEmail] = useState(user?.email || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [address, setAddress] = useState(user?.address || "");
  const [city, setCity] = useState(user?.city || "");
  const [state, setState] = useState(user?.state || "");
  const [pincode, setPincode] = useState(user?.pincode || "");
  const [loading, setLoading] = useState(false);

  if (prevUser !== user) {
    setPrevUser(user);
    setName(user?.name || "");
    setEmail(user?.email || "");
    setPhone(user?.phone || "");
    setAddress(user?.address || "");
    setCity(user?.city || "");
    setState(user?.state || "");
    setPincode(user?.pincode || "");
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();
    const trimmedAddress = address.trim();
    const trimmedCity = city.trim();
    const trimmedState = state.trim();
    const trimmedPincode = pincode.trim();

    if (trimmedName.length < 2 || trimmedName.length > 100) {
      showToast("Full name must be between 2 and 100 characters", "error");
      return;
    }
    if (trimmedPhone && !PHONE_REGEX.test(trimmedPhone)) {
      showToast("Please enter a valid 10-digit phone number", "error");
      return;
    }
    if (trimmedAddress.length > 300) {
      showToast("Address cannot exceed 300 characters", "error");
      return;
    }
    if (trimmedCity.length > 80 || trimmedState.length > 80) {
      showToast("City and state cannot exceed 80 characters", "error");
      return;
    }
    if (trimmedPincode && !PINCODE_REGEX.test(trimmedPincode)) {
      showToast("Please enter a valid 6-digit pincode", "error");
      return;
    }

    setLoading(true);
    try {
      await updateProfile({
        name: trimmedName,
        phone: trimmedPhone,
        address: trimmedAddress,
        city: trimmedCity,
        state: trimmedState,
        pincode: trimmedPincode,
      });
      showToast("Profile updated successfully!");
    } catch (error) {
      showToast(error.message || "Profile update failed", "error");
    } finally {
      setLoading(false);
    }
  };

  const firstLetter = user?.name?.trim()?.charAt(0)?.toUpperCase() || "U";
  const inputClass =
    "w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-base font-medium text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10 sm:text-sm";

  return (
    <main className="min-h-screen bg-[#F8F9FC] py-8 sm:py-10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8 border-b border-slate-200 pb-6">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-indigo-600">
            Account Hub
          </p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            My Profile
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage your shipping defaults, personal details, and account security.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-7 lg:grid-cols-12">
          {/* Overview Sidebar */}
          <aside className="space-y-5 lg:col-span-4">
            <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white">
              <div className="h-28 bg-slate-950 p-5">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-indigo-200">
                  <FiShield size={11} /> Verified Member
                </span>
              </div>

              <div className="px-6 pb-6">
                <div className="-mt-11 flex h-20 w-20 items-center justify-center rounded-2xl border-4 border-white bg-indigo-600 text-3xl font-extrabold text-white shadow-md">
                  {firstLetter}
                </div>

                <h2 className="mt-4 break-words text-xl font-extrabold text-slate-900">
                  {user?.name || "Member"}
                </h2>
                <p className="mt-0.5 break-all text-sm text-slate-500">
                  {user?.email}
                </p>

                <div className="mt-5 flex items-center gap-2 rounded-xl bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-700">
                  <FiCheckCircle size={15} />
                  OTP-Protected Account
                </div>
              </div>
            </div>

            {/* Quick Navigation */}
            <div className="rounded-3xl border border-slate-200/80 bg-white p-3.5 sm:p-4">
              <p className="px-2 pb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Quick Shortcuts
              </p>
              <div className="grid grid-cols-3 gap-1.5 lg:block lg:space-y-1">
                <Link
                  to="/orders"
                  className="flex flex-col items-center justify-center gap-1.5 rounded-xl bg-slate-50 px-2 py-2.5 text-center text-[11px] font-semibold text-slate-700 transition hover:bg-indigo-50/70 hover:text-indigo-700 lg:flex-row lg:justify-start lg:gap-3 lg:bg-transparent lg:px-3 lg:text-left lg:text-sm"
                >
                  <FiPackage size={16} /> <span>Orders</span>
                </Link>
                <Link
                  to="/wishlist"
                  className="flex flex-col items-center justify-center gap-1.5 rounded-xl bg-slate-50 px-2 py-2.5 text-center text-[11px] font-semibold text-slate-700 transition hover:bg-indigo-50/70 hover:text-indigo-700 lg:flex-row lg:justify-start lg:gap-3 lg:bg-transparent lg:px-3 lg:text-left lg:text-sm"
                >
                  <FiHeart size={16} /> <span>Wishlist</span>
                </Link>
                <Link
                  to="/cart"
                  className="flex flex-col items-center justify-center gap-1.5 rounded-xl bg-slate-50 px-2 py-2.5 text-center text-[11px] font-semibold text-slate-700 transition hover:bg-indigo-50/70 hover:text-indigo-700 lg:flex-row lg:justify-start lg:gap-3 lg:bg-transparent lg:px-3 lg:text-left lg:text-sm"
                >
                  <FiShoppingBag size={16} /> <span>Bag</span>
                </Link>
              </div>
            </div>
          </aside>

          {/* Forms Column */}
          <div className="space-y-7 lg:col-span-8">
            {/* Personal Information */}
            <section className="rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-8">
              <h2 className="border-b border-slate-100 pb-4 text-lg font-extrabold text-slate-900">
                Personal &amp; Shipping Details
              </h2>

              <form noValidate onSubmit={handleSubmit} className="mt-6 space-y-5">
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="profile-name"
                      className="mb-1.5 block text-xs font-bold text-slate-700"
                    >
                      Full Name
                    </label>
                    <div className="relative">
                      <FiUser
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                        size={17}
                      />
                      <input
                        id="profile-name"
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="profile-email"
                      className="mb-1.5 block text-xs font-bold text-slate-700"
                    >
                      Email Address
                    </label>
                    <div className="relative">
                      <FiMail
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                        size={17}
                      />
                      <input
                        id="profile-email"
                        type="email"
                        disabled
                        value={email}
                        className="w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 py-3 pl-11 pr-10 text-base font-medium text-slate-500 sm:text-sm"
                      />
                      <FiLock
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                        size={15}
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="profile-phone"
                      className="mb-1.5 block text-xs font-bold text-slate-700"
                    >
                      Phone Number
                    </label>
                    <div className="relative">
                      <FiPhone
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                        size={17}
                      />
                      <input
                        id="profile-phone"
                        type="tel"
                        maxLength={10}
                        inputMode="numeric"
                        placeholder="10-digit mobile number"
                        value={phone}
                        onChange={(e) =>
                          setPhone(e.target.value.replace(/\D/g, ""))
                        }
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="profile-pincode"
                      className="mb-1.5 block text-xs font-bold text-slate-700"
                    >
                      Pincode
                    </label>
                    <div className="relative">
                      <FiMapPin
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                        size={17}
                      />
                      <input
                        id="profile-pincode"
                        type="text"
                        maxLength={6}
                        inputMode="numeric"
                        placeholder="6-digit pincode"
                        value={pincode}
                        onChange={(e) =>
                          setPincode(e.target.value.replace(/\D/g, ""))
                        }
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="profile-city"
                      className="mb-1.5 block text-xs font-bold text-slate-700"
                    >
                      City
                    </label>
                    <div className="relative">
                      <FiMapPin
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                        size={17}
                      />
                      <input
                        id="profile-city"
                        type="text"
                        maxLength={80}
                        placeholder="City"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="profile-state"
                      className="mb-1.5 block text-xs font-bold text-slate-700"
                    >
                      State
                    </label>
                    <div className="relative">
                      <FiMapPin
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                        size={17}
                      />
                      <input
                        id="profile-state"
                        type="text"
                        maxLength={80}
                        placeholder="State"
                        value={state}
                        onChange={(e) => setState(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="profile-address"
                      className="mb-1.5 block text-xs font-bold text-slate-700"
                    >
                      Street Address
                    </label>
                    <div className="relative">
                      <FiMapPin
                        className="absolute left-3.5 top-3.5 text-slate-400"
                        size={17}
                      />
                      <textarea
                        id="profile-address"
                        rows={3}
                        maxLength={300}
                        placeholder="House number, street, landmark..."
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex justify-end border-t border-slate-100 pt-5">
                  <button
                    type="submit"
                    disabled={loading || !name.trim()}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-6 py-3 text-sm font-bold text-white transition hover:bg-slate-800 disabled:opacity-60 sm:w-auto"
                  >
                    <FiSave size={16} />
                    {loading ? "Saving..." : "Save Profile"}
                  </button>
                </div>
              </form>
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}
