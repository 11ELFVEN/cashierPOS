"use client";

import { useEffect, useState } from "react";
import { Sparkles, TrendingUp, ShoppingBag, Clock, RefreshCw, AlertCircle } from "lucide-react";

interface AIInsight {
  type: "trend" | "combo" | "demand" | "peak";
  title: string;
  detail: string;
}

interface AIInsightsPanelProps {
  salesSummary: any;
}

const CACHE_KEY = "wnb_ai_insights_cache_v1";
const CACHE_EXPIRE_MS = 2 * 60 * 60 * 1000; // 2 jam

export default function AIInsightsPanel({ salesSummary }: AIInsightsPanelProps) {
  const [insights, setInsights] = useState<AIInsight[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [lastUpdated, setLastUpdated] = useState<string>("");

  useEffect(() => {
    if (!salesSummary || salesSummary.totalTransaksi === 0) return;
    loadInsights(false);
  }, [salesSummary]);

  const loadInsights = async (forceRefresh = false) => {
    // 1. Cek Caching di localStorage
    if (!forceRefresh) {
      try {
        const cachedStr = localStorage.getItem(CACHE_KEY);
        if (cachedStr) {
          const cachedData = JSON.parse(cachedStr);
          const now = Date.now();
          if (now - cachedData.timestamp < CACHE_EXPIRE_MS && cachedData.insights?.length > 0) {
            setInsights(cachedData.insights);
            setLastUpdated(new Date(cachedData.timestamp).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }));
            return;
          }
        }
      } catch (e) {
        console.warn("Gagal membaca cache AI insights:", e);
      }
    }

    // 2. Jika tidak ada cache valid, panggil API
    setLoading(true);
    setErrorMsg("");

    try {
      const res = await fetch("/api/ai/insights", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ salesSummary })
      });

      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setInsights(json.data);
        const timestamp = Date.now();
        setLastUpdated(new Date(timestamp).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }));
        localStorage.setItem(CACHE_KEY, JSON.stringify({ timestamp, insights: json.data }));
      } else {
        setErrorMsg(json.message || "Gagal mendapatkan analisis AI.");
      }
    } catch (err: any) {
      setErrorMsg("Tidak dapat terhubung ke layanan AI.");
    } finally {
      setLoading(false);
    }
  };

  const getIcon = (type: string) => {
    switch (type) {
      case "trend": return <TrendingUp className="w-4 h-4 text-emerald-600 shrink-0" />;
      case "combo": return <ShoppingBag className="w-4 h-4 text-blue-600 shrink-0" />;
      case "peak": return <Clock className="w-4 h-4 text-purple-600 shrink-0" />;
      default: return <Sparkles className="w-4 h-4 text-[#EF3924] shrink-0" />;
    }
  };

  const getBadgeStyle = (type: string) => {
    switch (type) {
      case "trend": return "bg-emerald-50 border-emerald-200 text-emerald-700";
      case "combo": return "bg-blue-50 border-blue-200 text-blue-700";
      case "peak": return "bg-purple-50 border-purple-200 text-purple-700";
      default: return "bg-red-50 border-red-200 text-red-700";
    }
  };

  if (!salesSummary || salesSummary.totalTransaksi === 0) return null;

  return (
    <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-[#EF3924]/10 flex items-center justify-center text-[#EF3924]">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-black text-slate-800">Analisis &amp; Rekomendasi Bisnis</h3>
            <p className="text-[11px] text-slate-400 font-medium">Insight otomatis berdasarkan data transaksi Anda</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {lastUpdated && (
            <span className="text-[10px] text-slate-400 font-bold hidden sm:inline">
              Pembaruan: {lastUpdated}
            </span>
          )}
          <button
            onClick={() => loadInsights(true)}
            disabled={loading}
            className="flex items-center gap-1 bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200 px-2.5 py-1 rounded-lg text-xs font-bold transition-all disabled:opacity-50"
            title="Perbarui analisis AI"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">Perbarui</span>
          </button>
        </div>
      </div>

      {loading && (
        <div className="py-8 flex flex-col items-center justify-center text-slate-400 gap-2">
          <RefreshCw className="w-6 h-6 animate-spin text-[#EF3924]" />
          <p className="text-xs font-bold">Menganalisis data penjualan...</p>
        </div>
      )}

      {errorMsg && !loading && (
        <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-center gap-2 text-xs font-bold text-amber-700">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {!loading && !errorMsg && insights.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {insights.map((item, idx) => (
            <div key={idx} className="bg-slate-50/70 border border-slate-100 p-3.5 rounded-xl flex items-start gap-3">
              <div className={`p-2 rounded-lg border ${getBadgeStyle(item.type)}`}>
                {getIcon(item.type)}
              </div>
              <div className="flex-1 min-w-0">
                <h4 className="text-xs font-black text-slate-800 mb-1">{item.title}</h4>
                <p className="text-[11px] text-slate-600 leading-relaxed">{item.detail}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
