"use client";

import { useEffect, useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { apiFetch } from "@/lib/api";
import { useAppStore } from "@/lib/store";
import { swalHtml, swalError, swalSuccess, swalConfirm, parseDateStr } from "@/lib/utils";
import Swal from "sweetalert2";
import { Loader2, TrendingUp, Printer, Banknote, CreditCard, AlertTriangle, Clock, XCircle, Download, Calendar, ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import { buildSalesNarration } from "@/lib/aiFeatures";

export default function ReportsPage() {
  const user = useAppStore(s => s.user);
  const [sales, setSales] = useState<any[]>([]);
  const [shifts, setShifts] = useState<any[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterDate, setFilterDate] = useState("Hari Ini");
  const [customDate, setCustomDate] = useState("");

  const [salesPage, setSalesPage] = useState(1);
  const [shiftsPage, setShiftsPage] = useState(1);
  const [expensesPage, setExpensesPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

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
        if (res.data.expenses?.length > 1) {
          const h = res.data.expenses[0];
          const d = res.data.expenses.slice(1).map((row: any) => { const o: any = {}; h.forEach((k: string, i: number) => o[k] = row[i]); return o; });
          setExpenses(d);
        }
      }
    } catch { console.error("Gagal memuat laporan"); }
    finally { setLoading(false); }
  };

  const today = new Date().toLocaleDateString("id-ID");
  
  const filteredSales = sales.filter(s => {
    try {
      const d = parseDateStr(s["Timestamp"]);
      if (isNaN(d.getTime())) return false;
      const tDate = d.toLocaleDateString("id-ID");
      const todayDate = new Date();
      
      if (filterDate === "Hari Ini") return tDate === today;
      if (filterDate === "Kemarin") {
        const yest = new Date(todayDate);
        yest.setDate(yest.getDate() - 1);
        return tDate === yest.toLocaleDateString("id-ID");
      }
      if (filterDate === "Minggu Ini") {
        const firstDay = new Date(todayDate.setDate(todayDate.getDate() - todayDate.getDay() + 1));
        return d >= firstDay;
      }
      if (filterDate === "Bulan Ini") {
        return d.getMonth() === new Date().getMonth() && d.getFullYear() === new Date().getFullYear();
      }
      if (filterDate === "Pilih Tanggal" && customDate) {
        const cDate = new Date(customDate);
        if (isNaN(cDate.getTime())) return true;
        return d.getFullYear() === cDate.getFullYear() && d.getMonth() === cDate.getMonth() && d.getDate() === cDate.getDate();
      }
      return true; // Semua Waktu
    } catch { return false; }
  });

  const filteredOmzet = filteredSales.filter(s => s["Status"] !== "VOID").reduce((sum, s) => sum + Number(s["Total Bayar"] || 0), 0);
  const filteredTunai = filteredSales.filter(s => s["Status"] !== "VOID" && s["Metode"] === "Cash").reduce((sum, s) => sum + Number(s["Total Bayar"] || 0), 0);
  const filteredQris = filteredSales.filter(s => s["Status"] !== "VOID" && s["Metode"] === "QRIS").reduce((sum, s) => sum + Number(s["Total Bayar"] || 0), 0);
  const filteredVoid = filteredSales.filter(s => s["Status"] === "VOID").length;
  const salesNarration = buildSalesNarration(filteredSales, filterDate);
  
  const exportToExcel = async () => {
    try {
      const wb = new ExcelJS.Workbook();
      const wsNarration = wb.addWorksheet("Ringkasan AI");
      wsNarration.columns = [
        { header: "Periode", key: "period", width: 20 },
        { header: "Narasi", key: "narration", width: 100 },
      ];
      wsNarration.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
      wsNarration.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEF3924" } };
      wsNarration.addRow({ period: filterDate, narration: salesNarration });
      wsNarration.getCell("B2").alignment = { wrapText: true, vertical: "top" };

      const ws = wb.addWorksheet("Laporan Penjualan");
      
      ws.columns = [
        { header: "Waktu", key: "time", width: 20 },
        { header: "ID Transaksi", key: "id", width: 25 },
        { header: "Kasir", key: "kasir", width: 20 },
        { header: "Item Terjual", key: "items", width: 40 },
        { header: "Metode", key: "metode", width: 15 },
        { header: "Diskon Item", key: "discItem", width: 15 },
        { header: "Diskon Global", key: "discGlobal", width: 15 },
        { header: "Total Bayar", key: "total", width: 20 },
        { header: "Status", key: "status", width: 15 },
      ];

      ws.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
      ws.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEF3924" } };

      filteredSales.forEach(s => {
        ws.addRow({
          time: formatTime(s["Timestamp"]),
          id: s["ID Transaksi"],
          kasir: s["Kasir"],
          items: s["Item Terjual"],
          metode: s["Metode"],
          discItem: Number(s["Diskon_Item"] || 0),
          discGlobal: Number(s["Diskon_Global"] || 0),
          total: Number(s["Total Bayar"] || 0),
          status: s["Status"] || "ACTIVE"
        });
      });

      const wsShift = wb.addWorksheet("Laporan Shift");
      wsShift.columns = [
        { header: "Shift ID", key: "id", width: 20 },
        { header: "Kasir", key: "kasir", width: 20 },
        { header: "Waktu Buka", key: "buka", width: 20 },
        { header: "Waktu Tutup", key: "tutup", width: 20 },
        { header: "Modal Awal", key: "modal", width: 15 },
        { header: "Tunai System", key: "tunai", width: 15 },
        { header: "Pengeluaran", key: "keluar", width: 15 },
        { header: "Tunai Fisik", key: "fisik", width: 15 },
        { header: "Selisih", key: "selisih", width: 15 },
      ];
      wsShift.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
      wsShift.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF3B82F6" } };

      shifts.forEach(s => {
        wsShift.addRow({
          id: s["Shift_ID"],
          kasir: s["Kasir"],
          buka: formatTime(s["Waktu Buka"]),
          tutup: formatTime(s["Waktu Tutup"]),
          modal: Number(s["Modal Awal"] || 0),
          tunai: Number(s["Total Tunai"] || 0),
          keluar: Number(s["Total Pengeluaran"] || 0),
          fisik: Number(s["Uang Fisik"] || 0),
          selisih: Number(s["Selisih"] || 0)
        });
      });

      const buffer = await wb.xlsx.writeBuffer();
      saveAs(new Blob([buffer]), `Laporan_WNBKasir_${filterDate.replace(/ /g, "_")}.xlsx`);
    } catch {
      swalError("Error", "Gagal export ke Excel");
    }
  };
  const fRp = (n: number) => `Rp ${n.toLocaleString("id-ID")}`;

  const formatTime = (ts: string) => {
    try {
      const d = parseDateStr(ts);
      if (isNaN(d.getTime())) return ts;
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
        const d = res.data;
        const ts = formatTime(d["Timestamp"]);
        const kasir = d["Kasir"] || "-";
        const metode = d["Metode"] || "Tunai";
        const subtotalVal = Number(d["Subtotal"] || d["Total Bayar"] || 0);
        const diskonItem = Number(d["Diskon_Item"] || 0);
        const diskonGlobal = Number(d["Diskon_Global"] || 0);
        const totalBayar = Number(d["Total Bayar"] || 0);
        const uangDiterima = Number(d["Uang Diterima"] || totalBayar);
        const kembalian = Number(d["Kembalian"] || 0);
        const cartItems = d.cartItems || [];

        // Print text
        const itemLines = cartItems.map((i: any) => `${i.name}  ${i.qty}x ${fRp(i.price)} = ${fRp(i.price * i.qty)}`).join("\n");
        const t = `WNB KASIR\n${"=".repeat(32)}\n${ts}\nKasir: ${kasir}\nNo: ${idTrx}\n${"-".repeat(32)}\n${itemLines}\n${"-".repeat(32)}\nSubtotal: ${fRp(subtotalVal)}${diskonItem > 0 ? `\nDiskon Item: -${fRp(diskonItem)}` : ""}${diskonGlobal > 0 ? `\nDiskon Global: -${fRp(diskonGlobal)}` : ""}\nTOTAL: ${fRp(totalBayar)}\n${"-".repeat(32)}\nBayar (${metode}): ${fRp(uangDiterima)}${kembalian > 0 ? `\nKembali: ${fRp(kembalian)}` : ""}\n${"=".repeat(32)}\nTerima Kasih!`;

        // Visual receipt HTML
        const itemRowsHtml = cartItems.length > 0 ? cartItems.map((i: any) => `
          <div style="padding:4px 0;">
            <div style="font-weight:600;color:#1e293b;">${i.name}</div>
            <div style="display:flex;justify-content:space-between;color:#64748b;font-size:11px;padding-left:8px;">
              <span>${i.qty} x ${fRp(i.price)}</span>
              <span style="font-weight:600;color:#334155;">${fRp(i.price * i.qty)}</span>
            </div>
          </div>`).join("") : `<div style="color:#94a3b8;font-style:italic;padding:4px 0;">Data item tidak tersedia</div>`;

        const previewHtml = `
          <div style="background:#f8fafc;padding:12px;border-radius:12px;">
            <div style="background:#fff;padding:16px 14px;border:1px dashed #cbd5e1;border-radius:8px;font-family:'Courier New',monospace;font-size:12px;color:#334155;line-height:1.5;max-height:55vh;overflow-y:auto;">
              <div style="text-align:center;padding-bottom:10px;border-bottom:2px dashed #e2e8f0;">
                <div style="font-size:16px;font-weight:900;color:#0f172a;letter-spacing:1px;">WNB KASIR</div>
              </div>
              <div style="padding:8px 0;border-bottom:1px dashed #e2e8f0;font-size:11px;color:#64748b;">
                <div style="display:flex;justify-content:space-between;"><span>Tanggal</span><span style="color:#334155;font-weight:600;">${ts}</span></div>
                <div style="display:flex;justify-content:space-between;"><span>Kasir</span><span style="color:#334155;font-weight:600;">${kasir}</span></div>
                <div style="display:flex;justify-content:space-between;"><span>No. Trx</span><span style="color:#334155;font-weight:600;">${idTrx}</span></div>
              </div>
              <div style="padding:6px 0;border-bottom:1px dashed #e2e8f0;">
                ${itemRowsHtml}
              </div>
              <div style="padding:8px 0;font-size:11px;border-bottom:${(diskonItem > 0 || diskonGlobal > 0) ? "1px dashed #e2e8f0" : "none"};">
                <div style="display:flex;justify-content:space-between;"><span>Subtotal</span><span style="font-weight:600;">${fRp(subtotalVal)}</span></div>
                ${diskonItem > 0 ? `<div style="display:flex;justify-content:space-between;color:#EF3924;"><span>Diskon Item</span><span>-${fRp(diskonItem)}</span></div>` : ""}
                ${diskonGlobal > 0 ? `<div style="display:flex;justify-content:space-between;color:#EF3924;"><span>Diskon Global</span><span>-${fRp(diskonGlobal)}</span></div>` : ""}
              </div>
              <div style="padding:8px 0;border-bottom:2px dashed #e2e8f0;">
                <div style="display:flex;justify-content:space-between;font-size:14px;font-weight:900;color:#0f172a;">
                  <span>TOTAL</span><span>${fRp(totalBayar)}</span>
                </div>
                <div style="display:flex;justify-content:space-between;font-size:11px;color:#64748b;margin-top:4px;">
                  <span>Bayar (${metode})</span><span style="font-weight:600;">${fRp(uangDiterima)}</span>
                </div>
                ${kembalian > 0 ? `<div style="display:flex;justify-content:space-between;font-size:13px;color:#EF3924;font-weight:900;margin-top:2px;">
                  <span>Kembalian</span><span>${fRp(kembalian)}</span>
                </div>` : ""}
              </div>
              <div style="text-align:center;padding-top:10px;font-size:10px;color:#94a3b8;">Terima Kasih!</div>
            </div>
          </div>
        `;

        const result = await Swal.fire({
          title: "Preview Struk",
          html: previewHtml,
          showCancelButton: true,
          confirmButtonColor: "#EF3924",
          cancelButtonColor: "#94a3b8",
          confirmButtonText: "Buka Printer (RawBT)",
          cancelButtonText: "Tutup"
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

  const handleVoid = async (idTrx: string) => {
    const r = await swalConfirm("Void Transaksi?", `Yakin ingin membatalkan transaksi ${idTrx}? Tindakan ini tidak bisa dibatalkan.`);
    if (!r.isConfirmed) return;
    try {
      const res = await apiFetch("voidTransaksi", { idTrx, email: user?.email });
      if (res.success) {
        swalSuccess("Berhasil", `Transaksi ${idTrx} telah di-void.`);
        fetchReports();
      } else swalError("Gagal", res.message);
    } catch { swalError("Error", "Gagal melakukan void transaksi."); }
  };

  const cards = [
    { label: `Omzet (${filterDate})`, value: fRp(filteredOmzet), icon: TrendingUp, bg: "bg-green-500" },
    { label: "Total Tunai", value: fRp(filteredTunai), icon: Banknote, bg: "bg-blue-500" },
    { label: "Total QRIS", value: fRp(filteredQris), icon: CreditCard, bg: "bg-purple-500" },
    { label: "Total Void", value: `${filteredVoid} Transaksi`, icon: AlertTriangle, bg: "bg-red-500" },
  ];

  return (
    <DashboardLayout>
      <div className="p-4 lg:p-8 w-full h-full overflow-y-auto">
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 mb-6">
          <h1 className="text-xl lg:text-2xl font-black text-slate-800 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-[#EF3924]" /> Laporan Penjualan
          </h1>
          
          <div className="flex items-center gap-2">
            {filterDate === "Pilih Tanggal" && (
              <input 
                type="date" 
                value={customDate}
                onChange={e => setCustomDate(e.target.value)}
                className="bg-white border border-slate-200 text-sm font-bold text-slate-700 rounded-xl px-3 py-2 focus:outline-none focus:border-[#EF3924] shadow-sm"
              />
            )}
            <div className="relative">
              <Calendar className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <select value={filterDate} onChange={(e) => setFilterDate(e.target.value)} className="pl-9 pr-8 py-2 bg-white border border-slate-200 rounded-xl text-sm font-bold text-slate-700 focus:outline-none focus:border-[#EF3924] shadow-sm appearance-none cursor-pointer">
                <option value="Hari Ini">Hari Ini</option>
                <option value="Kemarin">Kemarin</option>
                <option value="Minggu Ini">Minggu Ini</option>
                <option value="Bulan Ini">Bulan Ini</option>
                <option value="Semua Waktu">Semua Waktu</option>
                <option value="Pilih Tanggal">Pilih Tanggal</option>
              </select>
            </div>
            
            <button onClick={exportToExcel} className="bg-green-500 text-white px-3 py-2 rounded-xl font-bold flex items-center gap-2 hover:bg-green-600 shadow-lg shadow-green-500/20 text-sm transition-colors">
              <Download className="w-4 h-4" /> Export
            </button>
          </div>
        </div>

        {loading ? <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-[#EF3924]" /></div> : (
          <div className="space-y-6">
            <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-4 flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-[#EF3924]/10 flex items-center justify-center text-[#EF3924] shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1">Narasi Laporan</p>
                <p className="text-xs font-bold text-slate-700 leading-relaxed">{salesNarration}</p>
              </div>
            </div>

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
                      <th className="px-3 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50 font-medium text-slate-600">
                    {filteredSales.slice((salesPage - 1) * ITEMS_PER_PAGE, salesPage * ITEMS_PER_PAGE).map((s, i) => {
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
                            <div className="flex justify-end gap-1">
                              <button onClick={() => handleReprint(s["ID Transaksi"])} title="Cetak Struk" className="text-blue-500 bg-blue-50 p-1.5 rounded-lg hover:bg-blue-100"><Printer className="w-3.5 h-3.5" /></button>
                              {s["Status"] !== "VOID" && (
                                <button onClick={() => handleVoid(s["ID Transaksi"])} title="Void Transaksi" className="text-red-500 bg-red-50 p-1.5 rounded-lg hover:bg-red-100"><XCircle className="w-3.5 h-3.5" /></button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {filteredSales.length === 0 && <tr><td colSpan={10} className="px-4 py-8 text-center text-slate-400 text-sm">Belum ada transaksi.</td></tr>}
                  </tbody>
                </table>
                {filteredSales.length > ITEMS_PER_PAGE && (
                  <div className="flex items-center justify-between px-4 py-3 bg-white border-t border-slate-100 text-xs">
                    <span className="text-slate-600 font-bold">
                      Halaman {salesPage} dari {Math.ceil(filteredSales.length / ITEMS_PER_PAGE)} <span className="text-slate-400 font-normal">({filteredSales.length} transaksi)</span>
                    </span>
                    <div className="flex items-center gap-2">
                      <button disabled={salesPage === 1} onClick={() => setSalesPage(p => Math.max(1, p - 1))} className="p-1.5 rounded-md bg-slate-100 border border-slate-200 text-slate-700 hover:bg-slate-200 hover:border-slate-300 disabled:opacity-30 transition-colors"><ChevronLeft className="w-4 h-4" /></button>
                      <span className="px-3 py-1 font-bold text-slate-800 bg-slate-50 rounded-md border border-slate-200">{salesPage}</span>
                      <button disabled={salesPage >= Math.ceil(filteredSales.length / ITEMS_PER_PAGE)} onClick={() => setSalesPage(p => p + 1)} className="p-1.5 rounded-md bg-slate-100 border border-slate-200 text-slate-700 hover:bg-slate-200 hover:border-slate-300 disabled:opacity-30 transition-colors"><ChevronRight className="w-4 h-4" /></button>
                    </div>
                  </div>
                )}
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
                      <th className="px-3 py-3">Pengeluaran</th>
                      <th className="px-3 py-3">Uang Fisik</th><th className="px-3 py-3">Void</th><th className="px-3 py-3">Selisih</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50 font-medium text-slate-600">
                    {shifts.slice((shiftsPage - 1) * ITEMS_PER_PAGE, shiftsPage * ITEMS_PER_PAGE).map((s, i) => {
                      const sel = Number(s["Selisih"] || 0);
                      const shiftExpenses = expenses.filter(e => e["Shift_ID"] === s["Shift_ID"]);
                      const expensesList = shiftExpenses.map(e => e["Keterangan"]).join(", ");
                      const totalPengeluaran = Number(s["Total Pengeluaran"] || 0);

                      return (
                        <tr key={i} className="hover:bg-slate-50">
                          <td className="px-3 py-2.5 font-bold text-slate-800">{s["Kasir"]}</td>
                          <td className="px-3 py-2.5 whitespace-nowrap">{formatTime(s["Waktu Buka"])}</td>
                          <td className="px-3 py-2.5 whitespace-nowrap">{formatTime(s["Waktu Tutup"])}</td>
                          <td className="px-3 py-2.5">{fRp(Number(s["Modal Awal"]))}</td>
                          <td className="px-3 py-2.5 text-green-600 font-bold">{fRp(Number(s["Total Tunai"]))}</td>
                          <td className="px-3 py-2.5 text-purple-600 font-bold">{fRp(Number(s["Total QRIS"]))}</td>
                          <td className="px-3 py-2.5 text-red-500 max-w-[140px]">
                            <span className="font-bold">{fRp(totalPengeluaran)}</span>
                            {totalPengeluaran > 0 && <span className="block text-[9px] text-slate-400 truncate mt-0.5" title={expensesList}>{expensesList}</span>}
                          </td>
                          <td className="px-3 py-2.5">{fRp(Number(s["Uang Fisik"]))}</td>
                          <td className="px-3 py-2.5 text-red-500 font-bold">{s["Void Count"] || 0}x</td>
                          <td className="px-3 py-2.5"><span className={`font-black ${sel >= 0 ? "text-green-600" : "text-red-500"}`}>{sel >= 0 ? "+" : ""}{fRp(sel)}</span></td>
                        </tr>
                      );
                    })}
                    {shifts.length === 0 && <tr><td colSpan={10} className="px-4 py-8 text-center text-slate-400 text-sm">Belum ada shift ditutup.</td></tr>}
                  </tbody>
                </table>
                {shifts.length > ITEMS_PER_PAGE && (
                  <div className="flex items-center justify-between px-4 py-3 bg-white border-t border-slate-100 text-xs">
                    <span className="text-slate-600 font-bold">
                      Halaman {shiftsPage} dari {Math.ceil(shifts.length / ITEMS_PER_PAGE)} <span className="text-slate-400 font-normal">({shifts.length} shift)</span>
                    </span>
                    <div className="flex items-center gap-2">
                      <button disabled={shiftsPage === 1} onClick={() => setShiftsPage(p => Math.max(1, p - 1))} className="p-1.5 rounded-md bg-slate-100 border border-slate-200 text-slate-700 hover:bg-slate-200 hover:border-slate-300 disabled:opacity-30 transition-colors"><ChevronLeft className="w-4 h-4" /></button>
                      <span className="px-3 py-1 font-bold text-slate-800 bg-slate-50 rounded-md border border-slate-200">{shiftsPage}</span>
                      <button disabled={shiftsPage >= Math.ceil(shifts.length / ITEMS_PER_PAGE)} onClick={() => setShiftsPage(p => p + 1)} className="p-1.5 rounded-md bg-slate-100 border border-slate-200 text-slate-700 hover:bg-slate-200 hover:border-slate-300 disabled:opacity-30 transition-colors"><ChevronRight className="w-4 h-4" /></button>
                    </div>
                  </div>
                )}
              </div>
            </div>
            
            {/* Riwayat Pengeluaran */}
            {expenses.length > 0 && (
              <div className="mt-8">
                <h2 className="text-base font-black text-slate-700 mb-3 flex items-center gap-2"><Banknote className="w-4 h-4 text-slate-400" /> Riwayat Pengeluaran Kas</h2>
                <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500 uppercase text-[9px] tracking-wider font-black">
                      <tr>
                        <th className="px-3 py-3">Waktu</th>
                        <th className="px-3 py-3">Kasir</th>
                        <th className="px-3 py-3">Keterangan</th>
                        <th className="px-3 py-3 text-right">Nominal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50 font-medium text-slate-600">
                      {expenses.slice((expensesPage - 1) * ITEMS_PER_PAGE, expensesPage * ITEMS_PER_PAGE).map((e, i) => (
                        <tr key={i} className="hover:bg-slate-50">
                          <td className="px-3 py-2.5 whitespace-nowrap">{formatTime(e["Timestamp"])}</td>
                          <td className="px-3 py-2.5 font-bold text-slate-800">{e["Kasir"]}</td>
                          <td className="px-3 py-2.5">{e["Keterangan"]}</td>
                          <td className="px-3 py-2.5 text-red-500 font-bold text-right">-{fRp(Number(e["Nominal"]))}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {expenses.length > ITEMS_PER_PAGE && (
                    <div className="flex items-center justify-between px-4 py-3 bg-white border-t border-slate-100 text-xs">
                      <span className="text-slate-600 font-bold">
                        Halaman {expensesPage} dari {Math.ceil(expenses.length / ITEMS_PER_PAGE)} <span className="text-slate-400 font-normal">({expenses.length} pengeluaran)</span>
                      </span>
                      <div className="flex items-center gap-2">
                        <button disabled={expensesPage === 1} onClick={() => setExpensesPage(p => Math.max(1, p - 1))} className="p-1.5 rounded-md bg-slate-100 border border-slate-200 text-slate-700 hover:bg-slate-200 hover:border-slate-300 disabled:opacity-30 transition-colors"><ChevronLeft className="w-4 h-4" /></button>
                        <span className="px-3 py-1 font-bold text-slate-800 bg-slate-50 rounded-md border border-slate-200">{expensesPage}</span>
                        <button disabled={expensesPage >= Math.ceil(expenses.length / ITEMS_PER_PAGE)} onClick={() => setExpensesPage(p => p + 1)} className="p-1.5 rounded-md bg-slate-100 border border-slate-200 text-slate-700 hover:bg-slate-200 hover:border-slate-300 disabled:opacity-30 transition-colors"><ChevronRight className="w-4 h-4" /></button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
