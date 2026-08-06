"use client";

import { useEffect, useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { apiFetch } from "@/lib/api";
import { useAppStore } from "@/lib/store";
import { swalHtml, swalError, swalSuccess, swalConfirm, parseDateStr } from "@/lib/utils";
import { Loader2, Plus, ArrowDownCircle, ChevronLeft, ChevronRight } from "lucide-react";

export default function ExpensesPage() {
  const user = useAppStore(s => s.user);
  const activeShift = useAppStore(s => s.activeShift);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;
  
  const [nominal, setNominal] = useState("");
  const [keterangan, setKeterangan] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    fetchExpenses();
  }, []);

  const fetchExpenses = async () => {
    try {
      setLoading(true);
      const res = await apiFetch("getReports");
      if (res.success && res.data.expenses?.length > 1) {
        const h = res.data.expenses[0];
        const d = res.data.expenses.slice(1).map((row: any) => {
          const o: any = {};
          h.forEach((k: string, i: number) => o[k] = row[i]);
          return o;
        });
        setExpenses(d.reverse());
      } else {
        setExpenses([]);
      }
    } catch {
      console.error("Gagal memuat pengeluaran");
    } finally {
      setLoading(false);
    }
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nominal || !keterangan) return swalError("Error", "Semua kolom harus diisi");
    
    setIsSubmitting(true);
    try {
      const res = await apiFetch("catatPengeluaran", {
        email: user?.email || "",
        nominal: Number(nominal.replace(/\D/g, "")),
        keterangan,
        shiftId: activeShift || ""
      });
      
      if (res.success) {
        swalSuccess("Berhasil", "Pengeluaran berhasil dicatat");
        setNominal("");
        setKeterangan("");
        fetchExpenses();
      } else {
        swalError("Gagal", res.message || res.error || "Terjadi kesalahan");
      }
    } catch {
      swalError("Gagal", "Koneksi terputus");
    } finally {
      setIsSubmitting(false);
    }
  };

  const fRp = (n: number) => `Rp ${Number(n).toLocaleString("id-ID")}`;

  const formatTime = (ts: string) => {
    try {
      const d = parseDateStr(ts);
      if (isNaN(d.getTime())) return ts;
      return d.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" }) + " " + d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
    } catch { return ts; }
  };

  return (
    <DashboardLayout>
      <div className="max-w-5xl mx-auto space-y-6">
        
        {/* Form Tambah Pengeluaran */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-red-50 flex items-center justify-center text-red-500">
              <ArrowDownCircle size={24} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-800">Catat Pengeluaran</h2>
              <p className="text-sm text-slate-500">Uang yang keluar untuk beli es batu, galon, parkir, dll.</p>
            </div>
          </div>
          
          <form onSubmit={handleAddExpense} className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">Keterangan / Tujuan</label>
              <input
                type="text"
                placeholder="Cth: Beli es batu"
                value={keterangan}
                onChange={e => setKeterangan(e.target.value)}
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">Nominal (Rp)</label>
              <input
                type="text"
                placeholder="0"
                value={nominal}
                onChange={e => {
                  const val = e.target.value.replace(/\D/g, "");
                  setNominal(val ? Number(val).toLocaleString("id-ID") : "");
                }}
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
                required
              />
            </div>
            <div>
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full bg-red-500 hover:bg-red-600 text-white font-bold py-3 px-4 rounded-xl transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isSubmitting ? <Loader2 size={20} className="animate-spin" /> : <Plus size={20} />}
                {isSubmitting ? "Menyimpan..." : "Simpan Pengeluaran"}
              </button>
            </div>
          </form>
        </div>

        {/* Tabel Riwayat Pengeluaran */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
          <div className="p-6 border-b border-slate-100">
            <h2 className="text-lg font-bold text-slate-800">Riwayat Pengeluaran</h2>
          </div>
          
          {loading ? (
            <div className="p-12 flex flex-col items-center justify-center text-slate-400">
              <Loader2 size={32} className="animate-spin mb-4" />
              <p>Memuat data...</p>
            </div>
          ) : expenses.length === 0 ? (
            <div className="p-12 text-center text-slate-400">
              Belum ada riwayat pengeluaran kas.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider">
                    <th className="p-4 font-semibold">Waktu</th>
                    <th className="p-4 font-semibold">Keterangan</th>
                    <th className="p-4 font-semibold">Nominal</th>
                    <th className="p-4 font-semibold">Pencatat</th>
                    <th className="p-4 font-semibold">Shift ID</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {expenses.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE).map((e, i) => (
                    <tr key={i} className="hover:bg-slate-50 transition-colors">
                      <td className="p-4 text-sm text-slate-600 whitespace-nowrap">{formatTime(e["Timestamp"])}</td>
                      <td className="p-4 text-sm text-slate-800 font-medium">{e["Keterangan"]}</td>
                      <td className="p-4 text-sm text-red-600 font-bold whitespace-nowrap">-{fRp(e["Nominal"])}</td>
                      <td className="p-4 text-sm text-slate-600">{e["Kasir"]}</td>
                      <td className="p-4 text-sm text-slate-400 font-mono text-xs">{e["Shift_ID"] || "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {expenses.length > ITEMS_PER_PAGE && (
                <div className="flex items-center justify-between px-6 py-4 bg-white border-t border-slate-100 text-xs">
                  <span className="text-slate-600 font-bold">
                    Halaman {currentPage} dari {Math.ceil(expenses.length / ITEMS_PER_PAGE)} <span className="text-slate-400 font-normal">({expenses.length} pengeluaran)</span>
                  </span>
                  <div className="flex items-center gap-2">
                    <button disabled={currentPage === 1} onClick={() => setCurrentPage(p => Math.max(1, p - 1))} className="p-1.5 rounded-md bg-slate-100 border border-slate-200 text-slate-700 hover:bg-slate-200 hover:border-slate-300 disabled:opacity-30 transition-colors"><ChevronLeft className="w-4 h-4" /></button>
                    <span className="px-3 py-1 font-bold text-slate-800 bg-slate-50 rounded-md border border-slate-200">{currentPage}</span>
                    <button disabled={currentPage >= Math.ceil(expenses.length / ITEMS_PER_PAGE)} onClick={() => setCurrentPage(p => p + 1)} className="p-1.5 rounded-md bg-slate-100 border border-slate-200 text-slate-700 hover:bg-slate-200 hover:border-slate-300 disabled:opacity-30 transition-colors"><ChevronRight className="w-4 h-4" /></button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
        
      </div>
    </DashboardLayout>
  );
}
