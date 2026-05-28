"use client";

import { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAppStore } from "@/lib/store";
import { ShoppingCart, FileText, Settings, Package, LogOut, Utensils } from "lucide-react";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const user = useAppStore((state) => state.user);
  const logout = useAppStore((state) => state.logout);
  const warungConfig = useAppStore((state) => state.warungConfig);

  const navItems = [
    { label: "Point of Sales", href: "/", icon: ShoppingCart },
    { label: "Laporan", href: "/reports", icon: FileText },
    { label: "Menu Editor", href: "/products", icon: Package },
    { label: "Pengaturan", href: "/settings", icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex overflow-hidden font-sans">
      {/* Sidebar */}
      <aside className="w-64 bg-white border-r border-slate-100 flex-col hidden md:flex shrink-0">
        <div className="h-20 flex items-center px-6 border-b border-slate-50">
          {warungConfig?.logo ? (
            <img
              src={warungConfig.logo}
              alt={warungConfig.name || "Logo"}
              className="h-10 w-10 object-contain rounded-xl mr-3 border border-slate-100"
            />
          ) : (
            <div className="w-8 h-8 bg-emerald-500 rounded-xl flex items-center justify-center text-white mr-3 shadow-md shadow-emerald-500/20">
              <Utensils className="w-4 h-4" />
            </div>
          )}
          <span className="font-black text-xl text-slate-800 tracking-tight truncate">
            {warungConfig?.name ? (
              <span>{warungConfig.name.split(" ")[0]} <span className="text-emerald-500">{warungConfig.name.split(" ").slice(1).join(" ") || "POS"}</span></span>
            ) : (
              <>WNB <span className="text-emerald-500">POS</span></>
            )}
          </span>
        </div>
        
        <div className="flex-1 overflow-y-auto py-6 px-4 space-y-2">
          {navItems.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link key={item.href} href={item.href}>
                <div className={`flex items-center px-4 py-3.5 rounded-2xl font-bold text-sm transition-all ${
                  isActive 
                    ? "bg-slate-900 text-white shadow-lg shadow-slate-900/10" 
                    : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                }`}>
                  <item.icon className={`w-5 h-5 mr-3 ${isActive ? "text-emerald-400" : "text-slate-400"}`} />
                  {item.label}
                </div>
              </Link>
            )
          })}
        </div>

        <div className="p-4 border-t border-slate-50">
          <div className="bg-slate-50 rounded-2xl p-4 flex items-center justify-between">
            <div className="overflow-hidden">
              <p className="text-xs font-black text-slate-800 truncate">{user?.nama || "Kasir"}</p>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{user?.role || "Staff"}</p>
            </div>
            <button 
              onClick={() => logout()}
              className="w-8 h-8 bg-white text-red-500 rounded-full flex items-center justify-center shadow-sm border border-slate-100 hover:bg-red-50 hover:scale-110 transition-all shrink-0"
              title="Logout"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex h-screen overflow-hidden bg-slate-50/50">
        {children}
      </main>
    </div>
  );
}
