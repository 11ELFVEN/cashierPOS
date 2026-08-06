"use client";

import { useMemo } from "react";
import { ShieldAlert, AlertTriangle, Info, CheckCircle } from "lucide-react";

interface AnomalyAlertProps {
  salesReports: any[];
  shiftReports?: any[];
}

interface AnomalyItem {
  id: string;
  severity: "high" | "medium" | "low";
  title: string;
  detail: string;
  timestamp?: string;
}

export default function AnomalyAlert({ salesReports, shiftReports }: AnomalyAlertProps) {
  const anomalies = useMemo(() => {
    const list: AnomalyItem[] = [];

    if (!salesReports || salesReports.length === 0) return list;

    // 1. Cek Transaksi di luar jam operasional (06:00 - 23:00)
    salesReports.forEach((r, idx) => {
      if (r[11] === "VOID") return;
      try {
        const timeStr = r[0] || "";
        const dateObj = new Date(timeStr);
        if (!isNaN(dateObj.getTime())) {
          const hour = dateObj.getHours();
          if (hour < 6 || hour >= 23) {
            list.push({
              id: `off-hour-${idx}`,
              severity: "medium",
              title: "Transaksi di Luar Jam Operasional",
              detail: `Transaksi #${r[1] || idx} senilai Rp ${Number(r[5] || 0).toLocaleString("id-ID")} dicatat pada pukul ${hour.toString().padStart(2, '0')}:${dateObj.getMinutes().toString().padStart(2, '0')}.`,
              timestamp: timeStr
            });
          }
        }
      } catch {}
    });

    // 2. Cek Log Shift (Void > 5 atau Selisih Kas Minus Besar)
    if (shiftReports && shiftReports.length > 0) {
      shiftReports.forEach((s, idx) => {
        const isObj = typeof s === "object" && !Array.isArray(s);
        
        const shiftId = isObj ? (s.Shift_ID || s["ID Shift"] || s.shiftId || `SHF-${idx}`) : (s[0] || `SHF-${idx}`);
        const kasir = isObj ? (s.Kasir || s["Nama Kasir"] || s.kasir || "Kasir") : (s[1] || "Kasir");
        
        const selisih = isObj 
          ? Number(s.Selisih || s["Selisih Kas"] || s.selisih || 0) 
          : Number(s[7] !== undefined ? s[7] : s[6] || 0);
          
        const voidCount = isObj 
          ? Number(s["Void Count"] || s["Jumlah Void"] || s.voidCount || 0) 
          : Number(s[9] !== undefined ? s[9] : s[8] || 0);
          
        const voidTotal = isObj 
          ? Number(s["Void Total"] || s["Total Void"] || s.voidTotal || 0) 
          : Number(s[10] !== undefined ? s[10] : 0);
          
        const pengeluaran = isObj 
          ? Number(s["Total Pengeluaran"] || s["Pengeluaran"] || s.pengeluaran || 0) 
          : Number(s[11] !== undefined ? s[11] : 0);

        if (!isNaN(voidCount) && voidCount > 5) {
          const safeVoidTotal = isNaN(voidTotal) ? 0 : voidTotal;
          list.push({
            id: `high-void-${idx}`,
            severity: "high",
            title: "Peringatan Void Berlebih",
            detail: `Shift ${shiftId} (${kasir}) mencatat ${voidCount} kali void transaksi senilai Rp ${safeVoidTotal.toLocaleString("id-ID")}.`
          });
        }

        if (!isNaN(selisih) && selisih < -50000) {
          list.push({
            id: `kas-minus-${idx}`,
            severity: "high",
            title: "Selisih Kas Negatif Signifikan",
            detail: `Shift ${shiftId} (${kasir}) mengalami selisih kas minus Rp ${Math.abs(selisih).toLocaleString("id-ID")}.`
          });
        }

        if (!isNaN(pengeluaran) && pengeluaran > 200000) {
          list.push({
            id: `exp-large-${idx}`,
            severity: "medium",
            title: "Pengeluaran Kas Cukup Besar",
            detail: `Shift ${shiftId} (${kasir}) mencatat pengeluaran operasional Rp ${pengeluaran.toLocaleString("id-ID")}.`
          });
        }
      });
    }

    return list.slice(0, 5); // Ambil maksimal 5 teratas
  }, [salesReports, shiftReports]);

  if (anomalies.length === 0) {
    return (
      <div className="bg-emerald-50/70 border border-emerald-200/80 p-3.5 rounded-2xl flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="text-xs font-bold text-emerald-800">
            Sistem Audit: Status Operasional Normal (Tidak Ada Anomali Dideteksi)
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 space-y-3">
      <div className="flex items-center gap-2">
        <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600">
          <ShieldAlert className="w-4 h-4" />
        </div>
        <div>
          <h3 className="text-sm font-black text-slate-800">Monitoring Audit &amp; Anomali</h3>
          <p className="text-[11px] text-slate-400 font-medium">Deteksi otomatis pola transaksi &amp; shift mencurigakan</p>
        </div>
      </div>

      <div className="space-y-2">
        {anomalies.map((item) => (
          <div
            key={item.id}
            className={`p-3 rounded-xl border flex items-start gap-3 ${
              item.severity === "high"
                ? "bg-red-50/60 border-red-200 text-red-900"
                : item.severity === "medium"
                ? "bg-amber-50/60 border-amber-200 text-amber-900"
                : "bg-blue-50/60 border-blue-200 text-blue-900"
            }`}
          >
            {item.severity === "high" ? (
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            ) : item.severity === "medium" ? (
              <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            ) : (
              <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
            )}
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-black">{item.title}</h4>
                <span className="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-white/80 border border-current">
                  {item.severity}
                </span>
              </div>
              <p className="text-[11px] mt-0.5 opacity-90 leading-relaxed">{item.detail}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
