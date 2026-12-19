import { useMemo, useState } from "react";
import { Outlet } from "react-router-dom";
import AdminSidebar from "../components/AdminSidebar";
import AdminNavbar from "../components/AdminNavbar";
import { AdminSearchContext } from "../context/contexts";

export default function AdminLayout() {
  const [open, setOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [period, setPeriod] = useState("month");

  const contextValue = useMemo(
    () => ({ searchQuery, setSearchQuery, period, setPeriod }),
    [searchQuery, period]
  );

  return (
    <AdminSearchContext.Provider value={contextValue}>
      <div
        id="admin-panel"
        className="min-h-screen bg-[#0B0D0C] text-[#F3F5F4] relative overflow-x-clip"
      >
        {/* Subtle emerald ambient radial glow matching reference depth */}
        <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
          <div className="absolute -top-40 left-1/3 h-96 w-96 rounded-full bg-emerald-500/[0.045] blur-[120px]" />
          <div className="absolute top-1/2 -right-32 h-80 w-80 rounded-full bg-teal-400/[0.03] blur-[110px]" />
        </div>

        <AdminSidebar open={open} setOpen={setOpen} />

        <div className="relative z-10 min-h-screen lg:pl-64 flex flex-col">
          <AdminNavbar setOpen={setOpen} />

          <main className="flex-1 p-4 sm:p-6 lg:px-7 lg:py-6 max-w-[1600px] w-full mx-auto">
            <Outlet />
          </main>
        </div>
      </div>
    </AdminSearchContext.Provider>
  );
}
