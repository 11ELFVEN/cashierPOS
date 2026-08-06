import { parseDateStr } from "@/lib/utils";

export type SalesArrayRow = unknown[];
export type SalesObjectRow = Record<string, unknown>;
export type ShiftObjectRow = Record<string, unknown>;

export interface ProductLite {
  id?: string | number;
  name: string;
  price?: number;
  category?: string;
  available?: boolean;
  bestSeller?: boolean;
  isPackage?: boolean;
}

export interface ParsedSaleItem {
  name: string;
  qty: number;
}

export interface SalesMetrics {
  totalOmzet: number;
  totalTransaksi: number;
  totalProduk: number;
  topMenu: { name: string; qty: number }[];
  peakHour: string;
  peakHourCount: number;
  cashTotal: number;
  qrisTotal: number;
  dominantPayment: string;
}

export interface HistoricalSalesAnalysis {
  today: SalesMetrics;
  yesterday: SalesMetrics;
  last7Days: SalesMetrics;
  previous7Days: SalesMetrics;
  bestHistoricalHour: string;
  bestHistoricalDay: string;
  omzet7DayChangePercent: number | null;
  transaction7DayChangePercent: number | null;
  dayHourPattern: string[];
}

const fRp = (n: number) => `Rp ${Number(n || 0).toLocaleString("id-ID")}`;

const getArrayValue = (row: SalesArrayRow, index: number) => row[index];

const getSalesValue = (row: SalesArrayRow | SalesObjectRow, key: string, index: number) => {
  if (Array.isArray(row)) return getArrayValue(row, index);
  return row[key];
};

const sameDate = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

const startOfDay = (date: Date) => {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
};

const percentChange = (current: number, previous: number) => {
  if (previous <= 0) return current > 0 ? null : 0;
  return Math.round(((current - previous) / previous) * 100);
};

