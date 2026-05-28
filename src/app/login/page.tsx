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
  const [step, setStep] = useState<1 | 2>(1); // 1: Input Email, 2: Input OTP
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Redirect jika sudah login dan sesi belum habis
  useEffect(() => {
    if (user) {
      router.push("/");
    }
  }, [user, router]);

  const handleRequestOTP = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return setError("Email harus diisi");
    
    setLoading(true);
    setError("");
    setSuccessMsg("");
    
    try {
      const res = await apiFetch("requestOTP", { email, password });
      if (res.success) {
        setSuccessMsg(res.message);
        setStep(2);
      } else {
        setError(res.message);
      }
    } catch (err) {
      setError("Gagal terhubung ke server");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOTP = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otp || otp.length < 6) return setError("Masukkan 6 digit OTP");

    setLoading(true);
    setError("");
    
    try {
      const res = await apiFetch("verifyOTP", { email, otp });
      if (res.success) {
        useAppStore.getState().setUser(res.user);
        router.push("/");
      } else {
        setError(res.message);
      }
    } catch (err) {
      setError("Gagal terhubung ke server");
    } finally {
      setLoading(false);
    }
  };

  if (user) return null; // Prevent flash of login before redirect

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6 font-sans">
      <div className="w-full max-w-md">
        
        <div className="text-center mb-10">
          <div className="w-20 h-20 bg-emerald-500 rounded-3xl flex items-center justify-center text-white shadow-2xl shadow-emerald-500/30 mx-auto mb-6 rotate-3 hover:rotate-0 transition-transform">
            <Utensils className="w-10 h-10" />
          </div>
          <h1 className="text-3xl font-black tracking-tighter text-slate-900">
            WNB <span className="text-emerald-500">POS</span>
          </h1>
          <p className="text-[11px] text-slate-400 font-bold uppercase tracking-[0.2em] mt-2">
            Management System
          </p>
        </div>

        <div className="bg-white rounded-[2.5rem] p-8 sm:p-10 shadow-2xl shadow-slate-200/50 border border-slate-100">
          
          {error && (
            <div className="mb-6 p-4 bg-red-50 text-red-600 rounded-2xl flex items-start gap-3 text-sm font-semibold animate-in fade-in slide-in-from-top-2">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <p>{error}</p>
            </div>
          )}
          
          {successMsg && (
            <div className="mb-6 p-4 bg-emerald-50 text-emerald-600 rounded-2xl flex items-start gap-3 text-sm font-semibold animate-in fade-in slide-in-from-top-2">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <p>{successMsg}</p>
            </div>
          )}

          {step === 1 ? (
            <form onSubmit={handleRequestOTP} className="space-y-6">
              <div>
                <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider ml-2 mb-2 block">
                  Email Kasir
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="kasir@wnbkasir.com"
                  className="w-full bg-slate-50 rounded-2xl px-5 py-4 font-bold text-slate-700 placeholder:text-slate-300 border-2 border-transparent focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-500/10 transition-all mb-4"
                  required
                />
                
                <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider ml-2 mb-2 block">
                  Password
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-slate-50 rounded-2xl px-5 py-4 font-bold text-slate-700 placeholder:text-slate-300 border-2 border-transparent focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-500/10 transition-all"
                  required
                />
              </div>
              
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-slate-900 text-white rounded-2xl py-4 font-black uppercase tracking-widest shadow-xl shadow-slate-900/20 hover:bg-emerald-500 hover:shadow-emerald-500/30 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 group"
              >
                {loading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <>
                    <span>Minta OTP</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOTP} className="space-y-6 animate-in slide-in-from-right-4">
              <div>
                <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider ml-2 mb-2 block">
                  6 Digit OTP
                </label>
                <input
                  type="text"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                  placeholder="• • • • • •"
                  className="w-full bg-slate-50 rounded-2xl px-5 py-4 font-black text-2xl tracking-[0.5em] text-center text-slate-700 border-2 border-transparent focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-500/10 transition-all"
                  required
                />
                <button
                  type="button"
                  onClick={() => { setStep(1); setOtp(""); setError(""); setSuccessMsg(""); }}
                  className="mt-3 text-[11px] font-bold text-slate-400 hover:text-slate-600 transition-colors w-full text-center"
                >
                  Ganti Email
                </button>
              </div>
              
              <button
                type="submit"
                disabled={loading || otp.length < 6}
                className="w-full bg-emerald-500 text-white rounded-2xl py-4 font-black uppercase tracking-widest shadow-xl shadow-emerald-500/30 hover:bg-emerald-600 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {loading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  "Verifikasi Masuk"
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
