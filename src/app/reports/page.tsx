"use client";

import { useEffect, useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { apiFetch } from "@/lib/api";
import { Loader2, TrendingUp, Printer, Banknote, CreditCard, AlertTriangle, Clock } from "lucide-react";

export default function ReportsPage() {
  const [sales, setSales] = useState<any[]>([]);
  const [shifts, setShifts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { fetchReports(); }, []);

  const fetchReports = async () => {
    try {
      const res = await apiFetch("getReports");
      if (res.success) {
        // Process Sales
        if (res.data.sales?.length > 1) {
          const headers = res.data.sales[0];
          const data = res.data.sales.slice(1).map((row: any) => {
            const obj: any = {};
            headers.forEach((h: string, i: number) => obj[h] = row[i]);
            return obj;
          });
          setSales(data.reverse());
        }
        // Process Shifts
        if (res.data.shifts?.length > 1) {
          const headers = res.data.shifts[0];
          const data = res.data.shifts.slice(1).map((row: any) => {
            const obj: any = {};
            headers.forEach((h: string, i: number) => obj[h] = row[i]);
            return obj;
          });
          setShifts(data.filter((s: any) => s["Status"] === "CLOSED").reverse());
        }
      }
    } catch (e) {
      console.error("Gagal memuat laporan");
    } finally {
      setLoading(false);
    }
  };

  // Compute summary stats for TODAY
  const today = new Date().toLocaleDateString("id-ID");
  const todaySales = sales.filter(s => {
    try { return new Date(s["Timestamp"]).toLocaleDateString("id-ID") === today; } catch { return false; }
  });
  const todayOmzet = todaySales.filter(s => s["Status"] !== "VOID").reduce((sum, s) => sum + Number(s["Total Bayar"] || 0), 0);
  const todayTunai = todaySales.filter(s => s["Status"] !== "VOID" && s["Metode"] === "Cash").reduce((sum, s) => sum + Number(s["Total Bayar"] || 0), 0);
  const todayQris = todaySales.filter(s => s["Status"] !== "VOID" && s["Metode"] === "QRIS").reduce((sum, s) => sum + Number(s["Total Bayar"] || 0), 0);
  const todayVoid = todaySales.filter(s => s["Status"] === "VOID").length;

  const formatRp = (n: number) => `Rp ${n.toLocaleString("id-ID")}`;

  const handleReprint = async (idTrx: string) => {
    try {
      const res = await apiFetch("getTransaction", { idTrx });
      if (res.success && res.data) {
        const textToPrint = `WNB KASIR - CETAK ULANG\n-----------------------\nID: ${idTrx}\nKasir: ${res.data["Kasir"]}\nWaktu: ${res.data["Timestamp"]}\n-----------------------\n${res.data.cartItems?.map((item: any) => `${item.name} x${item.qty}`).join("\n")}\n-----------------------\nTotal: ${formatRp(Number(res.data["Total Bayar"]))}\nTerima Kasih!`;
        window.location.href = `intent:${encodeURI(textToPrint)}#Intent;scheme=rawbt;package=ru.a402d.rawbtprinter;end;`;
      } else {
        alert("Gagal mengambil data transaksi.");
      }
    } catch { alert("Error memuat transaksi."); }
  };

  const statCards = [
    { label: "Omzet Hari Ini", value: formatRp(todayOmzet), icon: TrendingUp, color: "emerald", bg: "bg-emerald-500" },
    { label: "Total Tunai", value: formatRp(todayTunai), icon: Banknote, color: "blue", bg: "bg-blue-500" },
    { label: "Total QRIS", value: formatRp(todayQris), icon: CreditCard, color: "purple", bg: "bg-purple-500" },
    { label: "Total Void", value: `${todayVoid} Transaksi`, icon: AlertTriangle, color: "red", bg: "bg-red-400" },
  ];

  return (
    <DashboardLayout>
      <div className="p-8 w-full h-full overflow-y-auto">
        <h1 className="text-2xl font-black text-slate-800 flex items-center gap-3 mb-6">
          <TrendingUp className="w-6 h-6 text-emerald-500" />
          Laporan Penjualan
        </h1>

        {loading ? (
          <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-emerald-500" /></div>
        ) : (
          <div className="space-y-8">
            {/* 4 Summary Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {statCards.map((card) => (
                <div key={card.label} className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5 flex items-center gap-4">
                  <div className={`w-12 h-12 ${card.bg} rounded-2xl flex items-center justify-center shadow-lg shrink-0`}>
                    <card.icon className="w-6 h-6 text-white" />
                  </div>
                  <div className="overflow-hidden">
                    <p className="text-xs font-black text-slate-400 uppercase tracking-wider truncate">{card.label}</p>
                    <p className="text-lg font-black text-slate-800 truncate">{card.value}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Riwayat Transaksi */}
            <div>
              <h2 className="text-lg font-black text-slate-700 mb-3 flex items-center gap-2">
                <Clock className="w-5 h-5 text-slate-400" /> Riwayat Transaksi
              </h2>
              <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider font-black">
                    <tr>
                      <th className="px-5 py-4">Waktu</th>
                      <th className="px-5 py-4">ID Transaksi</th>
                      <th className="px-5 py-4">Kasir</th>
                      <th className="px-5 py-4">Metode</th>
                      <th className="px-5 py-4">Total</th>
                      <th className="px-5 py-4">Status</th>
                      <th className="px-5 py-4 text-right">Cetak</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium text-slate-600">
                    {sales.map((s, i) => (
                      <tr key={i} className="hover:bg-slate-50 transition-colors">
                        <td className="px-5 py-3 text-xs">{s["Timestamp"]}</td>
                        <td className="px-5 py-3 text-emerald-600 font-bold text-xs">{s["ID Transaksi"]}</td>
                        <td className="px-5 py-3 text-xs">{s["Kasir"]}</td>
                        <td className="px-5 py-3">
                          <span className={`px-2 py-1 rounded-md text-[10px] font-bold ${s["Metode"] === "Cash" ? "bg-emerald-100 text-emerald-600" : "bg-purple-100 text-purple-600"}`}>
                            {s["Metode"]}
                          </span>
                        </td>
                        <td className="px-5 py-3 font-bold">{formatRp(Number(s["Total Bayar"]))}</td>
                        <td className="px-5 py-3">
                          <span className={`px-2 py-1 rounded-md text-[10px] font-bold ${s["Status"] === "VOID" ? "bg-red-100 text-red-600" : "bg-emerald-100 text-emerald-600"}`}>
                            {s["Status"] || "ACTIVE"}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-right">
                          <button onClick={() => handleReprint(s["ID Transaksi"])}
                            className="text-blue-500 bg-blue-50 p-2 rounded-lg hover:bg-blue-100 transition-colors">
                            <Printer className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                    {sales.length === 0 && (
                      <tr><td colSpan={7} className="px-6 py-10 text-center text-slate-400">Belum ada transaksi.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Riwayat Shift */}
            <div>
              <h2 className="text-lg font-black text-slate-700 mb-3 flex items-center gap-2">
                <Clock className="w-5 h-5 text-slate-400" /> Riwayat Tutup Shift
              </h2>
              <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider font-black">
                    <tr>
                      <th className="px-5 py-4">Kasir</th>
                      <th className="px-5 py-4">Buka</th>
                      <th className="px-5 py-4">Tutup</th>
                      <th className="px-5 py-4">Modal Awal</th>
                      <th className="px-5 py-4">Tunai</th>
                      <th className="px-5 py-4">QRIS</th>
                      <th className="px-5 py-4">Uang Fisik</th>
                      <th className="px-5 py-4">Void</th>
                      <th className="px-5 py-4">Selisih</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium text-slate-600">
                    {shifts.map((s, i) => {
                      const selisih = Number(s["Selisih"] || 0);
                      return (
                        <tr key={i} className="hover:bg-slate-50 transition-colors">
                          <td className="px-5 py-3 font-bold text-slate-800 text-xs">{s["Kasir"]}</td>
                          <td className="px-5 py-3 text-xs">{s["Waktu Buka"]}</td>
                          <td className="px-5 py-3 text-xs">{s["Waktu Tutup"]}</td>
                          <td className="px-5 py-3 text-xs">{formatRp(Number(s["Modal Awal"]))}</td>
                          <td className="px-5 py-3 text-xs text-emerald-600 font-bold">{formatRp(Number(s["Total Tunai"]))}</td>
                          <td className="px-5 py-3 text-xs text-purple-600 font-bold">{formatRp(Number(s["Total QRIS"]))}</td>
                          <td className="px-5 py-3 text-xs">{formatRp(Number(s["Uang Fisik"]))}</td>
                          <td className="px-5 py-3 text-xs">
                            <span className="text-red-500 font-bold">{s["Void Count"] || 0}x</span>
                          </td>
                          <td className="px-5 py-3 text-xs">
                            <span className={`font-black ${selisih >= 0 ? "text-emerald-600" : "text-red-500"}`}>
                              {selisih >= 0 ? "+" : ""}{formatRp(selisih)}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                    {shifts.length === 0 && (
                      <tr><td colSpan={9} className="px-6 py-10 text-center text-slate-400">Belum ada shift yang ditutup.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