export const sanitizeText = (value: unknown) =>
  String(value || "")
    .replace(/[\p{Extended_Pictographic}\uFE0F]/gu, "")
    .replace(/[^\p{L}\p{N}\s.,:;!?%()/+\-'"&]/gu, "")
    .replace(/\s+/g, " ")
    .trim();

export const parseSaleItems = (row: SalesArrayRow | SalesObjectRow): ParsedSaleItem[] => {
  const detail = getSalesValue(row, "Detail JSON", 15);
  if (typeof detail === "string" && detail.trim().startsWith("[")) {
    try {
      const parsed = JSON.parse(detail);
      if (Array.isArray(parsed)) {
        return parsed
          .map((item) => ({
            name: sanitizeText(item?.name),
            qty: Number(item?.qty || 0),
          }))
          .filter((item) => item.name && item.qty > 0);
      }
    } catch {}
  }

  const itemText = String(getSalesValue(row, "Item Terjual", 2) || "");
  return itemText
    .split(",")
    .map((part) => {
      const match = part.trim().match(/(.+?)\s*\((\d+)x\)/);
      return {
        name: sanitizeText(match ? match[1] : part),
        qty: match ? Number(match[2]) : 1,
      };
    })
    .filter((item) => item.name && item.qty > 0);
};

export const isActiveSale = (row: SalesArrayRow | SalesObjectRow) =>
  String(getSalesValue(row, "Status", 11) || "ACTIVE") !== "VOID";

export const getSaleDate = (row: SalesArrayRow | SalesObjectRow) =>
  parseDateStr(String(getSalesValue(row, "Timestamp", 0) || ""));

export const buildSalesMetrics = (sales: Array<SalesArrayRow | SalesObjectRow>): SalesMetrics => {
  const productCount: Record<string, number> = {};
  const hourlyCount: Record<string, number> = {};
  let totalOmzet = 0;
  let totalTransaksi = 0;
  let totalProduk = 0;
  let cashTotal = 0;
  let qrisTotal = 0;

  sales.filter(isActiveSale).forEach((row) => {
    const total = Number(getSalesValue(row, "Total Bayar", 5) || 0);
    const method = String(getSalesValue(row, "Metode", 6) || "");
    const date = getSaleDate(row);

    totalOmzet += total;
    totalTransaksi += 1;
    if (method === "Cash") cashTotal += total;
    if (method === "QRIS") qrisTotal += total;

    if (!isNaN(date.getTime())) {
      const hour = `${date.getHours().toString().padStart(2, "0")}:00`;
      hourlyCount[hour] = (hourlyCount[hour] || 0) + 1;
    }

    parseSaleItems(row).forEach((item) => {
      productCount[item.name] = (productCount[item.name] || 0) + item.qty;
      totalProduk += item.qty;
    });
  });

  const topMenu = Object.keys(productCount)
    .map((name) => ({ name, qty: productCount[name] }))
    .sort((a, b) => b.qty - a.qty)
    .slice(0, 5);

  const peak = Object.keys(hourlyCount)
    .map((hour) => ({ hour, count: hourlyCount[hour] }))
    .sort((a, b) => b.count - a.count)[0];

  return {
    totalOmzet,
    totalTransaksi,
    totalProduk,
    topMenu,
    peakHour: peak?.hour || "-",
    peakHourCount: peak?.count || 0,
    cashTotal,
    qrisTotal,
    dominantPayment: cashTotal >= qrisTotal ? "Cash" : "QRIS",
  };
};

export const buildHistoricalSalesAnalysis = (sales: Array<SalesArrayRow | SalesObjectRow>): HistoricalSalesAnalysis => {
  const now = new Date();
  const todayStart = startOfDay(now);
  const yesterdayStart = new Date(todayStart);
  yesterdayStart.setDate(yesterdayStart.getDate() - 1);
  const last7Start = new Date(todayStart);
  last7Start.setDate(last7Start.getDate() - 6);
  const previous7Start = new Date(last7Start);
  previous7Start.setDate(previous7Start.getDate() - 7);
  const previous7End = new Date(last7Start);
  previous7End.setMilliseconds(previous7End.getMilliseconds() - 1);

  const activeSales = sales.filter(isActiveSale);
  const todayRows = activeSales.filter((row) => {
    const date = getSaleDate(row);
    return !isNaN(date.getTime()) && sameDate(date, todayStart);
  });
  const yesterdayRows = activeSales.filter((row) => {
    const date = getSaleDate(row);
    return !isNaN(date.getTime()) && sameDate(date, yesterdayStart);
  });
  const last7Rows = activeSales.filter((row) => {
    const date = getSaleDate(row);
    return !isNaN(date.getTime()) && date >= last7Start && date <= now;
  });
  const previous7Rows = activeSales.filter((row) => {
    const date = getSaleDate(row);
    return !isNaN(date.getTime()) && date >= previous7Start && date <= previous7End;
  });

  const hourTotals: Record<string, number> = {};
  const dayTotals: Record<string, number> = {};
  const dayHourTotals: Record<string, Record<string, number>> = {};

  activeSales.forEach((row) => {
    const date = getSaleDate(row);
    if (isNaN(date.getTime())) return;

    const day = date.toLocaleDateString("id-ID", { weekday: "long" });
    const hour = `${date.getHours().toString().padStart(2, "0")}:00`;
    hourTotals[hour] = (hourTotals[hour] || 0) + 1;
    dayTotals[day] = (dayTotals[day] || 0) + 1;
    dayHourTotals[day] = dayHourTotals[day] || {};
    dayHourTotals[day][hour] = (dayHourTotals[day][hour] || 0) + 1;
  });

  const bestHistoricalHour = Object.keys(hourTotals).sort((a, b) => hourTotals[b] - hourTotals[a])[0] || "-";
  const bestHistoricalDay = Object.keys(dayTotals).sort((a, b) => dayTotals[b] - dayTotals[a])[0] || "-";
  const dayHourPattern = Object.keys(dayHourTotals)
    .map((day) => {
      const bestHour = Object.keys(dayHourTotals[day]).sort((a, b) => dayHourTotals[day][b] - dayHourTotals[day][a])[0];
      return `${day}: ${bestHour || "-"} (${bestHour ? dayHourTotals[day][bestHour] : 0} transaksi)`;
    })
    .slice(0, 7);

  const today = buildSalesMetrics(todayRows);
  const yesterday = buildSalesMetrics(yesterdayRows);
  const last7Days = buildSalesMetrics(last7Rows);
  const previous7Days = buildSalesMetrics(previous7Rows);

  return {
    today,
    yesterday,
    last7Days,
    previous7Days,
    bestHistoricalHour,
    bestHistoricalDay,
    omzet7DayChangePercent: percentChange(last7Days.totalOmzet, previous7Days.totalOmzet),
    transaction7DayChangePercent: percentChange(last7Days.totalTransaksi, previous7Days.totalTransaksi),
    dayHourPattern,
  };
};

export const buildDailyBrief = (salesSummary: Record<string, unknown> | null, history?: HistoricalSalesAnalysis) => {
  if (!salesSummary && !history) return [];
  const today = history?.today;
  const last7 = history?.last7Days;
  const previous7 = history?.previous7Days;
  const omzet = today?.totalOmzet ?? Number(salesSummary?.totalOmzetHariIni || 0);
  const trx = today?.totalTransaksi ?? Number(salesSummary?.totalTransaksiHariIni || 0);
  const topMenu = last7?.topMenu[0] ? `${last7.topMenu[0].name}: ${last7.topMenu[0].qty} porsi dalam 7 hari` : Array.isArray(salesSummary?.topMenu) && salesSummary.topMenu.length > 0 ? String(salesSummary.topMenu[0]) : "-";
  const peakHour = history?.bestHistoricalHour && history.bestHistoricalHour !== "-" ? `${history.bestHistoricalHour} historis` : String(salesSummary?.peakHour || "-");
  const dominant = last7 ? `${last7.dominantPayment} dalam 7 hari` : Number(salesSummary?.cashPercent || 0) >= Number(salesSummary?.qrisPercent || 0) ? `Cash ${Number(salesSummary?.cashPercent || 0)}%` : `QRIS ${Number(salesSummary?.qrisPercent || 0)}%`;
  const weeklyTrend = history?.omzet7DayChangePercent === null
    ? "belum ada pembanding 7 hari sebelumnya"
    : `${history?.omzet7DayChangePercent ?? 0}% vs 7 hari sebelumnya`;
  const yesterdayText = history?.yesterday ? `${fRp(history.yesterday.totalOmzet)} kemarin` : `${fRp(Number(salesSummary?.omzetKemarin || 0))} kemarin`;

  return [
    { label: "Hari Ini vs Kemarin", value: `${fRp(omzet)} dari ${trx} transaksi. Pembanding: ${yesterdayText}.` },
    { label: "Tren 7 Hari", value: `${fRp(last7?.totalOmzet || 0)} vs ${fRp(previous7?.totalOmzet || 0)}. Perubahan ${weeklyTrend}.` },
    { label: "Menu 7 Hari", value: topMenu },
    { label: "Jam Ramai Historis", value: peakHour },
    { label: "Pembayaran Dominan", value: dominant },
    { label: "Aksi Besok", value: peakHour !== "-" ? `Siapkan kasir dan printer sebelum ${peakHour.replace(" historis", "")}.` : "Mulai hari dengan cek kasir, QRIS, dan printer." },
  ];
};

export const buildOperationalChecklist = (salesSummary: Record<string, unknown> | null, history?: HistoricalSalesAnalysis) => {
  const peakHour = history?.bestHistoricalHour && history.bestHistoricalHour !== "-" ? history.bestHistoricalHour : String(salesSummary?.peakHour || "-");
  const topMenu = history?.last7Days.topMenu[0]?.name || (Array.isArray(salesSummary?.topMenu) && salesSummary?.topMenu.length > 0 ? String(salesSummary.topMenu[0]).split(":")[0] : "");
  const qrisDominant = history ? history.last7Days.qrisTotal > history.last7Days.cashTotal : Number(salesSummary?.qrisPercent || 0) > 50;

  const items = [
    peakHour !== "-" ? `Pastikan printer, kas kecil, dan area kasir siap sebelum ${peakHour}.` : "Cek printer, kas kecil, dan QRIS sebelum mulai shift.",
    topMenu ? `Tempatkan ${topMenu} sebagai pilihan yang mudah dilihat kasir berdasarkan minat 7 hari.` : "Pastikan daftar menu aktif sudah rapi sebelum jam operasional.",
    qrisDominant ? "Pastikan QRIS mudah dipindai karena pembayaran digital dominan dalam data historis." : "Siapkan uang pecahan kecil karena pembayaran tunai masih sering dipakai.",
  ];

  return items.map(sanitizeText);
};

export const buildTimeSalesWatch = (history: HistoricalSalesAnalysis) => {
  const omzetTrend = history.omzet7DayChangePercent === null ? "belum punya pembanding 7 hari sebelumnya" : `${history.omzet7DayChangePercent}%`;
  const trxTrend = history.transaction7DayChangePercent === null ? "belum punya pembanding 7 hari sebelumnya" : `${history.transaction7DayChangePercent}%`;

  return [
    `Omzet 7 hari terakhir ${fRp(history.last7Days.totalOmzet)}, perubahan ${omzetTrend} dibanding 7 hari sebelumnya.`,
    `Transaksi 7 hari terakhir ${history.last7Days.totalTransaksi}, perubahan ${trxTrend} dibanding 7 hari sebelumnya.`,
    history.bestHistoricalDay !== "-" ? `Hari paling ramai secara historis adalah ${history.bestHistoricalDay}, terutama sekitar ${history.bestHistoricalHour}.` : "Belum cukup data historis untuk menentukan hari dan jam paling ramai.",
    ...history.dayHourPattern.slice(0, 2),
  ];
};

export const buildCustomerInterestWatch = (sales: SalesArrayRow[]) => {
  const now = new Date();
  const currentStart = new Date(now);
  currentStart.setDate(currentStart.getDate() - 7);
  const previousStart = new Date(now);
  previousStart.setDate(previousStart.getDate() - 14);

  const current: Record<string, number> = {};
  const previous: Record<string, number> = {};

  sales.filter(isActiveSale).forEach((row) => {
    const date = getSaleDate(row);
    if (isNaN(date.getTime())) return;
    const target = date >= currentStart ? current : date >= previousStart ? previous : null;
    if (!target) return;
    parseSaleItems(row).forEach((item) => {
      target[item.name] = (target[item.name] || 0) + item.qty;
    });
  });

  const names = Array.from(new Set([...Object.keys(current), ...Object.keys(previous)]));
  const changes = names
    .map((name) => {
      const curr = current[name] || 0;
      const prev = previous[name] || 0;
      const diff = curr - prev;
      return { name, curr, prev, diff };
    })
    .filter((item) => item.curr > 0 || item.prev > 0)
    .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))
    .slice(0, 4);

  if (changes.length === 0) return ["Belum cukup data 14 hari untuk membaca perubahan minat pelanggan."];

  return changes.map((item) => {
    if (item.diff > 0) return `${item.name} naik dari ${item.prev} ke ${item.curr} porsi dalam 7 hari terakhir.`;
    if (item.diff < 0) return `${item.name} turun dari ${item.prev} ke ${item.curr} porsi dalam 7 hari terakhir.`;
    return `${item.name} stabil di ${item.curr} porsi dalam 7 hari terakhir.`;
  });
};

