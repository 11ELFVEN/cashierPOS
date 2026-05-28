"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAppStore } from "@/lib/store";
import { Loader2 } from "lucide-react";

export default function Home() {
  const router = useRouter();
  const user = useAppStore((state) => state.user);
  const [mounted, setMounted] = useState(false);

  // Mencegah hydration mismatch error karena zustand persist (localStorage)
  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (mounted && !user) {
      router.push("/login");
    }
  }, [user, mounted, router]);

  if (!mounted || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="w-8 h-8 animate-spin text-emerald-500" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 p-8 font-sans">
      <div className="max-w-4xl mx-auto bg-white p-8 rounded-3xl shadow-sm border border-slate-100">
        <h1 className="text-3xl font-black text-slate-800">
          Selamat Datang, <span className="text-emerald-500">{user.nama}</span>!
        </h1>
        <p className="text-slate-500 mt-2 font-medium">Role: {user.role}</p>
        
        <div className="mt-8">
          <p className="text-sm text-slate-400 mb-4">
            Ini adalah halaman utama (POS) yang akan kita bangun di tahap selanjutnya.
          </p>
          <button 
            onClick={() => useAppStore.getState().logout()}
            className="px-6 py-3 bg-red-50 text-red-600 hover:bg-red-100 font-bold rounded-xl transition-colors"
          >
            Logout
          </button>
        </div>
      </div>
    </div>
  );
}
