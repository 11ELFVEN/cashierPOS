"use client";

import { useEffect, useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { apiFetch } from "@/lib/api";
import { useAppStore } from "@/lib/store";
import { parseDateStr } from "@/lib/utils";
import { Loader2, TrendingUp, Package, Banknote, Calendar as CalendarIcon, ArrowUpRight, ArrowDownRight } from "lucide-react";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer,
  BarChart, Bar, Legend, PieChart, Pie, Cell
} from "recharts";

import AIInsightsPanel from "@/components/AIInsightsPanel";
import AnomalyAlert from "@/components/AnomalyAlert";
import AIDashboardToolkit from "@/components/AIDashboardToolkit";
import { parseSaleItems } from "@/lib/aiFeatures";

export default function DashboardPage() {
  const user = useAppStore(s => s.user);
  const [loading, setLoading] = useState(true);
  const [reports, setReports] = useState<any[]>([]);
  const [shifts, setShifts] = useState<any[]>([]);
  const [filterDate, setFilterDate] = useState("Bulan Ini");
  const [customDate, setCustomDate] = useState("");
  
  useEffect(() => {
    if (user?.role === "Admin") fetchReports();
    else setLoading(false);
  }, [user]);

  const applyReportsResponse = (res: any) => {
    if (res.success && res.data?.sales?.length > 1) {
      const headers = res.data.sales[0];
      const mappedSales = res.data.sales.slice(1).map((row: any) => {
        const obj: any = {};
        headers.forEach((h: string, i: number) => {
          obj[h.trim()] = row[i];
        });
        return obj;
      });
      setReports(mappedSales.reverse());
    }
    if (res.success && res.data?.shifts?.length > 1) {
      const headers = res.data.shifts[0];
      const mappedShifts = res.data.shifts.slice(1).map((row: any) => {
        const obj: any = {};
        headers.forEach((h: string, i: number) => {
          obj[h.trim()] = row[i];
        });
        return obj;
      });
      setShifts(mappedShifts);
    }
  };

  const fetchReports = async () => {
    try {
      if (typeof window !== "undefined") {
        const cached = localStorage.getItem("wnb_getReports_cache");
        if (cached) {
          const cachedReports = JSON.parse(cached);
          if (cachedReports?.data?.sales?.length > 1) {
            applyReportsResponse(cachedReports);
            setLoading(false);
          }
        }
      }

      const res = await apiFetch("getReports");
      applyReportsResponse(res);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const fRp = (n: number) => `Rp ${n.toLocaleString("id-ID")}`;

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-full"><Loader2 className="w-8 h-8 animate-spin text-[#EF3924]" /></div>
      </DashboardLayout>
    );
  }

  if (user?.role !== "Admin") {
    return (
      <DashboardLayout>
        <div className="p-8 text-center text-slate-500 font-bold">Hanya Admin yang dapat mengakses Dashboard.</div>
      </DashboardLayout>
    );
  }

  const filteredReports = reports.filter(r => {
    if (r["Status"] === 'VOID') return false;
    try {
      const d = parseDateStr(r["Timestamp"]);
      if (isNaN(d.getTime())) return false;
      const todayDate = new Date();
      const tDate = d.toLocaleDateString("id-ID");
      
      if (filterDate === "Hari Ini") return tDate === todayDate.toLocaleDateString("id-ID");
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
      return true;
    } catch { return false; }
  });

  // 1. Calculate Summary (Omzet, Transaksi) for current vs last month (simplified)
  const totalOmzet = filteredReports.reduce((sum, r) => sum + Number(r["Total Bayar"] || 0), 0);
  const totalTransaksi = filteredReports.length;
  
  // 2. Omzet per hari (Last 7 days or all time grouped by date)
  const salesByDate: Record<string, number> = {};
  filteredReports.forEach(r => {
    const rawDate = r["Timestamp"] || "";
    const d = parseDateStr(rawDate);
    if (!isNaN(d.getTime())) {
      const dateOnly = d.toLocaleDateString("id-ID", { day: '2-digit', month: 'short' });
      salesByDate[dateOnly] = (salesByDate[dateOnly] || 0) + Number(r["Total Bayar"] || 0);
    }
  });
  
  const chartData = Object.keys(salesByDate).map(date => ({
    date,
    omzet: salesByDate[date]
  })).slice(-14); // Last 14 days

  if (chartData.length === 1) {
    chartData.unshift({ date: "-", omzet: 0 });
    chartData.push({ date: " ", omzet: 0 });
  }

  // 3. Best selling products
  const productCount: Record<string, number> = {};
  filteredReports.forEach(r => {
    parseSaleItems(r).forEach(item => {
      productCount[item.name] = (productCount[item.name] || 0) + item.qty;
    });
  });

  const bestSellers = Object.keys(productCount)
    .map(name => ({ name, qty: productCount[name] }))
    .sort((a, b) => b.qty - a.qty)
    .slice(0, 5);

  // 4. Payment Methods
  let cash = 0;
  let qris = 0;
  filteredReports.forEach(r => {
    if (r["Metode"] === "Cash") cash += Number(r["Total Bayar"] || 0);
    else if (r["Metode"] === "QRIS") qris += Number(r["Total Bayar"] || 0);
  });
  const paymentData = [
    { name: "Cash", value: cash, color: "#10b981" },
    { name: "QRIS", value: qris, color: "#3b82f6" }
  ];

  // 5. Peak Hours
  const hourlyCount: Record<string, number> = {};
  for (let i = 0; i < 24; i++) {
    hourlyCount[`${i.toString().padStart(2, '0')}:00`] = 0;
  }
  filteredReports.forEach(r => {
    try {
      const rawDate = r["Timestamp"] || "";
      const d = parseDateStr(rawDate);
      if (!isNaN(d.getTime())) {
        const hour = `${d.getHours().toString().padStart(2, '0')}:00`;
        hourlyCount[hour] = (hourlyCount[hour] || 0) + 1;
      }
    } catch {}
  });
  const peakHoursData = Object.keys(hourlyCount).map(hour => ({ hour, transaksi: hourlyCount[hour] }));

  const peakHourItem = peakHoursData.reduce((max, curr) => curr.transaksi > max.transaksi ? curr : max, { hour: "-", transaksi: 0 });

  // Calculate Yesterday's Sales Metrics for Comparison
  const todayDateObj = new Date();
  const yestDateObj = new Date(todayDateObj);
  yestDateObj.setDate(yestDateObj.getDate() - 1);
  const yestDateStr = yestDateObj.toLocaleDateString("id-ID");

  const yesterdayReports = reports.filter(r => {
    if (r["Status"] === 'VOID') return false;
    try {
      const d = parseDateStr(r["Timestamp"]);
      return !isNaN(d.getTime()) && d.toLocaleDateString("id-ID") === yestDateStr;
    } catch { return false; }
  });

  const omzetKemarin = yesterdayReports.reduce((sum, r) => sum + Number(r["Total Bayar"] || 0), 0);
  const transaksiKemarin = yesterdayReports.length;
  let produkTerjualKemarin = 0;
  yesterdayReports.forEach(r => {
    parseSaleItems(r).forEach(item => { produkTerjualKemarin += item.qty; });
  });

  const produkTerjualHariIni = Object.values(productCount).reduce((a, b) => a + b, 0);

  const salesSummary = {
    filterDate,
    periodeAktif: filterDate,
    totalOmzetPeriode: totalOmzet,
    totalTransaksiPeriode: totalTransaksi,
    produkTerjualPeriode: produkTerjualHariIni,
    totalOmzetHariIni: totalOmzet,
    totalTransaksiHariIni: totalTransaksi,
    produkTerjualHariIni,
    omzetKemarin,
    transaksiKemarin,
    produkTerjualKemarin,
    persentasePerubahanOmzet: omzetKemarin > 0 ? `${Math.round(((totalOmzet - omzetKemarin) / omzetKemarin) * 100)}%` : "N/A",
    topMenu: bestSellers.map(b => `${b.name}: ${b.qty} porsi`),
    peakHour: peakHourItem.hour !== "-" ? `${peakHourItem.hour} (${peakHourItem.transaksi} transaksi)` : "-",
    cashPercent: totalOmzet > 0 ? Math.round((cash / totalOmzet) * 100) : 0,
    qrisPercent: totalOmzet > 0 ? Math.round((qris / totalOmzet) * 100) : 0
  };

  const filteredShifts = shifts.filter(s => {
    try {
      const dateStr = s["Waktu Tutup"] || s["Waktu Buka"] || "";
      const d = parseDateStr(dateStr);
      if (isNaN(d.getTime())) return false;
      const todayDate = new Date();
      const tDate = d.toLocaleDateString("id-ID");
      
      if (filterDate === "Hari Ini") return tDate === todayDate.toLocaleDateString("id-ID");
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
      return true;
    } catch { return false; }
  });

  return (
    <DashboardLayout>
      <div className="p-4 lg:p-8 w-full h-full overflow-y-auto space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-xl lg:text-2xl font-black text-slate-800 flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-[#EF3924]" /> Dashboard (Admin)
            </h1>
            <p className="text-slate-500 text-xs font-medium mt-1">Ringkasan performa penjualan warung Anda.</p>
          </div>
          <div className="flex items-center gap-2">
            {filterDate === "Pilih Tanggal" && (
              <input 
                type="date" 
                value={customDate}
                onChange={e => setCustomDate(e.target.value)}
                className="bg-white border border-slate-200 text-sm font-bold text-slate-700 rounded-xl px-3 py-2.5 focus:outline-none focus:border-[#EF3924] shadow-sm"
              />
            )}
            <select 
              value={filterDate} 
              onChange={e => setFilterDate(e.target.value)}
              className="bg-white border border-slate-200 text-sm font-bold text-slate-700 rounded-xl px-4 py-2.5 focus:outline-none focus:border-[#EF3924] shadow-sm cursor-pointer"
            >
              {["Hari Ini", "Kemarin", "Minggu Ini", "Bulan Ini", "Semua Waktu", "Pilih Tanggal"].map(o => <option key={o} value={o}>{o}</option>)}
            </select>
          </div>
        </div>

        {/* Monitoring Audit & Anomali */}
        <AnomalyAlert salesReports={filteredReports} shiftReports={filteredShifts} />

        {/* AI Toolkit */}
        <AIDashboardToolkit
          salesSummary={salesSummary}
          allSalesReports={reports}
          shiftReports={filteredShifts}
          filterDate={filterDate}
          customDate={customDate}
        />

        {/* AI Insights Panel */}
        <AIInsightsPanel salesSummary={salesSummary} />

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 flex items-center gap-4">
            <div className="w-12 h-12 bg-green-50 rounded-xl flex items-center justify-center text-green-500 shrink-0"><Banknote className="w-6 h-6" /></div>
            <div>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Total Omzet</p>
              <p className="text-lg font-black text-slate-800">{fRp(totalOmzet)}</p>
            </div>
          </div>
          <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 flex items-center gap-4">
            <div className="w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center text-blue-500 shrink-0"><CalendarIcon className="w-6 h-6" /></div>
            <div>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Total Transaksi</p>
              <p className="text-lg font-black text-slate-800">{totalTransaksi}</p>
            </div>
          </div>
          <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 flex items-center gap-4">
            <div className="w-12 h-12 bg-amber-50 rounded-xl flex items-center justify-center text-amber-500 shrink-0"><Package className="w-6 h-6" /></div>
            <div>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Produk Terjual</p>
              <p className="text-lg font-black text-slate-800">{Object.values(productCount).reduce((a, b) => a + b, 0)}</p>
            </div>
          </div>
          <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 flex items-center gap-4">
            <div className="w-12 h-12 bg-purple-50 rounded-xl flex items-center justify-center text-purple-500 shrink-0"><TrendingUp className="w-6 h-6" /></div>
            <div>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Rata-rata Order</p>
              <p className="text-lg font-black text-slate-800">{fRp(totalTransaksi > 0 ? Math.round(totalOmzet / totalTransaksi) : 0)}</p>
            </div>
          </div>
          <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 flex items-center gap-4">
            <div className="w-12 h-12 bg-rose-50 rounded-xl flex items-center justify-center text-rose-500 shrink-0"><StarIcon /></div>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Penjualan Terbanyak</p>
              <p className="text-sm font-black text-slate-800 truncate" title={bestSellers.length > 0 ? `${bestSellers[0].name} (${bestSellers[0].qty})` : "-"}>
                {bestSellers.length > 0 ? `${bestSellers[0].name} (${bestSellers[0].qty})` : "-"}
              </p>
            </div>
          </div>
          <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 flex items-center gap-4">
            <div className="w-12 h-12 bg-sky-50 rounded-xl flex items-center justify-center text-sky-500 shrink-0"><ClockIcon /></div>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Waktu Krusial</p>
              <p className="text-sm font-black text-slate-800 truncate" title={peakHourItem.hour !== "-" ? `${peakHourItem.hour} (${peakHourItem.transaksi} trx)` : "-"}>
                {peakHourItem.hour !== "-" ? `${peakHourItem.hour} (${peakHourItem.transaksi} trx)` : "-"}
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Chart */}
          <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 lg:col-span-2">
            <h3 className="text-sm font-black text-slate-800 mb-4">Tren Omzet Harian</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorOmzet" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#EF3924" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#EF3924" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8' }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8' }} tickFormatter={(val: any) => `Rp ${Number(val)/1000}k`} />
                  <RechartsTooltip formatter={(val: any) => fRp(Number(val))} labelStyle={{ fontSize: 12, fontWeight: 'bold' }} contentStyle={{ borderRadius: 8, border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                  <Area type="monotone" dataKey="omzet" stroke="#EF3924" strokeWidth={3} fillOpacity={1} fill="url(#colorOmzet)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Payment Pie Chart */}
          <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100">
            <h3 className="text-sm font-black text-slate-800 mb-4">Metode Pembayaran</h3>
            <div className="h-64 relative">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={paymentData} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value">
                    {paymentData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <RechartsTooltip formatter={(val: any) => fRp(Number(val))} />
                  <Legend verticalAlign="bottom" height={36} iconType="circle" wrapperStyle={{ fontSize: '11px', fontWeight: 'bold' }}/>
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pb-10">
          {/* Best Sellers */}
          <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100">
            <h3 className="text-sm font-black text-slate-800 mb-4 flex items-center gap-2"><StarIcon /> 5 Produk Terlaris</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={bestSellers} layout="vertical" margin={{ top: 0, right: 20, left: 20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                  <XAxis type="number" hide />
                  <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#64748b', fontWeight: 'bold' }} width={100} />
                  <RechartsTooltip cursor={{fill: 'transparent'}} contentStyle={{ borderRadius: 8, border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', fontSize: 12, fontWeight: 'bold' }} />
                  <Bar dataKey="qty" fill="#EF3924" radius={[0, 4, 4, 0]} barSize={24} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            {bestSellers.length === 0 && <div className="text-center text-slate-400 py-4 text-xs font-bold -mt-32 relative z-10">Belum ada data</div>}
          </div>

          {/* Peak Hours */}
          <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100">
            <h3 className="text-sm font-black text-slate-800 mb-4 flex items-center gap-2"><ClockIcon /> Jam Paling Ramai</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={peakHoursData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="hour" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8' }} tickFormatter={(val) => val.split(":")[0]} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8' }} allowDecimals={false} />
                  <RechartsTooltip cursor={{fill: '#f8fafc'}} contentStyle={{ borderRadius: 8, border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} labelStyle={{ fontSize: 12, fontWeight: 'bold', color: '#1e293b' }} />
                  <Bar dataKey="transaksi" name="Transaksi" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}

function StarIcon() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-amber-500"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>;
}

function ClockIcon() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-blue-500"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>;
}
