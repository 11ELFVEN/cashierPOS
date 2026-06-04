"use client";

import { ReactNode, useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAppStore } from "@/lib/store";
import { ShoppingCart, FileText, Settings, Package, LogOut, Utensils, Menu, X, BarChart3, WifiOff, Banknote } from "lucide-react";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const user = useAppStore((s) => s.user);
  const logout = useAppStore((s) => s.logout);
  const warungConfig = useAppStore((s) => s.warungConfig);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const navItems = [
    { label: "Point of Sales", href: "/", icon: ShoppingCart },
    { label: "Laporan", href: "/reports", icon: FileText },
    { label: "Menu Editor", href: "/products", icon: Package },
  ];
  if (user?.role === "Admin") {
    navItems.splice(1, 0, { label: "Dashboard", href: "/dashboard", icon: BarChart3 });
    navItems.splice(3, 0, { label: "Pengeluaran Kas", href: "/expenses", icon: Banknote });
  }
  navItems.push({ label: "Pengaturan", href: "/settings", icon: Settings });

  const [isOffline, setIsOffline] = useState(!navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  const SidebarContent = () => (
    <>
      <div className="h-16 flex items-center px-5 border-b border-slate-700/50 shrink-0">
        {warungConfig?.logo ? (
          <img src={warungConfig.logo} alt="Logo" className="h-9 w-9 object-contain rounded-xl mr-3 border border-slate-600" />
        ) : (
          <div className="w-8 h-8 bg-[#EF3924] rounded-xl flex items-center justify-center text-white mr-3 shadow-md">
            <Utensils className="w-4 h-4" />
          </div>
        )}
        <span className="font-black text-lg text-white tracking-tight truncate">
          {warungConfig?.name ? warungConfig.name : (
            <>WNB <span className="text-[#EF3924]">Kasir</span></>
          )}
        </span>
      </div>
      <div className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
        {navItems.map((item) => {
          const isActive = pathname === item.href;
          return (
            <Link key={item.href} href={item.href} onClick={() => setSidebarOpen(false)}>
              <div className={`flex items-center px-4 py-3 rounded-xl font-bold text-sm transition-all ${
                isActive ? "bg-[#EF3924] text-white shadow-lg shadow-[#EF3924]/30" : "text-slate-400 hover:bg-slate-700/50 hover:text-white"
              }`}>
                <item.icon className={`w-5 h-5 mr-3 ${isActive ? "text-white" : "text-slate-500"}`} />
                {item.label}
              </div>
            </Link>
          );
        })}
      </div>
      <div className="p-3 border-t border-slate-700/50 shrink-0">
        <div className="bg-slate-700/50 rounded-xl p-3 flex items-center justify-between">
          <div className="overflow-hidden">
            <p className="text-xs font-black text-white truncate">{user?.nama || "Kasir"}</p>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{user?.role || "Staff"}</p>
          </div>
          <button onClick={async () => { await fetch("/api/auth/logout", { method: "POST" }); logout(); }}
            className="w-8 h-8 bg-slate-600 text-red-400 rounded-full flex items-center justify-center hover:bg-red-500/20 hover:text-red-300 transition-all shrink-0" title="Logout">
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-slate-100 flex overflow-hidden font-sans">
      {/* Mobile Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar - Mobile/Tablet: slide over | Desktop: always visible */}
      <aside className={`fixed lg:static inset-y-0 left-0 z-50 w-60 bg-slate-800 flex flex-col transition-transform duration-300 lg:translate-x-0 ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}`}>
        <button onClick={() => setSidebarOpen(false)} className="absolute top-4 right-3 text-slate-400 hover:text-white lg:hidden">
          <X className="w-5 h-5" />
        </button>
        <SidebarContent />
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col h-screen overflow-hidden bg-slate-50 relative">
        {/* Offline Banner */}
        {isOffline && (
          <div className="bg-red-500 text-white text-[10px] sm:text-xs font-bold py-1.5 px-4 flex items-center justify-center gap-2 z-50">
            <WifiOff className="w-3.5 h-3.5" />
            <span>Koneksi terputus. Anda dalam Mode Offline. Transaksi akan disimpan otomatis.</span>
          </div>
        )}
        
        {/* Mobile Header */}
        <div className="lg:hidden h-14 bg-white border-b border-slate-200 flex items-center justify-between px-4 shrink-0">
          <button onClick={() => setSidebarOpen(true)} className="text-slate-600 mr-3">
            <Menu className="w-6 h-6" />
          </button>
          <span className="font-black text-slate-800">
            {warungConfig?.name ? warungConfig.name : (
              <>WNB <span className="text-[#EF3924]">Kasir</span></>
            )}
          </span>
        </div>
        <main className="flex-1 flex overflow-hidden">
          {children}
        </main>
      </div>
    </div>
  );
}
