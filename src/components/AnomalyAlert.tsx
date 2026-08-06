"use client";

import { useMemo } from "react";
import { ShieldAlert, AlertTriangle, Info, CheckCircle } from "lucide-react";
import { parseDateStr } from "@/lib/utils";

type SalesReport = unknown[];
type SalesObjectReport = Record<string, unknown>;
type ShiftReport = Record<string, unknown> | unknown[];

interface AnomalyAlertProps {
  salesReports: Array<SalesReport | SalesObjectReport>;
  shiftReports?: ShiftReport[];
}

interface AnomalyItem {
  id: string;
  severity: "high" | "medium" | "low";
  title: string;
  detail: string;
  timestamp?: string;
}

const textAt = (row: unknown[], index: number) => String(row[index] || "");
const numberAt = (row: unknown[], index: number) => Number(row[index] || 0);
const salesText = (row: SalesReport | SalesObjectReport, key: string, index: number) =>
  Array.isArray(row) ? textAt(row, index) : String(row[key] || "");
const salesNumber = (row: SalesReport | SalesObjectReport, key: string, index: number) =>
  Array.isArray(row) ? numberAt(row, index) : Number(row[key] || 0);
const objectText = (source: Record<string, unknown>, keys: string[], fallback = "") => {
  const value = keys.find((key) => source[key] !== undefined);
  return value ? String(source[value] || fallback) : fallback;
};
const objectNumber = (source: Record<string, unknown>, keys: string[]) => {
  const value = keys.find((key) => source[key] !== undefined);
  return value ? Number(source[value] || 0) : 0;
};

export default function AnomalyAlert({ salesReports, shiftReports }: AnomalyAlertProps) {
  const anomalies = useMemo(() => {
    const list: AnomalyItem[] = [];

    // 1. Cek Transaksi di luar jam operasional (06:00 - 23:00)
    (salesReports || []).forEach((r, idx) => {
      if (salesText(r, "Status", 11) === "VOID") return;
      try {
        const timeStr = salesText(r, "Timestamp", 0);
        const dateObj = parseDateStr(timeStr);
        if (!isNaN(dateObj.getTime())) {
          const hour = dateObj.getHours();
          if (hour < 6 || hour >= 23) {
            list.push({
              id: `off-hour-${idx}`,
              severity: "medium",
              title: "Transaksi di Luar Jam Operasional",
              detail: `Transaksi #${salesText(r, "ID Transaksi", 1) || idx} senilai Rp ${salesNumber(r, "Total Bayar", 5).toLocaleString("id-ID")} dicatat pada pukul ${hour.toString().padStart(2, '0')}:${dateObj.getMinutes().toString().padStart(2, '0')}.`,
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
        const shiftObj = isObj ? s as Record<string, unknown> : {};
        const shiftRow = Array.isArray(s) ? s : [];
        
        const shiftId = isObj ? objectText(shiftObj, ["Shift_ID", "ID Shift", "shiftId"], `SHF-${idx}`) : (textAt(shiftRow, 0) || `SHF-${idx}`);
        const kasir = isObj ? objectText(shiftObj, ["Kasir", "Nama Kasir", "kasir"], "Kasir") : (textAt(shiftRow, 1) || "Kasir");
        
        const selisih = isObj 
          ? objectNumber(shiftObj, ["Selisih", "Selisih Kas", "selisih"]) 
          : numberAt(shiftRow, 8);
          
        const voidCount = isObj 
          ? objectNumber(shiftObj, ["Void Count", "Jumlah Void", "voidCount"]) 
          : numberAt(shiftRow, 10);
          
        const voidTotal = isObj 
          ? objectNumber(shiftObj, ["Void Total", "Total Void", "voidTotal"]) 
          : numberAt(shiftRow, 11);
          
        const pengeluaran = isObj 
          ? objectNumber(shiftObj, ["Total Pengeluaran", "Pengeluaran", "pengeluaran"]) 
          : numberAt(shiftRow, 12);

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

        if (!isNaN(pengeluaran) && pengeluaran > 500000) {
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
