"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAppStore } from "@/lib/store";
import { apiFetch } from "@/lib/api";
import DashboardLayout from "@/components/DashboardLayout";
import {
  Loader2, Search, Plus, Minus, Trash2, Receipt,
  Image as ImageIcon, Banknote, CreditCard, Bluetooth,
  ShoppingCart, Clock, DoorOpen, DoorClosed, QrCode,
  Percent, CheckCircle2, AlertCircle, X
} from "lucide-react";

export default function POSPage() {
  const router = useRouter();
  const { user, cart, addToCart, removeFromCart, updateQty, clearCart, setWarungConfig, warungConfig, activeShift, setActiveShift } = useAppStore();
  const [mounted, setMounted] = useState(false);

  const [loadingData, setLoadingData] = useState(true);
  const [dataError, setDataError] = useState("");
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [activeCategory, setActiveCategory] = useState("Semua");
  const [searchQuery, setSearchQuery] = useState("");

  // Checkout State
  const [paymentMethod, setPaymentMethod] = useState<"Cash" | "QRIS">("Cash");
  const [uangDiterima, setUangDiterima] = useState<string>("");
  const [processing, setProcessing] = useState(false);

  // Discount State
  const [diskonGlobal, setDiskonGlobal] = useState<string>("");
  const [diskonGlobalType, setDiskonGlobalType] = useState<"flat" | "persen">("flat");
  const [itemDiscounts, setItemDiscounts] = useState<Record<string | number, { amount: string; type: "flat" | "persen" }>>({});
  const [editingDiscount, setEditingDiscount] = useState<string | number | null>(null);

  // Modals
  const [showQris, setShowQris] = useState(false);
  const [showShiftModal, setShowShiftModal] = useState(false);
  const [modalAwal, setModalAwal] = useState("");
  const [shiftLoading, setShiftLoading] = useState(false);
  const [showTutupModal, setShowTutupModal] = useState(false);
  const [uangFisik, setUangFisik] = useState("");
  const [showCheckoutPopup, setShowCheckoutPopup] = useState(false);
  const [checkoutResult, setCheckoutResult] = useState<any>(null);

  useEffect(() => { setMounted(true); }, []);

  useEffect(() => {
    if (mounted && !user) { router.push("/login"); }
    else if (mounted && user) { fetchData(); }
  }, [user, mounted]);

  const fetchData = async () => {
    setDataError("");
    try {
      const res = await apiFetch("getData");
      if (res.success) {
        setProducts(res.data.items || []);
        setCategories(res.data.categories || []);
        setWarungConfig(res.data.warung);
      } else {
        setDataError("API Error: " + (res.message || res.error || "Unknown"));
      }
    } catch (e: any) {
      setDataError(e?.message || "Gagal terhubung ke server. Pastikan APPSCRIPT_URL sudah diisi di Vercel.");
    } finally {
      setLoadingData(false);
    }
  };

  if (!mounted || !user) {
    return <div className="min-h-screen flex items-center justify-center bg-slate-50"><Loader2 className="w-8 h-8 animate-spin text-emerald-500" /></div>;
  }

  const filteredProducts = products.filter(p => {
    const matchCat = activeCategory === "Semua" || p.category === activeCategory;
    const matchSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase());
    return matchCat && matchSearch && p.available;
  });

  // Kalkulasi dengan diskon
  const getItemDiscount = (item: any) => {
    const disc = itemDiscounts[item.id];
    if (!disc || !disc.amount || Number(disc.amount) <= 0) return 0;
    const val = Number(disc.amount);
    if (disc.type === "persen") return Math.round((item.price * item.qty * val) / 100);
    return val * item.qty;
  };

  const subtotal = cart.reduce((sum, item) => sum + (item.price * item.qty), 0);
  const totalDiskonItem = cart.reduce((sum, item) => sum + getItemDiscount(item), 0);
  const afterItemDiskon = subtotal - totalDiskonItem;

  const globalDiscVal = Number(diskonGlobal) || 0;
  const totalDiskonGlobal = diskonGlobalType === "persen"
    ? Math.round((afterItemDiskon * globalDiscVal) / 100)
    : globalDiscVal;
  const totalBayar = Math.max(0, afterItemDiskon - totalDiskonGlobal);

  const uangInput = parseInt(uangDiterima) || 0;
  const kembalian = uangInput - totalBayar;

  const formatRupiah = (angka: number) =>
    new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(angka);

  // Shift handlers
  const handleBukaShift = async () => {
    if (!modalAwal || isNaN(Number(modalAwal))) { alert("Masukkan nominal modal awal!"); return; }
    setShiftLoading(true);
    try {
      const res = await apiFetch("bukaShift", { email: user.email, modalAwal: Number(modalAwal) });
      if (res.success) { setActiveShift(res.shiftId); setShowShiftModal(false); setModalAwal(""); }
      else { alert("Gagal buka shift: " + res.message); }
    } catch { alert("Gagal terhubung ke server."); }
    finally { setShiftLoading(false); }
  };

  const handleTutupShift = async () => {
    if (!uangFisik || isNaN(Number(uangFisik))) { alert("Masukkan jumlah uang fisik!"); return; }
    setShiftLoading(true);
    try {
      const res = await apiFetch("tutupShift", { shiftId: activeShift, uangFisik: Number(uangFisik) });
      if (res.success) {
        const d = res.data;
        setActiveShift(null); setShowTutupModal(false); setUangFisik(""); clearCart();
        alert(`Shift Ditutup!\n\nOmzet: ${formatRupiah(d.totalSales)}\nTunai: ${formatRupiah(d.totalTunai)}\nQRIS: ${formatRupiah(d.totalQRIS)}\nSelisih: ${formatRupiah(d.selisih)}`);
      } else { alert("Gagal: " + res.message); }
    } catch { alert("Gagal terhubung."); }
    finally { setShiftLoading(false); }
  };

  // Checkout: buka popup dulu
  const handleCheckout = () => {
    if (!activeShift) { setShowShiftModal(true); return; }
    if (cart.length === 0) return;
    if (paymentMethod === "QRIS") { setShowQris(true); return; }
    // Buka popup konfirmasi pembayaran
    setShowCheckoutPopup(true);
  };

  const handleConfirmPayment = async () => {
    if (paymentMethod === "Cash" && uangInput < totalBayar) { alert("Uang diterima kurang!"); return; }
    setProcessing(true);
    try {
      const payload = {
        items: cart, subtotal, diskon: totalDiskonItem + totalDiskonGlobal, total: totalBayar,
        metode: paymentMethod,
        uangDiterima: paymentMethod === "Cash" ? uangInput : totalBayar,
        kembalian: paymentMethod === "Cash" ? kembalian : 0,
        kasir: user.email, shiftId: activeShift,
        diskonItem: totalDiskonItem, diskonGlobal: totalDiskonGlobal,
      };
      const res = await apiFetch("simpanTransaksi", { data: payload });
      if (res.success) {
        setCheckoutResult({ idTrx: res.idTrx, total: totalBayar, uang: uangInput, kembali: kembalian, metode: paymentMethod });
        clearCart(); setUangDiterima(""); setDiskonGlobal(""); setItemDiscounts({}); setShowCheckoutPopup(false);
      } else { alert("Gagal: " + res.message); }
    } catch { alert("Terjadi kesalahan jaringan."); }
    finally { setProcessing(false); }
  };

  const handleQrisConfirm = async () => {
    setShowQris(false); setProcessing(true);
    try {
      const payload = {
        items: cart, subtotal, diskon: totalDiskonItem + totalDiskonGlobal, total: totalBayar,
        metode: "QRIS", uangDiterima: totalBayar, kembalian: 0,
        kasir: user.email, shiftId: activeShift,
        diskonItem: totalDiskonItem, diskonGlobal: totalDiskonGlobal,
      };
      const res = await apiFetch("simpanTransaksi", { data: payload });
      if (res.success) {
        setCheckoutResult({ idTrx: res.idTrx, total: totalBayar, uang: totalBayar, kembali: 0, metode: "QRIS" });
        clearCart(); setDiskonGlobal(""); setItemDiscounts({});
      } else { alert("Gagal: " + res.message); }
    } catch { alert("Terjadi kesalahan jaringan."); }
    finally { setProcessing(false); }
  };

  return (
    <DashboardLayout>
      {/* Kiri: Area Produk */}
      <div className="flex-1 flex flex-col h-full bg-slate-50/50">
        {/* Header */}
        <div className="h-16 flex items-center justify-between px-6 bg-white/50 border-b border-slate-100 backdrop-blur-md sticky top-0 z-10">
          <div className="flex items-center gap-3">
            <h2 className="text-lg font-black text-slate-800">Pilih Menu</h2>
            {activeShift ? (
              <button onClick={() => setShowTutupModal(true)} className="flex items-center gap-1.5 bg-emerald-50 text-emerald-600 border border-emerald-200 px-3 py-1.5 rounded-full text-xs font-black hover:bg-emerald-100 transition-colors">
                <DoorOpen className="w-3.5 h-3.5" /> Shift Aktif
              </button>
            ) : (
              <button onClick={() => setShowShiftModal(true)} className="flex items-center gap-1.5 bg-amber-50 text-amber-600 border border-amber-200 px-3 py-1.5 rounded-full text-xs font-black hover:bg-amber-100 transition-colors animate-pulse">
                <Clock className="w-3.5 h-3.5" /> Buka Shift
              </button>
            )}
          </div>
          <div className="relative w-56">
            <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
            <input type="text" placeholder="Cari produk..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-white border border-slate-200 rounded-full py-2 pl-10 pr-4 text-sm font-bold text-slate-700 focus:outline-none focus:border-emerald-500 transition-all" />
          </div>
        </div>

        {/* Kategori */}
        <div className="px-6 py-3 flex gap-2 overflow-x-auto no-scrollbar shrink-0">
          {categories.map((cat) => (
            <button key={cat} onClick={() => setActiveCategory(cat)}
              className={`px-4 py-2 rounded-full text-xs font-black uppercase tracking-wider whitespace-nowrap transition-all ${
                activeCategory === cat ? "bg-slate-900 text-white shadow-md" : "bg-white text-slate-500 border border-slate-200 hover:border-slate-300"
              }`}>{cat}</button>
          ))}
        </div>

        {/* Grid Produk / Error */}
        <div className="flex-1 overflow-y-auto px-6 pb-6">
          {loadingData ? (
            <div className="h-full flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-slate-300" /></div>
          ) : dataError ? (
            <div className="h-full flex flex-col items-center justify-center text-red-400 p-8">
              <AlertCircle className="w-12 h-12 mb-3 opacity-50" />
              <p className="font-bold text-center mb-2">Gagal memuat produk</p>
              <p className="text-xs text-center text-slate-400 max-w-sm mb-4">{dataError}</p>
              <button onClick={() => { setLoadingData(true); fetchData(); }} className="bg-emerald-500 text-white px-4 py-2 rounded-xl text-sm font-bold hover:bg-emerald-600 transition-colors">Coba Lagi</button>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-slate-400">
              <Search className="w-12 h-12 mb-3 opacity-20" />
              <p className="font-bold">Tidak ada produk ditemukan.</p>
              {products.length === 0 && <p className="text-xs mt-2 text-center max-w-xs">Pastikan kode Apps Script sudah di-deploy (New Version) dan APPSCRIPT_URL sudah benar di Vercel.</p>}
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
              {filteredProducts.map((p) => (
                <div key={p.id} onClick={() => addToCart(p)}
                  className="bg-white p-2 rounded-2xl border border-slate-100 shadow-sm hover:shadow-lg hover:border-emerald-200 transition-all cursor-pointer group flex flex-col">
                  <div className="aspect-square bg-slate-50 rounded-xl mb-2 overflow-hidden flex items-center justify-center relative">
                    {p.image ? (
                      <img src={p.image} alt={p.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                    ) : (
                      <ImageIcon className="w-8 h-8 text-slate-200" />
                    )}
                    {p.bestSeller && <span className="absolute top-1.5 right-1.5 bg-rose-500 text-white text-[8px] font-black uppercase px-1.5 py-0.5 rounded-full">Hot</span>}
                    {p.isPackage && <span className="absolute top-1.5 left-1.5 bg-purple-500 text-white text-[8px] font-black uppercase px-1.5 py-0.5 rounded-full">Paket</span>}
                  </div>
                  <div className="px-1.5 pb-1 flex-1 flex flex-col">
                    <p className="font-bold text-xs text-slate-800 leading-tight mb-0.5 line-clamp-2 flex-1">{p.name}</p>
                    {p.isPackage && p.packageDetails && <p className="text-[9px] text-slate-400 mb-0.5 line-clamp-1">{p.packageDetails}</p>}
                    <p className="text-emerald-500 font-black text-sm">{formatRupiah(p.price)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Kanan: Keranjang */}
      <div className="w-[380px] bg-white border-l border-slate-100 flex flex-col shrink-0 z-20">
        <div className="h-16 flex items-center justify-between px-5 border-b border-slate-50">
          <div className="flex items-center gap-2">
            <Receipt className="w-4 h-4 text-slate-800" />
            <h2 className="text-lg font-black text-slate-800">Pesanan</h2>
          </div>
          <span className="bg-slate-100 text-slate-600 px-2.5 py-1 rounded-full text-xs font-black">
            {cart.reduce((a, c) => a + c.qty, 0)} Item
          </span>
        </div>

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-slate-300">
              <ShoppingCart className="w-14 h-14 mb-3 opacity-20" />
              <p className="font-bold text-sm">Keranjang masih kosong</p>
            </div>
          ) : (
            cart.map((item) => {
              const disc = itemDiscounts[item.id];
              const discAmount = getItemDiscount(item);
              return (
                <div key={item.id} className="bg-slate-50 border border-slate-100 rounded-xl p-2.5 space-y-1.5">
                  <div className="flex gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-sm text-slate-800 truncate">{item.name}</p>
                      <p className="text-emerald-500 font-black text-xs">{formatRupiah(item.price)} × {item.qty} = {formatRupiah(item.price * item.qty)}</p>
                    </div>
                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      <button onClick={() => removeFromCart(item.id)} className="text-slate-300 hover:text-red-500 transition-colors">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg overflow-hidden">
                        <button onClick={() => updateQty(item.id, -1)} className="w-6 h-6 flex items-center justify-center text-slate-500 hover:bg-slate-100"><Minus className="w-3 h-3" /></button>
                        <span className="text-xs font-black w-4 text-center">{item.qty}</span>
                        <button onClick={() => updateQty(item.id, 1)} className="w-6 h-6 flex items-center justify-center text-slate-500 hover:bg-slate-100"><Plus className="w-3 h-3" /></button>
                      </div>
                    </div>
                  </div>
                  {/* Diskon per item */}
                  {editingDiscount === item.id ? (
                    <div className="flex items-center gap-1.5 bg-amber-50 rounded-lg p-1.5 border border-amber-100">
                      <Percent className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                      <input type="number" placeholder="Diskon..." value={disc?.amount || ""}
                        onChange={e => setItemDiscounts(prev => ({ ...prev, [item.id]: { amount: e.target.value, type: disc?.type || "flat" } }))}
                        className="flex-1 bg-white border border-amber-200 rounded px-2 py-1 text-xs font-bold focus:outline-none w-16" />
                      <select value={disc?.type || "flat"}
                        onChange={e => setItemDiscounts(prev => ({ ...prev, [item.id]: { amount: disc?.amount || "", type: e.target.value as "flat" | "persen" } }))}
                        className="bg-white border border-amber-200 rounded px-1 py-1 text-xs font-bold focus:outline-none">
                        <option value="flat">Rp</option>
                        <option value="persen">%</option>
                      </select>
                      <button onClick={() => setEditingDiscount(null)} className="text-amber-600 bg-amber-100 rounded p-1 hover:bg-amber-200">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between">
                      <button onClick={() => setEditingDiscount(item.id)} className="text-[10px] font-bold text-amber-500 hover:text-amber-600 flex items-center gap-1">
                        <Percent className="w-3 h-3" /> {discAmount > 0 ? `Diskon: -${formatRupiah(discAmount)}` : "Tambah Diskon"}
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Area Pembayaran */}
        <div className="p-4 bg-white border-t border-slate-100 shadow-[0_-10px_40px_rgba(0,0,0,0.03)] space-y-3">
          {/* Diskon Global */}
          {cart.length > 0 && (
            <div className="flex items-center gap-2 bg-amber-50 rounded-xl px-3 py-2 border border-amber-100">
              <Percent className="w-4 h-4 text-amber-500 shrink-0" />
              <span className="text-xs font-bold text-amber-600 shrink-0">Diskon:</span>
              <input type="number" placeholder="0" value={diskonGlobal}
                onChange={e => setDiskonGlobal(e.target.value)}
                className="flex-1 bg-white border border-amber-200 rounded-lg px-2 py-1.5 text-xs font-bold text-center focus:outline-none w-16" />
              <select value={diskonGlobalType} onChange={e => setDiskonGlobalType(e.target.value as "flat" | "persen")}
                className="bg-white border border-amber-200 rounded-lg px-2 py-1.5 text-xs font-bold focus:outline-none">
                <option value="flat">Rp</option>
                <option value="persen">%</option>
              </select>
            </div>
          )}

          {/* Ringkasan */}
          <div className="space-y-1 text-xs">
            <div className="flex justify-between text-slate-500"><span>Subtotal</span><span className="font-bold">{formatRupiah(subtotal)}</span></div>
            {totalDiskonItem > 0 && <div className="flex justify-between text-amber-500"><span>Diskon Item</span><span className="font-bold">-{formatRupiah(totalDiskonItem)}</span></div>}
            {totalDiskonGlobal > 0 && <div className="flex justify-between text-amber-500"><span>Diskon Global</span><span className="font-bold">-{formatRupiah(totalDiskonGlobal)}</span></div>}
            <div className="flex justify-between text-slate-800 text-lg pt-1 border-t border-slate-100">
              <span className="font-bold">Total Bayar</span>
              <span className="font-black">{formatRupiah(totalBayar)}</span>
            </div>
          </div>

          {/* Metode Bayar */}
          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => setPaymentMethod("Cash")}
              className={`py-2.5 rounded-xl font-bold flex items-center justify-center gap-1.5 transition-all border-2 text-sm ${paymentMethod === "Cash" ? "bg-emerald-50 border-emerald-500 text-emerald-600" : "bg-white border-slate-100 text-slate-400"}`}>
              <Banknote className="w-4 h-4" /> Tunai
            </button>
            <button onClick={() => { setPaymentMethod("QRIS"); setUangDiterima(""); }}
              className={`py-2.5 rounded-xl font-bold flex items-center justify-center gap-1.5 transition-all border-2 text-sm ${paymentMethod === "QRIS" ? "bg-blue-50 border-blue-500 text-blue-600" : "bg-white border-slate-100 text-slate-400"}`}>
              <CreditCard className="w-4 h-4" /> QRIS
            </button>
          </div>

          {!activeShift && (
            <p className="text-xs font-bold text-amber-500 bg-amber-50 rounded-xl px-3 py-2 text-center">⚠️ Buka shift dulu sebelum transaksi</p>
          )}

          <button disabled={cart.length === 0 || processing} onClick={handleCheckout}
            className="w-full bg-slate-900 text-white rounded-xl py-3.5 font-black uppercase tracking-widest shadow-xl shadow-slate-900/20 hover:bg-emerald-500 hover:shadow-emerald-500/30 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-sm">
            {processing ? <Loader2 className="w-5 h-5 animate-spin" /> : <><Bluetooth className="w-4 h-4" /><span>Bayar &amp; Cetak</span></>}
          </button>
        </div>
      </div>

      {/* === POPUP CHECKOUT (TUNAI) === */}
      {showCheckoutPopup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl">
            <div className="bg-emerald-500 px-6 py-5 text-white text-center">
              <p className="text-xs font-bold uppercase tracking-wider opacity-80">Total yang harus dibayar</p>
              <p className="text-3xl font-black mt-1">{formatRupiah(totalBayar)}</p>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="text-xs font-black text-slate-400 uppercase tracking-wider mb-2 block">Uang Diterima (Rp)</label>
                <input type="number" value={uangDiterima} onChange={e => setUangDiterima(e.target.value)} placeholder="Masukkan nominal..."
                  autoFocus
                  className="w-full bg-slate-50 border-2 border-slate-200 rounded-xl px-4 py-4 font-black text-2xl text-slate-700 text-center focus:outline-none focus:border-emerald-500 transition-colors" />
              </div>
              {uangInput > 0 && uangInput >= totalBayar && (
                <div className="bg-emerald-50 rounded-xl p-4 text-center border border-emerald-100">
                  <p className="text-xs font-bold text-emerald-600 uppercase tracking-wider">Kembalian</p>
                  <p className="text-2xl font-black text-emerald-600 mt-1">{formatRupiah(kembalian)}</p>
                </div>
              )}
              {uangInput > 0 && uangInput < totalBayar && (
                <div className="bg-red-50 rounded-xl p-3 text-center border border-red-100">
                  <p className="text-xs font-bold text-red-500">Kurang {formatRupiah(totalBayar - uangInput)}</p>
                </div>
              )}
              <div className="flex gap-3 pt-2">
                <button onClick={() => setShowCheckoutPopup(false)}
                  className="flex-1 py-3 rounded-xl border border-slate-200 font-bold text-slate-500 hover:bg-slate-50 transition-colors">Batal</button>
                <button onClick={handleConfirmPayment} disabled={processing || uangInput < totalBayar}
                  className="flex-1 py-3 rounded-xl bg-emerald-500 text-white font-black hover:bg-emerald-600 transition-colors shadow-lg shadow-emerald-500/20 disabled:opacity-50 flex items-center justify-center gap-2">
                  {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : "Konfirmasi"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* === POPUP SUKSES === */}
      {checkoutResult && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl w-full max-w-sm p-8 shadow-2xl text-center">
            <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-8 h-8 text-emerald-500" />
            </div>
            <h2 className="font-black text-xl text-slate-800 mb-1">Transaksi Berhasil!</h2>
            <p className="text-xs text-slate-400 font-bold mb-4">ID: {checkoutResult.idTrx}</p>
            <div className="bg-slate-50 rounded-xl p-4 space-y-2 text-sm mb-4">
              <div className="flex justify-between"><span className="text-slate-500">Total</span><span className="font-black text-slate-800">{formatRupiah(checkoutResult.total)}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Bayar ({checkoutResult.metode})</span><span className="font-bold">{formatRupiah(checkoutResult.uang)}</span></div>
              {checkoutResult.kembali > 0 && (
                <div className="flex justify-between border-t border-slate-100 pt-2"><span className="text-emerald-500 font-bold">Kembalian</span><span className="font-black text-emerald-600 text-lg">{formatRupiah(checkoutResult.kembali)}</span></div>
              )}
            </div>
            <button onClick={() => setCheckoutResult(null)}
              className="w-full bg-slate-900 text-white rounded-xl py-3 font-black hover:bg-emerald-500 transition-colors">Selesai</button>
          </div>
        </div>
      )}

      {/* === MODAL BUKA SHIFT === */}
      {showShiftModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl w-full max-w-sm p-8 shadow-2xl">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-12 h-12 bg-emerald-50 rounded-2xl flex items-center justify-center"><DoorOpen className="w-6 h-6 text-emerald-500" /></div>
              <div><h2 className="font-black text-xl text-slate-800">Buka Shift</h2><p className="text-sm text-slate-400">Masukkan modal awal</p></div>
            </div>
            <input type="number" value={modalAwal} onChange={e => setModalAwal(e.target.value)} placeholder="cth: 200000"
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-4 font-black text-2xl text-slate-700 text-center focus:outline-none focus:border-emerald-500 mb-6" />
            <div className="flex gap-3">
              <button onClick={() => setShowShiftModal(false)} className="flex-1 py-3 rounded-xl border border-slate-200 font-bold text-slate-500 hover:bg-slate-50">Batal</button>
              <button onClick={handleBukaShift} disabled={shiftLoading}
                className="flex-1 py-3 rounded-xl bg-emerald-500 text-white font-black hover:bg-emerald-600 shadow-lg shadow-emerald-500/20 disabled:opacity-50 flex items-center justify-center gap-2">
                {shiftLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Mulai Shift"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* === MODAL TUTUP SHIFT === */}
      {showTutupModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl w-full max-w-sm p-8 shadow-2xl">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-12 h-12 bg-red-50 rounded-2xl flex items-center justify-center"><DoorClosed className="w-6 h-6 text-red-500" /></div>
              <div><h2 className="font-black text-xl text-slate-800">Tutup Shift</h2><p className="text-sm text-slate-400">Hitung uang fisik di laci</p></div>
            </div>
            <input type="number" value={uangFisik} onChange={e => setUangFisik(e.target.value)} placeholder="Jumlah uang fisik..."
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-4 font-black text-2xl text-slate-700 text-center focus:outline-none focus:border-red-400 mb-6" />
            <div className="flex gap-3">
              <button onClick={() => setShowTutupModal(false)} className="flex-1 py-3 rounded-xl border border-slate-200 font-bold text-slate-500 hover:bg-slate-50">Batal</button>
              <button onClick={handleTutupShift} disabled={shiftLoading}
                className="flex-1 py-3 rounded-xl bg-red-500 text-white font-black hover:bg-red-600 shadow-lg shadow-red-500/20 disabled:opacity-50 flex items-center justify-center gap-2">
                {shiftLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Tutup Shift"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* === MODAL QRIS === */}
      {showQris && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm">
          <div className="bg-white rounded-3xl w-full max-w-sm p-8 shadow-2xl text-center">
            <QrCode className="w-10 h-10 text-blue-500 mx-auto mb-3" />
            <h2 className="font-black text-xl text-slate-800 mb-1">Scan QRIS</h2>
            <p className="text-sm text-slate-400">Total: <span className="font-black text-slate-700">{formatRupiah(totalBayar)}</span></p>
            {warungConfig?.qris ? (
              <div className="my-4 flex justify-center">
                <img src={warungConfig.qris} alt="QRIS" className="max-h-60 object-contain rounded-2xl border border-slate-100" />
              </div>
            ) : (
              <div className="my-6 w-44 h-44 mx-auto bg-slate-100 rounded-2xl flex flex-col items-center justify-center text-slate-400">
                <QrCode className="w-14 h-14 mb-2 opacity-30" />
                <p className="text-xs">Upload QRIS di Pengaturan</p>
              </div>
            )}
            <div className="flex gap-3 mt-2">
              <button onClick={() => setShowQris(false)} className="flex-1 py-3 rounded-xl border border-slate-200 font-bold text-slate-500 hover:bg-slate-50">Batal</button>
              <button onClick={handleQrisConfirm} className="flex-1 py-3 rounded-xl bg-blue-500 text-white font-black hover:bg-blue-600 shadow-lg shadow-blue-500/20">Sudah Bayar</button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