export const buildShiftSummary = (shifts: ShiftObjectRow[]) => {
  const latest = shifts[0];
  if (!latest) return "Belum ada shift tertutup untuk diringkas.";

  const tunai = Number(latest["Total Tunai"] || 0);
  const qris = Number(latest["Total QRIS"] || 0);
  const selisih = Number(latest["Selisih"] || 0);
  const voidCount = Number(latest["Void Count"] || 0);
  const dominant = tunai >= qris ? "tunai" : "QRIS";
  const condition = Math.abs(selisih) <= 50000 ? "stabil" : "perlu dicek ulang";

  return `Shift terakhir ${condition}. Pembayaran dominan ${dominant}, void tercatat ${voidCount} kali, dan selisih kas ${fRp(selisih)}.`;
};

export const buildSalesNarration = (sales: SalesObjectRow[], filterDate: string) => {
  const metrics = buildSalesMetrics(sales);
  if (metrics.totalTransaksi === 0) return `Belum ada transaksi pada periode ${filterDate}.`;

  const top = metrics.topMenu[0] ? `${metrics.topMenu[0].name} (${metrics.topMenu[0].qty} porsi)` : "belum terbaca";
  const payment = metrics.dominantPayment === "Cash" ? `tunai sebesar ${fRp(metrics.cashTotal)}` : `QRIS sebesar ${fRp(metrics.qrisTotal)}`;

  return `Pada periode ${filterDate}, penjualan menghasilkan ${fRp(metrics.totalOmzet)} dari ${metrics.totalTransaksi} transaksi. Menu paling diminati adalah ${top}, jam paling ramai berada di ${metrics.peakHour}, dan pembayaran dominan adalah ${payment}.`;
};

