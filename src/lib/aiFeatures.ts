// AI Features Helper: Formats sales metrics, historical comparison, daily brief, and anomaly detection.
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

export interface PeriodSalesAnalysis {
  label: string;
  previousLabel: string;
  current: SalesMetrics;
  previous: SalesMetrics;
  bestCurrentHour: string;
  bestHistoricalHour: string;
  bestHistoricalDay: string;
  omzetChangePercent: number | null;
  transactionChangePercent: number | null;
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

const endOfDay = (date: Date) => {
  const copy = new Date(date);
  copy.setHours(23, 59, 59, 999);
  return copy;
};

const startOfWeek = (date: Date) => {
  const copy = startOfDay(date);
  const day = copy.getDay() || 7;
  copy.setDate(copy.getDate() - day + 1);
  return copy;
};

const startOfMonth = (date: Date) => new Date(date.getFullYear(), date.getMonth(), 1);
const endOfMonth = (date: Date) => new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59, 999);

const addDays = (date: Date, days: number) => {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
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

const getPeriodRange = (filterDate: string, customDate?: string) => {
  const now = new Date();
  const todayStart = startOfDay(now);
  const selectedCustomDate = customDate ? parseDateStr(customDate) : null;

  if (filterDate === "Hari Ini") {
    return {
      label: "Hari Ini",
      previousLabel: "Kemarin",
      currentStart: todayStart,
      currentEnd: now,
      previousStart: startOfDay(addDays(now, -1)),
      previousEnd: endOfDay(addDays(now, -1)),
    };
  }

  if (filterDate === "Kemarin") {
    return {
      label: "Kemarin",
      previousLabel: "Hari Sebelumnya",
      currentStart: startOfDay(addDays(now, -1)),
      currentEnd: endOfDay(addDays(now, -1)),
      previousStart: startOfDay(addDays(now, -2)),
      previousEnd: endOfDay(addDays(now, -2)),
    };
  }

  if (filterDate === "Minggu Ini") {
    const currentStart = startOfWeek(now);
    return {
      label: "Minggu Ini",
      previousLabel: "Minggu Lalu",
      currentStart,
      currentEnd: now,
      previousStart: addDays(currentStart, -7),
      previousEnd: new Date(currentStart.getTime() - 1),
    };
  }

  if (filterDate === "Bulan Ini") {
    const currentStart = startOfMonth(now);
    const previousStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const previousMonthEnd = endOfMonth(previousStart);
    const equivalentDay = Math.min(now.getDate(), previousMonthEnd.getDate());
    const previousEnd = new Date(
      previousStart.getFullYear(),
      previousStart.getMonth(),
      equivalentDay,
      now.getHours(),
      now.getMinutes(),
      now.getSeconds(),
      now.getMilliseconds()
    );
    return {
      label: "Bulan Ini",
      previousLabel: `1-${equivalentDay} Bulan Lalu`,
      currentStart,
      currentEnd: now,
      previousStart,
      previousEnd,
    };
  }

  if (filterDate === "Pilih Tanggal" && selectedCustomDate && !isNaN(selectedCustomDate.getTime())) {
    return {
      label: selectedCustomDate.toLocaleDateString("id-ID"),
      previousLabel: "Tanggal Sebelumnya",
      currentStart: startOfDay(selectedCustomDate),
      currentEnd: endOfDay(selectedCustomDate),
      previousStart: startOfDay(addDays(selectedCustomDate, -1)),
      previousEnd: endOfDay(addDays(selectedCustomDate, -1)),
    };
  }

  return {
    label: "Semua Waktu",
    previousLabel: "Pembanding",
    currentStart: new Date(0),
    currentEnd: now,
    previousStart: new Date(0),
    previousEnd: new Date(0),
  };
};

const rowsInRange = (sales: Array<SalesArrayRow | SalesObjectRow>, start: Date, end: Date) =>
  sales.filter((row) => {
    if (!isActiveSale(row)) return false;
    const date = getSaleDate(row);
    return !isNaN(date.getTime()) && date >= start && date <= end;
  });

export const buildPeriodSalesAnalysis = (
  sales: Array<SalesArrayRow | SalesObjectRow>,
  filterDate: string,
  customDate?: string
): PeriodSalesAnalysis => {
  const range = getPeriodRange(filterDate, customDate);
  const activeSales = sales.filter(isActiveSale);
  const currentRows = rowsInRange(activeSales, range.currentStart, range.currentEnd);
  const previousRows = filterDate === "Semua Waktu" ? [] : rowsInRange(activeSales, range.previousStart, range.previousEnd);
  const historical = buildHistoricalSalesAnalysis(activeSales);
  const current = buildSalesMetrics(currentRows);
  const previous = buildSalesMetrics(previousRows);

  return {
    label: range.label,
    previousLabel: range.previousLabel,
    current,
    previous,
    bestCurrentHour: current.peakHour,
    bestHistoricalHour: historical.bestHistoricalHour,
    bestHistoricalDay: historical.bestHistoricalDay,
    omzetChangePercent: filterDate === "Semua Waktu" ? null : percentChange(current.totalOmzet, previous.totalOmzet),
    transactionChangePercent: filterDate === "Semua Waktu" ? null : percentChange(current.totalTransaksi, previous.totalTransaksi),
    dayHourPattern: historical.dayHourPattern,
  };
};

export const buildDailyBrief = (period: PeriodSalesAnalysis) => {
  const topMenu = period.current.topMenu[0] ? `${period.current.topMenu[0].name}: ${period.current.topMenu[0].qty} porsi` : "-";
  const currentText = period.current.totalTransaksi > 0
    ? `${fRp(period.current.totalOmzet)} dari ${period.current.totalTransaksi} transaksi`
    : `Belum ada transaksi pada ${period.label}`;
  const compareText = period.previous.totalTransaksi > 0
    ? `${fRp(period.previous.totalOmzet)} dari ${period.previous.totalTransaksi} transaksi`
    : `Belum ada data ${period.previousLabel}`;
  const trendText = period.omzetChangePercent === null
    ? "Belum ada pembanding sepadan"
    : `${period.omzetChangePercent}% vs ${period.previousLabel}`;
  const payment = period.current.totalTransaksi > 0 ? `${period.current.dominantPayment} pada ${period.label}` : "-";

  return [
    { label: "Periode Aktif", value: currentText },
    { label: `Pembanding`, value: compareText },
    { label: "Tren Omzet", value: trendText },
    { label: "Menu Periode Ini", value: topMenu },
    { label: "Jam Ramai Periode", value: period.bestCurrentHour !== "-" ? period.bestCurrentHour : "-" },
    { label: "Pembayaran Dominan", value: payment },
  ];
};

export const buildOperationalChecklist = (period: PeriodSalesAnalysis) => {
  const peakHour = period.bestCurrentHour !== "-" ? period.bestCurrentHour : period.bestHistoricalHour;
  const topMenu = period.current.topMenu[0]?.name || "";
  const qrisDominant = period.current.totalTransaksi > 0
    ? period.current.qrisTotal > period.current.cashTotal
    : false;

  const items = [
    peakHour !== "-" ? `Pastikan printer, kas kecil, dan area kasir siap sebelum ${peakHour}.` : "Cek printer, kas kecil, dan QRIS sebelum mulai shift.",
    topMenu ? `Tempatkan ${topMenu} sebagai pilihan yang mudah dilihat kasir berdasarkan periode aktif.` : "Pastikan daftar menu aktif sudah rapi sebelum jam operasional.",
    qrisDominant ? "Pastikan QRIS mudah dipindai karena pembayaran digital dominan pada periode aktif." : "Siapkan uang pecahan kecil karena pembayaran tunai masih sering dipakai.",
  ];

  return items.map(sanitizeText);
};

export const buildTimeSalesWatch = (period: PeriodSalesAnalysis) => {
  const omzetTrend = period.omzetChangePercent === null ? "belum punya pembanding sepadan" : `${period.omzetChangePercent}%`;
  const trxTrend = period.transactionChangePercent === null ? "belum punya pembanding sepadan" : `${period.transactionChangePercent}%`;

  return [
    `${period.label}: omzet ${fRp(period.current.totalOmzet)}, perubahan ${omzetTrend} dibanding ${period.previousLabel}.`,
    `${period.label}: ${period.current.totalTransaksi} transaksi, perubahan ${trxTrend} dibanding ${period.previousLabel}.`,
    period.bestCurrentHour !== "-" ? `Jam paling ramai pada ${period.label} adalah ${period.bestCurrentHour}.` : `Belum ada jam ramai pada ${period.label}.`,
    period.bestHistoricalDay !== "-" ? `Pola historis teramai: ${period.bestHistoricalDay} sekitar ${period.bestHistoricalHour}.` : "Belum cukup data historis untuk menentukan pola ramai.",
  ];
};

export const buildCustomerInterestWatch = (sales: Array<SalesArrayRow | SalesObjectRow>) => {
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

export const buildBasketPairing = (cart: ProductLite[] = [], products: ProductLite[] = []) => {
  const safeProducts = Array.isArray(products) ? products.filter(Boolean) : [];
  const safeCart = Array.isArray(cart) ? cart.filter(Boolean) : [];
  const available = safeProducts.filter((product) => product && typeof product === "object" && product.available !== false);
  if (safeCart.length === 0) {
    const best = available.find((product) => product?.bestSeller);
    return best && best.name ? `Mulai dari ${best.name}, lalu pasangkan dengan menu kategori berbeda.` : "";
  }

  const hasFood = safeCart.some((item) => String(item?.category || "") === "Makanan");
  const hasDrink = safeCart.some((item) => String(item?.category || "") === "Minuman");
  const hasPackage = safeCart.some((item) => Boolean(item?.isPackage));

  if (hasFood && !hasDrink) {
    const drink = available.find((product) => String(product?.category || "") === "Minuman" && !safeCart.some((item) => item?.id === product?.id));
    if (drink && drink.name) return `${drink.name} cocok ditawarkan sebagai pendamping pesanan ini.`;
  }

  if (hasDrink && !hasFood) {
    const food = available.find((product) => String(product?.category || "") === "Makanan" && !safeCart.some((item) => item?.id === product?.id));
    if (food && food.name) return `${food.name} cocok ditawarkan sebagai pelengkap minuman.`;
  }

  if (!hasPackage) {
    const pack = available.find((product) => Boolean(product?.isPackage) && !safeCart.some((item) => item?.id === product?.id));
    if (pack && pack.name) return `Pertimbangkan tawarkan ${pack.name} bila pelanggan ingin pesanan lengkap.`;
  }

  return "Pesanan sudah cukup lengkap. Pastikan ulang jumlah item sebelum bayar.";
};
