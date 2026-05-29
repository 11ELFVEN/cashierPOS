"use client";

import { useEffect, useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { apiFetch } from "@/lib/api";
import { swalHtml, swalError } from "@/lib/utils";
import Swal from "sweetalert2";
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
        if (res.data.sales?.length > 1) {
          const h = res.data.sales[0];
          const d = res.data.sales.slice(1).map((row: any) => { const o: any = {}; h.forEach((k: string, i: number) => o[k] = row[i]); return o; });
          setSales(d.reverse());
        }
        if (res.data.shifts?.length > 1) {
          const h = res.data.shifts[0];
          const d = res.data.shifts.slice(1).map((row: any) => { const o: any = {}; h.forEach((k: string, i: number) => o[k] = row[i]); return o; });
          setShifts(d.filter((s: any) => s["Status"] === "CLOSED").reverse());
        }
      }
    } catch { console.error("Gagal memuat laporan"); }
    finally { setLoading(false); }
  };

  const today = new Date().toLocaleDateString("id-ID");
  const todaySales = sales.filter(s => { try { return new Date(s["Timestamp"]).toLocaleDateString("id-ID") === today; } catch { return false; } });
  const todayOmzet = todaySales.filter(s => s["Status"] !== "VOID").reduce((sum, s) => sum + Number(s["Total Bayar"] || 0), 0);
  const todayTunai = todaySales.filter(s => s["Status"] !== "VOID" && s["Metode"] === "Cash").reduce((sum, s) => sum + Number(s["Total Bayar"] || 0), 0);
  const todayQris = todaySales.filter(s => s["Status"] !== "VOID" && s["Metode"] === "QRIS").reduce((sum, s) => sum + Number(s["Total Bayar"] || 0), 0);
  const todayVoid = todaySales.filter(s => s["Status"] === "VOID").length;
  const fRp = (n: number) => `Rp ${n.toLocaleString("id-ID")}`;

  const formatTime = (ts: string) => {
    try {
      const d = new Date(ts);
      return d.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" }) + " " + d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
    } catch { return ts; }
  };

  const parseItems = (itemStr: string): string[] => {
    if (!itemStr) return [];
    return itemStr.split(",").map(s => s.trim()).filter(Boolean);
  };

  const showItemsPopup = (idTrx: string, itemStr: string) => {
    const items = parseItems(itemStr);
    const html = `<ul style="text-align:left;list-style:none;padding:0">${items.map((it, i) => `<li style="padding:6px 0;border-bottom:1px solid #f1f5f9;font-size:13px">${i + 1}. ${it}</li>`).join("")}</ul>`;
    swalHtml(`Menu - ${idTrx}`, html);
  };

  const handleReprint = async (idTrx: string) => {
    try {
      const res = await apiFetch("getTransaction", { idTrx });
      if (res.success && res.data) {
        const t = `WNB KASIR\n${idTrx}\nKasir: ${res.data["Kasir"]}\n${res.data["Timestamp"]}\n${res.data.cartItems?.map((i: any) => `${i.name} x${i.qty}`).join("\n")}\nTotal: ${fRp(Number(res.data["Total Bayar"]))}\nTerima Kasih!`;
        
        const previewHtml = `
          <div style="background:#f8fafc; padding:15px; border-radius:12px; margin-bottom:10px;">
            <div style="background:#fff; padding:15px; border:1px dashed #cbd5e1; border-radius:8px; font-family:monospace; font-size:12px; color:#334155; line-height:1.4;">
              <div style="text-align:center; margin-bottom:10px;">
                <b style="font-size:14px; color:#0f172a;">WNB KASIR</b><br/>
                ${res.data["Timestamp"]}<br/>
                Kasir: ${res.data["Kasir"]}<br/>
                ${idTrx}
              </div>
              <div style="border-top:1px dashed #cbd5e1; border-bottom:1px dashed #cbd5e1; padding:8px 0; margin:8px 0; text-align:left;">
                ${res.data.cartItems?.map((i: any) => `<div style="display:flex; justify-content:space-between;"><span>${i.name} x${i.qty}</span></div>`).join("") || "<i>-</i>"}
              </div>
              <div style="text-align:right;">
                Total: <b>${fRp(Number(res.data["Total Bayar"]))}</b><br/>
                Bayar (${res.data["Metode"] || "Tunai"}): ${fRp(Number(res.data["Uang Diterima"] || res.data["Total Bayar"]))}<br/>
                Kembali: ${fRp(Number(res.data["Kembalian"] || 0))}
              </div>
              <div style="text-align:center; margin-top:10px;">Terima Kasih!</div>
            </div>
          </div>
        `;

        const result = await Swal.fire({
          title: "Struk Siap Dicetak",
          html: previewHtml,
          showCancelButton: true,
          confirmButtonColor: "#EF3924",
          cancelButtonColor: "#94a3b8",
          confirmButtonText: "Buka Printer (RawBT)",
          cancelButtonText: "Batal"
        });
        if (result.isConfirmed) {
          window.location.href = `intent:${encodeURI(t)}#Intent;scheme=rawbt;package=ru.a402d.rawbtprinter;end;`;
        }
      } else {
        swalError("Gagal", "Data transaksi tidak ditemukan");
      }
    } catch {
      swalError("Error", "Gagal mengambil data untuk dicetak");
    }
  };

  const cards = [
    { label: "Omzet Hari Ini", value: fRp(todayOmzet), icon: TrendingUp, bg: "bg-[#EF3924]" },
    { label: "Total Tunai", value: fRp(todayTunai), icon: Banknote, bg: "bg-blue-500" },
    { label: "Total QRIS", value: fRp(todayQris), icon: CreditCard, bg: "bg-purple-500" },
    { label: "Total Void", value: `${todayVoid} Transaksi`, icon: AlertTriangle, bg: "bg-slate-400" },
  ];

  return (
    <DashboardLayout>
      <div className="p-4 lg:p-8 w-full h-full overflow-y-auto">
        <h1 className="text-xl lg:text-2xl font-black text-slate-800 flex items-center gap-2 mb-5">
          <TrendingUp className="w-5 h-5 text-[#EF3924]" /> Laporan Penjualan
        </h1>

        {loading ? <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-[#EF3924]" /></div> : (
          <div className="space-y-6">
            {/* Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {cards.map(c => (
                <div key={c.label} className="bg-white rounded-xl shadow-sm border border-slate-100 p-4 flex items-center gap-3">
                  <div className={`w-10 h-10 ${c.bg} rounded-xl flex items-center justify-center shadow-lg shrink-0`}><c.icon className="w-5 h-5 text-white" /></div>
                  <div className="overflow-hidden"><p className="text-[10px] font-black text-slate-400 uppercase tracking-wider truncate">{c.label}</p><p className="text-sm lg:text-base font-black text-slate-800 truncate">{c.value}</p></div>
                </div>
              ))}
            </div>

            {/* Riwayat Transaksi */}
            <div>
              <h2 className="text-base font-black text-slate-700 mb-3 flex items-center gap-2"><Clock className="w-4 h-4 text-slate-400" /> Riwayat Transaksi</h2>
              <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 uppercase text-[9px] tracking-wider font-black">
                    <tr>
                      <th className="px-3 py-3">Waktu</th>
                      <th className="px-3 py-3">ID</th>
                      <th className="px-3 py-3">Kasir</th>
                      <th className="px-3 py-3">Menu</th>
                      <th className="px-3 py-3">Metode</th>
                      <th className="px-3 py-3">Diskon Item</th>
                      <th className="px-3 py-3">Diskon Global</th>
                      <th className="px-3 py-3">Total</th>
                      <th className="px-3 py-3">Status</th>
                      <th className="px-3 py-3 text-right">Cetak</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50 font-medium text-slate-600">
                    {sales.map((s, i) => {
                      const items = parseItems(s["Item Terjual"]);
                      const firstItem = items[0] || "-";
                      const moreCount = items.length - 1;
                      return (
                        <tr key={i} className="hover:bg-slate-50 transition-colors">
                          <td className="px-3 py-2.5 whitespace-nowrap">{formatTime(s["Timestamp"])}</td>
                          <td className="px-3 py-2.5 text-[#EF3924] font-bold whitespace-nowrap">{s["ID Transaksi"]}</td>
                          <td className="px-3 py-2.5 whitespace-nowrap">{s["Kasir"]}</td>
                          <td className="px-3 py-2.5 max-w-[160px]">
                            <span className="truncate block text-slate-700">{firstItem}</span>
                            {moreCount > 0 && (
                              <button onClick={() => showItemsPopup(s["ID Transaksi"], s["Item Terjual"])}
                                className="text-[9px] font-black text-[#EF3924] bg-[#EF3924]/10 px-1.5 py-0.5 rounded mt-0.5 hover:bg-[#EF3924]/20 transition-colors">
                                +{moreCount} menu lainnya
                              </button>
                            )}
                          </td>
                          <td className="px-3 py-2.5">
                            <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${s["Metode"] === "Cash" ? "bg-green-100 text-green-600" : "bg-purple-100 text-purple-600"}`}>{s["Metode"]}</span>
                          </td>
                          <td className="px-3 py-2.5 text-amber-500 font-bold">{Number(s["Diskon_Item"] || 0) > 0 ? fRp(Number(s["Diskon_Item"])) : "-"}</td>
                          <td className="px-3 py-2.5 text-amber-500 font-bold">{Number(s["Diskon_Global"] || 0) > 0 ? fRp(Number(s["Diskon_Global"])) : "-"}</td>
                          <td className="px-3 py-2.5 font-bold whitespace-nowrap">{fRp(Number(s["Total Bayar"]))}</td>
                          <td className="px-3 py-2.5">
                            <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${s["Status"] === "VOID" ? "bg-red-100 text-red-600" : "bg-green-100 text-green-600"}`}>{s["Status"] || "ACTIVE"}</span>
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <button onClick={() => handleReprint(s["ID Transaksi"])} className="text-blue-500 bg-blue-50 p-1.5 rounded-lg hover:bg-blue-100"><Printer className="w-3.5 h-3.5" /></button>
                          </td>
                        </tr>
                      );
                    })}
                    {sales.length === 0 && <tr><td colSpan={10} className="px-4 py-8 text-center text-slate-400 text-sm">Belum ada transaksi.</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Riwayat Shift */}
            <div>
              <h2 className="text-base font-black text-slate-700 mb-3 flex items-center gap-2"><Clock className="w-4 h-4 text-slate-400" /> Riwayat Tutup Shift</h2>
              <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 uppercase text-[9px] tracking-wider font-black">
                    <tr>
                      <th className="px-3 py-3">Kasir</th><th className="px-3 py-3">Buka</th><th className="px-3 py-3">Tutup</th>
                      <th className="px-3 py-3">Modal</th><th className="px-3 py-3">Tunai</th><th className="px-3 py-3">QRIS</th>
                      <th className="px-3 py-3">Uang Fisik</th><th className="px-3 py-3">Void</th><th className="px-3 py-3">Selisih</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50 font-medium text-slate-600">
                    {shifts.map((s, i) => {
                      const sel = Number(s["Selisih"] || 0);
                      return (
                        <tr key={i} className="hover:bg-slate-50">
                          <td className="px-3 py-2.5 font-bold text-slate-800">{s["Kasir"]}</td>
                          <td className="px-3 py-2.5 whitespace-nowrap">{formatTime(s["Waktu Buka"])}</td>
                          <td className="px-3 py-2.5 whitespace-nowrap">{formatTime(s["Waktu Tutup"])}</td>
                          <td className="px-3 py-2.5">{fRp(Number(s["Modal Awal"]))}</td>
                          <td className="px-3 py-2.5 text-green-600 font-bold">{fRp(Number(s["Total Tunai"]))}</td>
                          <td className="px-3 py-2.5 text-purple-600 font-bold">{fRp(Number(s["Total QRIS"]))}</td>
                          <td className="px-3 py-2.5">{fRp(Number(s["Uang Fisik"]))}</td>
                          <td className="px-3 py-2.5 text-red-500 font-bold">{s["Void Count"] || 0}x</td>
                          <td className="px-3 py-2.5"><span className={`font-black ${sel >= 0 ? "text-green-600" : "text-red-500"}`}>{sel >= 0 ? "+" : ""}{fRp(sel)}</span></td>
                        </tr>
                      );
                    })}
                    {shifts.length === 0 && <tr><td colSpan={9} className="px-4 py-8 text-center text-slate-400 text-sm">Belum ada shift ditutup.</td></tr>}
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
