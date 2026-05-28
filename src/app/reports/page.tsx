"use client";

import { useEffect, useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { apiFetch } from "@/lib/api";
import { Loader2, TrendingUp, Printer } from "lucide-react";

export default function ReportsPage() {
  const [sales, setSales] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchReports();
  }, []);

  const fetchReports = async () => {
    try {
      const res = await apiFetch("getReports");
      if (res.success) {
        if (res.data.sales.length > 1) {
          const headers = res.data.sales[0];
          const data = res.data.sales.slice(1).map((row: any) => {
            const obj: any = {};
            headers.forEach((h: string, i: number) => obj[h] = row[i]);
            return obj;
          });
          setSales(data.reverse()); // Data terbaru di atas
        }
      }
    } catch (e) {
      console.error("Gagal memuat laporan");
    } finally {
      setLoading(false);
    }
  };

  const handleReprint = async (idTrx: string) => {
    try {
      const res = await apiFetch("getTransaction", { idTrx });
      if (res.success && res.data) {
        // Implementasi integrasi ESC/POS RawBT untuk Bluetooth Printer
        // Karena ini berjalan di web, kita menggunakan intent rawbt
        const textToPrint = `
WNB KASIR - CETAK ULANG
-----------------------
ID: ${idTrx}
Kasir: ${res.data['Kasir']}
Waktu: ${res.data['Timestamp']}
-----------------------
Items:
${res.data.cartItems?.map((item: any) => `${item.name} x${item.qty} = ${item.price * item.qty}`).join('\n')}
-----------------------
Total: Rp ${res.data['Total Bayar']}
Terima Kasih!`;
        
        // Encode text to rawbt intent
        const encoded = encodeURI(textToPrint);
        window.location.href = `intent:${encoded}#Intent;scheme=rawbt;package=ru.a402d.rawbtprinter;end;`;
      } else {
        alert("Gagal mengambil data lengkap transaksi.");
      }
    } catch (e) {
      alert("Error memuat transaksi.");
    }
  };

  return (
    <DashboardLayout>
      <div className="p-8 w-full h-full overflow-y-auto">
        <h1 className="text-2xl font-black text-slate-800 flex items-center gap-3 mb-8">
          <TrendingUp className="w-6 h-6 text-emerald-500" />
          Laporan Penjualan
        </h1>

        {loading ? (
          <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-emerald-500"/></div>
        ) : (
          <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider font-black">
                <tr>
                  <th className="px-6 py-4">Waktu</th>
                  <th className="px-6 py-4">ID Transaksi</th>
                  <th className="px-6 py-4">Kasir</th>
                  <th className="px-6 py-4">Total</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4 text-right">Cetak Ulang</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-600">
                {sales.map((s, i) => (
                  <tr key={i} className="hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-4">{new Date(s['Timestamp']).toLocaleString()}</td>
                    <td className="px-6 py-4 text-emerald-600 font-bold">{s['ID Transaksi']}</td>
                    <td className="px-6 py-4">{s['Kasir']}</td>
                    <td className="px-6 py-4">Rp {parseInt(s['Total Bayar']).toLocaleString('id-ID')}</td>
                    <td className="px-6 py-4">
                      <span className={`px-2 py-1 rounded-md text-[10px] font-bold ${s['Status'] === 'VOID' ? 'bg-red-100 text-red-600' : 'bg-emerald-100 text-emerald-600'}`}>
                        {s['Status'] || 'ACTIVE'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button 
                        onClick={() => handleReprint(s['ID Transaksi'])} 
                        className="text-blue-500 hover:text-blue-700 bg-blue-50 p-2 rounded-lg inline-flex items-center justify-center transition-all hover:scale-105"
                        title="Cetak Ulang Struk"
                      >
                        <Printer className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
                {sales.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-6 py-8 text-center text-slate-400">Belum ada transaksi.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
