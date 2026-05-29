"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAppStore } from "@/lib/store";
import { apiFetch } from "@/lib/api";
import { Utensils, CheckCircle2, ArrowRight, Loader2, AlertCircle } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const user = useAppStore((state) => state.user);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [step, setStep] = useState<1 | 2>(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const warungConfig = useAppStore((state) => state.warungConfig);

  useEffect(() => { if (user) router.push("/"); }, [user, router]);

  const handleRequestOTP = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return setError("Email harus diisi");
    setLoading(true); setError(""); setSuccessMsg("");
    try {
      const res = await apiFetch("requestOTP", { email, password });
      if (res.success) { setSuccessMsg(res.message); setStep(2); }
      else setError(res.message);
    } catch { setError("Gagal terhubung ke server"); }
    finally { setLoading(false); }
  };

  const handleVerifyOTP = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otp || otp.length < 6) return setError("Masukkan 6 digit OTP");
    setLoading(true); setError("");
    try {
      const res = await apiFetch("verifyOTP", { email, otp });
      if (res.success) { 
        await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ user: res.user })
        });
        useAppStore.getState().setUser(res.user); 
        router.push("/"); 
      }
      else setError(res.message);
    } catch { setError("Gagal terhubung ke server"); }
    finally { setLoading(false); }
  };

  if (user) return null;

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-900 p-6 font-sans">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          {warungConfig?.logo ? (
            <img src={warungConfig.logo} alt="Logo" className="h-16 w-16 object-contain rounded-2xl border border-slate-700 bg-slate-800 p-1 mx-auto mb-4" />
          ) : (
            <div className="w-16 h-16 bg-[#EF3924] rounded-2xl flex items-center justify-center text-white shadow-2xl shadow-[#EF3924]/30 mx-auto mb-4 rotate-3 hover:rotate-0 transition-transform">
              <Utensils className="w-8 h-8" />
            </div>
          )}
          <h1 className="text-2xl font-black tracking-tighter text-white">
            {warungConfig?.name ? warungConfig.name : (
              <>WNB <span className="text-[#EF3924]">Kasir</span></>
            )}
          </h1>
          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] mt-1">Point of Sales System</p>
        </div>

        <div className="bg-white rounded-2xl p-6 sm:p-8 shadow-2xl">
          {error && (
            <div className="mb-4 p-3 bg-red-50 text-red-600 rounded-xl flex items-start gap-2 text-xs font-semibold">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" /><p>{error}</p>
            </div>
          )}
          {successMsg && (
            <div className="mb-4 p-3 bg-green-50 text-green-600 rounded-xl flex items-start gap-2 text-xs font-semibold">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" /><p>{successMsg}</p>
            </div>
          )}

          {step === 1 ? (
            <form onSubmit={handleRequestOTP} className="space-y-4">
              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1.5 block">Email Kasir</label>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="kasir@wnbkasir.com" required
                  className="w-full bg-slate-50 rounded-xl px-4 py-3 font-bold text-sm text-slate-700 placeholder:text-slate-300 border-2 border-transparent focus:border-[#EF3924] focus:bg-white focus:outline-none transition-all" />
              </div>
              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1.5 block">Password</label>
                <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" required
                  className="w-full bg-slate-50 rounded-xl px-4 py-3 font-bold text-sm text-slate-700 placeholder:text-slate-300 border-2 border-transparent focus:border-[#EF3924] focus:bg-white focus:outline-none transition-all" />
              </div>
              <button type="submit" disabled={loading}
                className="w-full bg-[#EF3924] text-white rounded-xl py-3.5 font-black uppercase tracking-widest shadow-xl shadow-[#EF3924]/30 hover:brightness-110 transition-all disabled:opacity-50 flex items-center justify-center gap-2 text-sm">
                {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <><span>Minta OTP</span><ArrowRight className="w-4 h-4" /></>}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOTP} className="space-y-4">
              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1.5 block">6 Digit OTP</label>
                <input type="text" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))} placeholder="• • • • • •" required
                  className="w-full bg-slate-50 rounded-xl px-4 py-3.5 font-black text-xl tracking-[0.4em] text-center text-slate-700 border-2 border-transparent focus:border-[#EF3924] focus:bg-white focus:outline-none transition-all" />
                <button type="button" onClick={() => { setStep(1); setOtp(""); setError(""); setSuccessMsg(""); }}
                  className="mt-2 text-[10px] font-bold text-slate-400 hover:text-slate-600 w-full text-center">Ganti Email</button>
              </div>
              <button type="submit" disabled={loading || otp.length < 6}
                className="w-full bg-[#EF3924] text-white rounded-xl py-3.5 font-black uppercase tracking-widest shadow-xl shadow-[#EF3924]/30 hover:brightness-110 transition-all disabled:opacity-50 flex items-center justify-center gap-2 text-sm">
                {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : "Verifikasi Masuk"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