export const buildBasketPairing = (cart: ProductLite[], products: ProductLite[]) => {
  const available = products.filter((product) => product.available !== false);
  if (cart.length === 0) {
    const best = available.find((product) => product.bestSeller);
    return best ? `Mulai dari ${best.name}, lalu pasangkan dengan menu kategori berbeda.` : "";
  }

  const hasFood = cart.some((item) => item.category === "Makanan");
  const hasDrink = cart.some((item) => item.category === "Minuman");
  const hasPackage = cart.some((item) => item.isPackage);

  if (hasFood && !hasDrink) {
    const drink = available.find((product) => product.category === "Minuman" && !cart.some((item) => item.id === product.id));
    if (drink) return `${drink.name} cocok ditawarkan sebagai pendamping pesanan ini.`;
  }

  if (hasDrink && !hasFood) {
    const food = available.find((product) => product.category === "Makanan" && !cart.some((item) => item.id === product.id));
    if (food) return `${food.name} cocok ditawarkan sebagai pelengkap minuman.`;
  }

  if (!hasPackage) {
    const pack = available.find((product) => product.isPackage && !cart.some((item) => item.id === product.id));
    if (pack) return `Pertimbangkan tawarkan ${pack.name} bila pelanggan ingin pesanan lengkap.`;
  }

  return "Pesanan sudah cukup lengkap. Pastikan ulang jumlah item sebelum bayar.";
};
