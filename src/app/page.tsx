"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useAppStore } from "@/lib/store";
import { apiFetch } from "@/lib/api";
import { swalSuccess, swalError, swalConfirm, swalInfo } from "@/lib/utils";
import DashboardLayout from "@/components/DashboardLayout";
import Swal from "sweetalert2";
import {
  Loader2, Search, Plus, Minus, Trash2, Receipt,
  Image as ImageIcon, Banknote, CreditCard, Bluetooth,
  ShoppingCart, Clock, DoorOpen, DoorClosed, QrCode,
  Percent, CheckCircle2, AlertCircle, X, Sparkles
} from "lucide-react";
import { buildBasketPairing } from "@/lib/aiFeatures";

export default function POSPage() {
  const router = useRouter();
  const { user, cart, addToCart, removeFromCart, updateQty, clearCart, setWarungConfig, warungConfig, activeShift, setActiveShift, offlineQueue, addOfflineTransaction, removeOfflineTransaction } = useAppStore();
  const [mounted, setMounted] = useState(false);
  const [loadingData, setLoadingData] = useState(true);
  const [dataError, setDataError] = useState("");
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [activeCategory, setActiveCategory] = useState("Semua");
  const [searchQuery, setSearchQuery] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"Cash" | "QRIS">("Cash");
  const [processing, setProcessing] = useState(false);
  const [diskonGlobal, setDiskonGlobal] = useState("");
  const [diskonGlobalType, setDiskonGlobalType] = useState<"flat" | "persen">("flat");
  const [itemDiscounts, setItemDiscounts] = useState<Record<string | number, { amount: string; type: "flat" | "persen" }>>({});
  const [editingDiscount, setEditingDiscount] = useState<string | number | null>(null);
  const [catatan, setCatatan] = useState("");
  const [cartOpen, setCartOpen] = useState(false); // Mobile cart toggle

  useEffect(() => { setMounted(true); }, []);
  useEffect(() => {
    if (mounted && !user) router.push("/login");
    else if (mounted && user) fetchData();
  }, [user, mounted]);

  useEffect(() => {
    const handleOnline = async () => {
      if (offlineQueue.length > 0 && user) {
        swalInfo("Syncing", `Mengunggah ${offlineQueue.length} transaksi offline...`);
        let count = 0;
        for (const trx of offlineQueue) {
          try {
            const res = await apiFetch("simpanTransaksi", { data: trx });
            if (res.success) {
              removeOfflineTransaction(trx.idTrx);
              count++;
            }
          } catch {}
        }
        if (count > 0) swalSuccess("Sinkronisasi Selesai", `${count} transaksi berhasil diunggah.`);
      }
    };
    window.addEventListener("online", handleOnline);
    return () => window.removeEventListener("online", handleOnline);
  }, [offlineQueue, user]);

  const fetchData = async () => {
    setDataError("");
    try {
      const res = await apiFetch("getData");
      if (res.success) { 
        setProducts(res.data.items || []); 
        setCategories(res.data.categories || []); 
        setWarungConfig(res.data.warung); 
        if ('activeShift' in res.data) {
          setActiveShift(res.data.activeShift || null);
        }
      }
      else setDataError("API Error: " + (res.message || res.error || "Unknown"));
    } catch (e: any) { setDataError(e?.message || "Gagal terhubung ke server."); }
    finally { setLoadingData(false); }
  };

  if (!mounted || !user) return <div className="min-h-screen flex items-center justify-center bg-slate-50"><Loader2 className="w-8 h-8 animate-spin text-[#EF3924]" /></div>;

  const filteredProducts = (products || []).filter(p => {
    if (!p || typeof p !== "object") return false;
    const pName = String(p.name || "");
    const pCat = String(p.category || "");
    const mc = activeCategory === "Semua" || pCat === activeCategory;
    const ms = pName.toLowerCase().includes((searchQuery || "").toLowerCase());
    return mc && ms && p.available !== false;
  });

  const getItemDiscount = (item: any) => {
    if (!item || !item.id) return 0;
    const d = itemDiscounts[item.id];
    if (!d || !d.amount || Number(d.amount) <= 0) return 0;
    return d.type === "persen" ? Math.round((Number(item.price || 0) * Number(item.qty || 0) * Number(d.amount)) / 100) : Number(d.amount) * Number(item.qty || 0);
  };

  const safeCart = Array.isArray(cart) ? cart.filter(Boolean) : [];
  const subtotal = safeCart.reduce((s, i) => s + Number(i?.price || 0) * Number(i?.qty || 0), 0);
  const totalDiskonItem = safeCart.reduce((s, i) => s + getItemDiscount(i), 0);
  const afterItem = subtotal - totalDiskonItem;
  const gv = Number(diskonGlobal) || 0;
  const totalDiskonGlobal = diskonGlobalType === "persen" ? Math.round((afterItem * gv) / 100) : gv;
  const totalBayar = Math.max(0, afterItem - totalDiskonGlobal);
  const cartCount = safeCart.reduce((a, c) => a + Number(c?.qty || 0), 0);
  const basketPairing = useMemo(() => buildBasketPairing(safeCart, products || []), [safeCart, products]);

  const formatRp = (n: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);

  const handleBukaShift = async () => {
    const { value } = await Swal.fire({ title: "Buka Shift", input: "number", inputPlaceholder: "Modal awal (Rp)", showCancelButton: true, confirmButtonColor: "#EF3924", confirmButtonText: "Mulai Shift", cancelButtonText: "Batal" });
    if (!value) return;
    try {
      const res = await apiFetch("bukaShift", { email: user.email, modalAwal: Number(value) });
      if (res.success) { setActiveShift(res.shiftId); swalSuccess("Shift Dibuka!", `Modal Awal: ${formatRp(Number(value))}`); }
      else swalError("Gagal", res.message);
    } catch { swalError("Error", "Gagal terhubung ke server."); }
  };

  const handleTutupShift = async () => {
    const { value, isConfirmed } = await Swal.fire({ title: "Tutup Shift", text: "Hitung uang fisik di laci kasir", input: "number", inputPlaceholder: "Uang fisik (Rp)", showCancelButton: true, confirmButtonColor: "#EF3924", confirmButtonText: "Tutup Shift", cancelButtonText: "Batal" });
    if (!isConfirmed) return;
    
    const uangFisik = Number(value || 0);
    
    if (uangFisik === 0) {
      const confirmZero = await Swal.fire({
        title: "Peringatan Keras!",
        text: "Anda memasukkan angka Rp 0 pada Kas Aktual. Apakah Anda yakin tidak ada uang fisik sama sekali di laci?",
        icon: "warning",
        showCancelButton: true,
        confirmButtonColor: "#EF3924",
        cancelButtonColor: "#94a3b8",
        confirmButtonText: "Ya, Yakin",
        cancelButtonText: "Batal"
      });
      if (!confirmZero.isConfirmed) return;
    }

    try {
      const res = await apiFetch("tutupShift", { shiftId: activeShift, uangFisik });
      if (res.success) {
        const d = res.data;
        setActiveShift(null); clearCart();
        
        const formatRp = (n: number) => `Rp ${Number(n).toLocaleString("id-ID")}`;
        const dominantPayment = Number(d.totalTunai || 0) >= Number(d.totalQRIS || 0) ? "tunai" : "QRIS";
        const shiftCondition = Math.abs(Number(d.selisih || 0)) <= 50000 ? "stabil" : "perlu dicek ulang";
        const shiftSummary = `Ringkasan: Shift ${shiftCondition}. Pembayaran dominan ${dominantPayment}, void ${Number(d.voidCount || 0)} kali, selisih ${formatRp(d.selisih)}.`;
        const t = `LAPORAN TUTUP SHIFT\n${warungConfig?.name || "WNB KASIR"}\n${"=".repeat(32)}\nKasir: ${user?.nama || user?.email || "-"}\nWaktu Tutup: ${d.waktuTutup}\n${"-".repeat(32)}\nModal Awal: ${formatRp(d.modalAwal)}\nTotal Tunai: ${formatRp(d.totalTunai)}\nTotal QRIS: ${formatRp(d.totalQRIS)}\nPengeluaran: ${formatRp(d.totalPengeluaran || 0)}\nTotal Omzet: ${formatRp(d.totalSales)}\n${"-".repeat(32)}\nUang Fisik (Laci): ${formatRp(uangFisik)}\nSelisih: ${formatRp(d.selisih)}\n${"-".repeat(32)}\n${shiftSummary}\n${"=".repeat(32)}`;

        const result = await Swal.fire({ 
          icon: "success", 
          title: "Shift Ditutup!", 
          html: `<div style="text-align:left"><b>Omzet:</b> ${formatRp(d.totalSales)}<br><b>Tunai:</b> ${formatRp(d.totalTunai)}<br><b>QRIS:</b> ${formatRp(d.totalQRIS)}<br><b>Pengeluaran:</b> ${formatRp(d.totalPengeluaran || 0)}<br><b>Selisih:</b> <span style="color:${d.selisih >= 0 ? '#16a34a' : '#ef4444'}">${formatRp(d.selisih)}</span><div style="margin-top:10px;padding:10px;border-radius:10px;background:#f8fafc;color:#334155;font-size:12px;line-height:1.4;"><b>Ringkasan Shift:</b><br>${shiftSummary}</div></div>`, 
          showCancelButton: true,
          confirmButtonColor: "#EF3924",
          cancelButtonColor: "#94a3b8",
          confirmButtonText: "Cetak (RawBT)",
          cancelButtonText: "Tutup"
        });

        if (result.isConfirmed) {
          window.location.href = `intent:${encodeURI(t)}#Intent;scheme=rawbt;package=ru.a402d.rawbtprinter;end;`;
        }
      } else swalError("Gagal", res.message);
    } catch { swalError("Error", "Gagal terhubung."); }
  };

  const handleCheckout = () => {
    if (!activeShift) { swalInfo("Buka Shift Dulu", "Harap buka shift sebelum melakukan transaksi."); return; }
    if (cart.length === 0) return;
    if (paymentMethod === "QRIS") { showQrisPopup(); return; }
    showCashPopup();
  };

  const showCashPopup = async () => {
    const { value } = await Swal.fire({
      title: `Total: ${formatRp(totalBayar)}`,
      html: `
        <div style="margin-bottom: 16px; display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
          <button id="btn-uang-pas" class="swal2-confirm swal2-styled" style="margin:0; background-color:#f1f5f9; color:#334155; width:100%; font-size:14px; padding: 8px;">Uang Pas</button>
          <button id="btn-20k" class="swal2-confirm swal2-styled" style="margin:0; background-color:#f1f5f9; color:#334155; width:100%; font-size:14px; padding: 8px;">Rp 20.000</button>
          <button id="btn-50k" class="swal2-confirm swal2-styled" style="margin:0; background-color:#f1f5f9; color:#334155; width:100%; font-size:14px; padding: 8px;">Rp 50.000</button>
          <button id="btn-100k" class="swal2-confirm swal2-styled" style="margin:0; background-color:#f1f5f9; color:#334155; width:100%; font-size:14px; padding: 8px;">Rp 100.000</button>
        </div>
        <input id="uang-input" type="number" class="swal2-input" placeholder="Uang diterima (Rp)" style="margin-top:0; max-width: 100%; width: 100%; box-sizing: border-box;">
      `,
      showCancelButton: true, confirmButtonColor: "#EF3924", confirmButtonText: "Bayar", cancelButtonText: "Batal",
      didOpen: () => {
        const input = document.getElementById("uang-input") as HTMLInputElement;
        document.getElementById("btn-uang-pas")?.addEventListener("click", () => { input.value = totalBayar.toString(); });
        document.getElementById("btn-20k")?.addEventListener("click", () => { input.value = "20000"; });
        document.getElementById("btn-50k")?.addEventListener("click", () => { input.value = "50000"; });
        document.getElementById("btn-100k")?.addEventListener("click", () => { input.value = "100000"; });
      },
      preConfirm: () => {
        const input = document.getElementById("uang-input") as HTMLInputElement;
        if (!input.value || Number(input.value) < totalBayar) {
          Swal.showValidationMessage(`Minimal ${formatRp(totalBayar)}`);
          return false;
        }
        return input.value;
      }
    });
    if (!value) return;
    const uang = Number(value);
    const kembali = uang - totalBayar;
    await processPayment("Cash", uang, kembali);
  };

  const showQrisPopup = async () => {
    const result = await Swal.fire({
      title: `Scan QRIS`,
      html: `<p style="margin-bottom:8px">Total: <b>${formatRp(totalBayar)}</b></p>${warungConfig?.qris ? `<img src="${warungConfig.qris}" style="max-height:240px;margin:0 auto;border-radius:12px;border:1px solid #e2e8f0" />` : '<p style="color:#94a3b8">Upload QRIS di Pengaturan</p>'}`,
      showCancelButton: true, confirmButtonColor: "#EF3924", confirmButtonText: "Sudah Bayar", cancelButtonText: "Batal", width: 380,
    });
    if (result.isConfirmed) await processPayment("QRIS", totalBayar, 0);
  };

  const processPayment = async (metode: string, uang: number, kembali: number) => {
    setProcessing(true);
    try {
      const payload: any = { items: cart, subtotal, diskon: totalDiskonItem + totalDiskonGlobal, total: totalBayar, metode, uangDiterima: uang, kembalian: kembali, kasir: user.nama || user.email, shiftId: activeShift, diskonItem: totalDiskonItem, diskonGlobal: totalDiskonGlobal, catatan };
      const res = await apiFetch("simpanTransaksi", { data: payload });
      if (res.success || res.isOffline) {
        if (res.isOffline) {
          payload.idTrx = `OFF-${Date.now()}`;
          payload.waktu = new Date().toISOString();
          addOfflineTransaction(payload);
          Swal.fire({ title: "Disimpan Offline", text: "Transaksi disimpan lokal & akan diunggah saat online.", icon: "info", confirmButtonColor: "#EF3924", timer: 2000 });
        }
        clearCart();
        setCatatan("");
        const idTransaksi = res.isOffline ? payload.idTrx : res.idTrx;
        const waktu = new Date().toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" }) + " " + new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
        const shopName = warungConfig?.name || "WNB KASIR";
        const kasirName = user.nama || user.email;
        
        // Smart Receipt Helpers (Tanpa Emoji)
        const getSmartGreeting = () => {
          const hour = new Date().getHours();
          if (hour >= 5 && hour < 10) return "Selamat sarapan! Semoga harimu menyenangkan.";
          if (hour >= 10 && hour < 15) return "Selamat makan siang! Selamat menikmati hidangan.";
          if (hour >= 15 && hour < 18) return "Selamat bersantai dan rehat sore.";
          if (hour >= 18 && hour < 22) return "Selamat makan malam bersama keluarga.";
          return "Terima kasih banyak sudah mampir.";
        };

        const getSmartRecommendation = (cartItems: any[], allProducts: any[]) => {
          const hasFood = cartItems.some(i => i.category === "Makanan");
          const hasDrink = cartItems.some(i => i.category === "Minuman");
          
          if (hasFood && !hasDrink) {
            const drink = allProducts.find(p => p.category === "Minuman" && p.available);
            if (drink) return `Saran: Pas dipadukan dengan ${drink.name}.`;
            return "Saran: Pas dipadukan dengan minuman segar.";
          }
          
          const totalQty = cartItems.reduce((acc, item) => acc + item.qty, 0);
          if (totalQty >= 4) {
            return "Terima kasih atas pesanan besarnya.";
          }
          
          return null;
        };

        const smartGreeting = getSmartGreeting();
        const smartRec = getSmartRecommendation(cart, products);

        // Build item lines for print text
        const itemLines = cart.map(i => {
          const disc = getItemDiscount(i);
          let line = `${i.name}  ${i.qty}x ${formatRp(i.price)} = ${formatRp(i.price * i.qty)}`;
          if (disc > 0) line += `\n  Diskon: -${formatRp(disc)}`;
          return line;
        }).join("\n");

        let printText = `${shopName}\n${"=".repeat(32)}\n${waktu}\nKasir: ${kasirName}\nNo: ${idTransaksi}\n${"-".repeat(32)}\n${itemLines}\n${"-".repeat(32)}\nSubtotal: ${formatRp(subtotal)}${totalDiskonItem > 0 ? `\nDiskon Item: -${formatRp(totalDiskonItem)}` : ""}${totalDiskonGlobal > 0 ? `\nDiskon Global: -${formatRp(totalDiskonGlobal)}` : ""}\nTOTAL: ${formatRp(totalBayar)}\n${"-".repeat(32)}\nBayar (${metode}): ${formatRp(uang)}${kembali > 0 ? `\nKembali: ${formatRp(kembali)}` : ""}`;
        if (catatan) printText += `\n\nCatatan:\n${catatan}`;
        printText += `\n${"=".repeat(32)}\n${smartGreeting}`;
        if (smartRec) printText += `\n${smartRec}`;
        printText += `\n${"=".repeat(32)}\n${warungConfig?.footer || "Terima Kasih!"}`;
        
        // Build visual receipt HTML
        const itemRowsHtml = cart.map(i => {
          const disc = getItemDiscount(i);
          const d = itemDiscounts[i.id];
          const discLabel = d && Number(d.amount) > 0 ? (d.type === "persen" ? `${d.amount}%` : formatRp(Number(d.amount))) : "";
          return `
            <div style="padding:4px 0;">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;">
                <span style="flex:1;font-weight:600;color:#1e293b;">${i.name}</span>
              </div>
              <div style="display:flex;justify-content:space-between;color:#64748b;font-size:11px;padding-left:8px;">
                <span>${i.qty} x ${formatRp(i.price)}</span>
                <span style="font-weight:600;color:#334155;">${formatRp(i.price * i.qty)}</span>
              </div>
              ${disc > 0 ? `<div style="display:flex;justify-content:space-between;color:#EF3924;font-size:10px;padding-left:8px;">
                <span>Diskon ${discLabel}</span>
                <span>-${formatRp(disc)}</span>
              </div>` : ""}
            </div>`;
        }).join("");

        const previewHtml = `
          <div style="background:#f8fafc;padding:12px;border-radius:12px;">
            <div style="background:#fff;padding:16px 14px;border:1px dashed #cbd5e1;border-radius:8px;font-family:'Courier New',monospace;font-size:12px;color:#334155;line-height:1.5;max-height:55vh;overflow-y:auto;">
              
              <div style="text-align:center;padding-bottom:10px;border-bottom:2px dashed #e2e8f0;">
                <div style="font-size:16px;font-weight:900;color:#0f172a;letter-spacing:1px;">${shopName}</div>
                ${warungConfig?.address ? `<div style="font-size:10px;color:#94a3b8;margin-top:2px;">${warungConfig.address}</div>` : ""}
              </div>
              
              <div style="padding:8px 0;border-bottom:1px dashed #e2e8f0;font-size:11px;color:#64748b;">
                <div style="display:flex;justify-content:space-between;"><span>Tanggal</span><span style="color:#334155;font-weight:600;">${waktu}</span></div>
                <div style="display:flex;justify-content:space-between;"><span>Kasir</span><span style="color:#334155;font-weight:600;">${kasirName}</span></div>
                <div style="display:flex;justify-content:space-between;"><span>No. Trx</span><span style="color:#334155;font-weight:600;">${idTransaksi}</span></div>
              </div>
              
              <div style="padding:6px 0;border-bottom:1px dashed #e2e8f0;">
                ${itemRowsHtml}
              </div>
              
              <div style="padding:8px 0;font-size:11px;border-bottom:${(totalDiskonItem > 0 || totalDiskonGlobal > 0) ? "1px dashed #e2e8f0" : "none"};">
                <div style="display:flex;justify-content:space-between;"><span>Subtotal</span><span style="font-weight:600;">${formatRp(subtotal)}</span></div>
                ${totalDiskonItem > 0 ? `<div style="display:flex;justify-content:space-between;color:#EF3924;"><span>Diskon Item</span><span>-${formatRp(totalDiskonItem)}</span></div>` : ""}
                ${totalDiskonGlobal > 0 ? `<div style="display:flex;justify-content:space-between;color:#EF3924;"><span>Diskon Global${diskonGlobalType === "persen" ? ` (${diskonGlobal}%)` : ""}</span><span>-${formatRp(totalDiskonGlobal)}</span></div>` : ""}
              </div>

              <div style="padding:8px 0;border-bottom:2px dashed #e2e8f0;">
                <div style="display:flex;justify-content:space-between;font-size:14px;font-weight:900;color:#0f172a;">
                  <span>TOTAL</span><span>${formatRp(totalBayar)}</span>
                </div>
                <div style="display:flex;justify-content:space-between;font-size:11px;color:#64748b;margin-top:4px;">
                  <span>Bayar (${metode})</span><span style="font-weight:600;">${formatRp(uang)}</span>
                </div>
                ${kembali > 0 ? `<div style="display:flex;justify-content:space-between;font-size:13px;color:#EF3924;font-weight:900;margin-top:2px;">
                  <span>Kembalian</span><span>${formatRp(kembali)}</span>
                </div>` : ""}
                ${catatan ? `<div style="margin-top:8px;padding-top:8px;border-top:1px dashed #e2e8f0;text-align:left;font-size:11px;color:#64748b;">
                  <span>Catatan:</span><br/><i style="color:#334155">${catatan}</i>
                </div>` : ""}
              </div>

              <div style="text-align:center;font-size:10px;color:#475569;margin-top:8px;padding-top:6px;border-top:1px dashed #e2e8f0;">
                <div style="font-weight:600;">${smartGreeting}</div>
                ${smartRec ? `<div style="font-style:italic;color:#64748b;margin-top:2px;">${smartRec}</div>` : ""}
              </div>
              
              <div style="text-align:center;font-size:10px;color:#94a3b8;margin-top:8px;font-style:italic;">
                ${warungConfig?.footer || "Terima Kasih!"}
              </div>
            </div>
          </div>
        `;

        clearCart(); setDiskonGlobal(""); setItemDiscounts({}); setCartOpen(false);
        const result = await Swal.fire({ 
          icon: "success", 
          title: "Transaksi Berhasil!", 
          html: previewHtml, 
          showCancelButton: true,
          confirmButtonColor: "#EF3924", 
          cancelButtonColor: "#94a3b8",
          confirmButtonText: "Cetak (RawBT)",
          cancelButtonText: "Tutup" 
        });
        
        if (result.isConfirmed) {
          window.location.href = `intent:${encodeURI(printText)}#Intent;scheme=rawbt;package=ru.a402d.rawbtprinter;end;`;
        }
      } else swalError("Gagal", res.message);
    } catch { swalError("Error", "Terjadi kesalahan jaringan."); }
    finally { setProcessing(false); }
  };

  return (
    <DashboardLayout>
      {/* Produk Area */}
      <div className="flex-1 flex flex-col h-full bg-slate-50 min-w-0">
        <div className="h-14 flex items-center justify-between px-4 lg:px-6 bg-white border-b border-slate-200 shrink-0 gap-2">
          <div className="flex items-center gap-2 shrink-0">
            <h2 className="text-base lg:text-lg font-black text-slate-800 hidden sm:block">Pilih Menu</h2>
            {activeShift ? (
              <button onClick={handleTutupShift} className="flex items-center gap-1 bg-green-50 text-green-600 border border-green-200 px-2.5 py-1 rounded-full text-[11px] font-black">
                <DoorOpen className="w-3 h-3" /> Shift Aktif
              </button>
            ) : (
              <button onClick={handleBukaShift} className="flex items-center gap-1 bg-amber-50 text-amber-600 border border-amber-200 px-2.5 py-1 rounded-full text-[11px] font-black animate-pulse">
                <Clock className="w-3 h-3" /> Buka Shift
              </button>
            )}
          </div>
          <div className="relative flex-1 max-w-[220px] z-10">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input type="text" inputMode="search" autoComplete="off" placeholder="Cari menu..." value={searchQuery} onChange={(e) => { setSearchQuery(e.target.value); if (e.target.value) setActiveCategory("Semua"); }}
              className="w-full bg-slate-50 border border-slate-200 rounded-full py-2 pl-8 pr-3 text-xs font-bold text-slate-700 focus:outline-none focus:border-[#EF3924] transition-all" />
          </div>
        </div>

        <div className="px-4 lg:px-6 py-2.5 flex gap-1.5 overflow-x-auto no-scrollbar shrink-0">
          {categories.map((cat) => (
            <button key={cat} onClick={() => setActiveCategory(cat)}
              className={`px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider whitespace-nowrap transition-all ${activeCategory === cat ? "bg-[#EF3924] text-white shadow-md shadow-[#EF3924]/20" : "bg-white text-slate-500 border border-slate-200"}`}>{cat}</button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto px-4 lg:px-6 pb-4">
          {loadingData ? <div className="h-full flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-slate-300" /></div>
          : dataError ? (
            <div className="h-full flex flex-col items-center justify-center text-red-400 p-8">
              <AlertCircle className="w-10 h-10 mb-2 opacity-50" />
              <p className="font-bold text-sm text-center mb-1">Gagal memuat produk</p>
              <p className="text-[11px] text-center text-slate-400 max-w-xs mb-3">{dataError}</p>
              <button onClick={() => { setLoadingData(true); fetchData(); }} className="bg-[#EF3924] text-white px-4 py-2 rounded-xl text-xs font-bold">Coba Lagi</button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5">
              {filteredProducts.map((p) => (
                <div key={p.id} onClick={() => { addToCart(p); if (window.innerWidth < 768) setCartOpen(true); }}
                  className="bg-white p-1.5 rounded-xl border border-slate-100 shadow-sm hover:shadow-lg hover:border-[#EF3924]/30 transition-all cursor-pointer group flex flex-col">
                  <div className="aspect-square bg-slate-50 rounded-lg mb-1.5 overflow-hidden flex items-center justify-center relative">
                    {p.image ? <img src={p.image} alt={p.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform" /> : <ImageIcon className="w-6 h-6 text-slate-200" />}
                    {p.bestSeller && <span className="absolute top-1 right-1 bg-[#EF3924] text-white text-[7px] font-black uppercase px-1.5 py-0.5 rounded-full">Hot</span>}
                    {p.isPackage && <span className="absolute top-1 left-1 bg-purple-500 text-white text-[7px] font-black uppercase px-1.5 py-0.5 rounded-full">Paket</span>}
                  </div>
                  <div className="px-1 pb-1 flex-1 flex flex-col">
                    <p className="font-bold text-[11px] text-slate-800 leading-tight mb-0.5 line-clamp-2 flex-1">{p.name}</p>
                    <p className="text-[#EF3924] font-black text-xs">{formatRp(p.price)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Mobile Cart FAB */}
      {!cartOpen && (
        <button onClick={() => setCartOpen(true)}
          className="fixed bottom-6 right-6 z-30 w-14 h-14 bg-[#EF3924] text-white rounded-full shadow-2xl shadow-[#EF3924]/40 flex items-center justify-center lg:hidden">
          <ShoppingCart className="w-6 h-6" />
          {cartCount > 0 && <span className="absolute -top-1 -right-1 w-6 h-6 bg-white text-[#EF3924] text-[10px] font-black rounded-full flex items-center justify-center border-2 border-[#EF3924]">{cartCount}</span>}
        </button>
      )}

      {/* Cart Overlay Mobile */}
      {cartOpen && <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setCartOpen(false)} />}

      {/* Cart Sidebar */}
      <div className={`fixed lg:static inset-y-0 right-0 z-40 w-[340px] lg:w-[350px] bg-white border-l border-slate-200 flex flex-col shrink-0 transition-transform duration-300 lg:translate-x-0 ${cartOpen ? "translate-x-0" : "translate-x-full"}`}>
        <div className="h-14 flex items-center justify-between px-4 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-2">
            <Receipt className="w-4 h-4 text-slate-800" />
            <h2 className="text-base font-black text-slate-800">Pesanan</h2>
          </div>
          <div className="flex items-center gap-2">
            <span className="bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full text-[10px] font-black">{cartCount} Item</span>
            <button onClick={() => setCartOpen(false)} className="lg:hidden text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-slate-300">
              <ShoppingCart className="w-12 h-12 mb-2 opacity-20" /><p className="font-bold text-xs">Kosong</p>
            </div>
          ) : cart.map((item) => {
            const disc = itemDiscounts[item.id]; const da = getItemDiscount(item);
            return (
              <div key={item.id} className="bg-slate-50 border border-slate-100 rounded-xl p-2.5 space-y-1">
                <div className="flex gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-xs text-slate-800 truncate">{item.name}</p>
                    <p className="text-[#EF3924] font-black text-[11px]">{formatRp(item.price)} × {item.qty} = {formatRp(item.price * item.qty)}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <button onClick={() => removeFromCart(item.id)} className="text-slate-300 hover:text-red-500"><Trash2 className="w-3 h-3" /></button>
                    <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg">
                      <button onClick={() => updateQty(item.id, -1)} className="w-6 h-6 flex items-center justify-center text-slate-500 hover:bg-slate-100"><Minus className="w-2.5 h-2.5" /></button>
                      <span className="text-[10px] font-black w-3 text-center">{item.qty}</span>
                      <button onClick={() => updateQty(item.id, 1)} className="w-6 h-6 flex items-center justify-center text-slate-500 hover:bg-slate-100"><Plus className="w-2.5 h-2.5" /></button>
                    </div>
                  </div>
                </div>
                {editingDiscount === item.id ? (
                  <div className="flex items-center gap-1 bg-amber-50 rounded-lg p-1 border border-amber-100">
                    <input type="number" placeholder="0" value={disc?.amount || ""}
                      onChange={e => setItemDiscounts(p => ({ ...p, [item.id]: { amount: e.target.value, type: disc?.type || "flat" } }))}
                      className="flex-1 bg-white border border-amber-200 rounded px-2 py-1 text-[10px] font-bold focus:outline-none w-12" />
                    <select value={disc?.type || "flat"} onChange={e => setItemDiscounts(p => ({ ...p, [item.id]: { amount: disc?.amount || "", type: e.target.value as any } }))}
                      className="bg-white border border-amber-200 rounded px-1 py-1 text-[10px] font-bold focus:outline-none"><option value="flat">Rp</option><option value="persen">%</option></select>
                    <button onClick={() => setEditingDiscount(null)} className="text-amber-600 bg-amber-100 rounded p-0.5"><CheckCircle2 className="w-3.5 h-3.5" /></button>
                  </div>
                ) : (
                  <button onClick={() => setEditingDiscount(item.id)} className="text-[10px] font-bold text-amber-500 flex items-center gap-0.5">
                    <Percent className="w-3 h-3" /> {da > 0 ? `Diskon: -${formatRp(da)}` : "Tambah Diskon"}
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <div className="p-3 bg-white border-t border-slate-100 space-y-2 shrink-0">
          {basketPairing && (
            <div className="bg-blue-50 border border-blue-100 rounded-xl px-3 py-2 flex items-start gap-2">
              <Sparkles className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-[9px] font-black text-blue-700 uppercase tracking-wider">Smart Pairing</p>
                <p className="text-[11px] font-bold text-blue-900 leading-snug">{basketPairing}</p>
              </div>
            </div>
          )}
          {cart.length > 0 && (
            <div className="flex items-center gap-1.5 bg-amber-50 rounded-lg px-2.5 py-1.5 border border-amber-100">
              <Percent className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span className="text-[10px] font-bold text-amber-600 shrink-0">Diskon:</span>
              <input type="number" placeholder="0" value={diskonGlobal} onChange={e => setDiskonGlobal(e.target.value)}
                className="flex-1 bg-white border border-amber-200 rounded px-2 py-1 text-[10px] font-bold text-center focus:outline-none w-12" />
              <select value={diskonGlobalType} onChange={e => setDiskonGlobalType(e.target.value as any)}
                className="bg-white border border-amber-200 rounded px-1 py-1 text-[10px] font-bold focus:outline-none"><option value="flat">Rp</option><option value="persen">%</option></select>
            </div>
          )}
          {cart.length > 0 && (
            <textarea
              placeholder="Catatan pesanan..."
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-[11px] text-slate-700 focus:outline-none focus:border-[#EF3924] resize-none"
              rows={2}
            />
          )}
          <div className="space-y-0.5 text-[11px]">
            <div className="flex justify-between text-slate-500"><span>Subtotal</span><span className="font-bold">{formatRp(subtotal)}</span></div>
            {totalDiskonItem > 0 && <div className="flex justify-between text-amber-500"><span>Diskon Item</span><span>-{formatRp(totalDiskonItem)}</span></div>}
            {totalDiskonGlobal > 0 && <div className="flex justify-between text-amber-500"><span>Diskon Global</span><span>-{formatRp(totalDiskonGlobal)}</span></div>}
            <div className="flex justify-between text-slate-800 text-base pt-1 border-t border-slate-100"><span className="font-bold">Total</span><span className="font-black">{formatRp(totalBayar)}</span></div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => setPaymentMethod("Cash")} className={`py-2 rounded-xl font-bold flex items-center justify-center gap-1 text-xs border-2 transition-all ${paymentMethod === "Cash" ? "bg-[#EF3924]/10 border-[#EF3924] text-[#EF3924]" : "bg-white border-slate-100 text-slate-400"}`}><Banknote className="w-4 h-4" /> Tunai</button>
            <button onClick={() => setPaymentMethod("QRIS")} className={`py-2 rounded-xl font-bold flex items-center justify-center gap-1 text-xs border-2 transition-all ${paymentMethod === "QRIS" ? "bg-blue-50 border-blue-500 text-blue-600" : "bg-white border-slate-100 text-slate-400"}`}><CreditCard className="w-4 h-4" /> QRIS</button>
          </div>
          {!activeShift && <p className="text-[10px] font-bold text-amber-500 bg-amber-50 rounded-lg px-2 py-1.5 text-center">Buka shift dulu</p>}
          <button disabled={cart.length === 0 || processing} onClick={handleCheckout}
            className="w-full bg-[#EF3924] text-white rounded-xl py-3 font-black uppercase tracking-widest shadow-lg shadow-[#EF3924]/30 hover:brightness-110 transition-all disabled:opacity-50 flex items-center justify-center gap-2 text-sm">
            {processing ? <Loader2 className="w-5 h-5 animate-spin" /> : <><Bluetooth className="w-4 h-4" /> Bayar &amp; Cetak</>}
          </button>
        </div>
      </div>
    </DashboardLayout>
  );
}
