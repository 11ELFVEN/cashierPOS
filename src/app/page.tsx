"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAppStore } from "@/lib/store";
import { apiFetch } from "@/lib/api";
import DashboardLayout from "@/components/DashboardLayout";
import {
  Loader2, Search, Plus, Minus, Trash2, Receipt,
  Image as ImageIcon, Banknote, CreditCard, Bluetooth,
  ShoppingCart, Clock, DoorOpen, DoorClosed, QrCode
} from "lucide-react";

export default function POSPage() {
  const router = useRouter();
  const { user, cart, addToCart, removeFromCart, updateQty, clearCart, setWarungConfig, warungConfig, activeShift, setActiveShift } = useAppStore();
  const [mounted, setMounted] = useState(false);

  const [loadingData, setLoadingData] = useState(true);
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [activeCategory, setActiveCategory] = useState("Semua");
  const [searchQuery, setSearchQuery] = useState("");

  // Checkout State
  const [paymentMethod, setPaymentMethod] = useState<"Cash" | "QRIS">("Cash");
  const [uangDiterima, setUangDiterima] = useState<string>("");
  const [processing, setProcessing] = useState(false);

  // QRIS Modal
  const [showQris, setShowQris] = useState(false);

  // Shift Modal
  const [showShiftModal, setShowShiftModal] = useState(false);
  const [modalAwal, setModalAwal] = useState("");
  const [shiftLoading, setShiftLoading] = useState(false);
  const [showTutupModal, setShowTutupModal] = useState(false);
  const [uangFisik, setUangFisik] = useState("");

  useEffect(() => { setMounted(true); }, []);

  useEffect(() => {
    if (mounted && !user) { router.push("/login"); }
    else if (mounted && user) { fetchData(); }
  }, [user, mounted]);

  const fetchData = async () => {
    try {
      const res = await apiFetch("getData");
      if (res.success) {
        setProducts(res.data.items);
        setCategories(res.data.categories);
        setWarungConfig(res.data.warung);
      }
    } catch { console.error("Gagal mengambil data produk"); }
    finally { setLoadingData(false); }
  };

  if (!mounted || !user) {
    return <div className="min-h-screen flex items-center justify-center bg-slate-50"><Loader2 className="w-8 h-8 animate-spin text-emerald-500" /></div>;
  }

  const filteredProducts = products.filter(p => {
    const matchCat = activeCategory === "Semua" || p.category === activeCategory;
    const matchSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase());
    return matchCat && matchSearch && p.available;
  });

  const subtotal = cart.reduce((sum, item) => sum + (item.price * item.qty), 0);
  const totalBayar = subtotal;
  const uangInput = parseInt(uangDiterima) || 0;
  const kembalian = uangInput - totalBayar;

  const formatRupiah = (angka: number) =>
    new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(angka);

  const handleBukaShift = async () => {
    if (!modalAwal || isNaN(Number(modalAwal))) { alert("Masukkan nominal modal awal yang valid!"); return; }
    setShiftLoading(true);
    try {
      const res = await apiFetch("bukaShift", { email: user.email, modalAwal: Number(modalAwal) });
      if (res.success) {
        setActiveShift(res.shiftId);
        setShowShiftModal(false);
        setModalAwal("");
      } else { alert("Gagal buka shift: " + res.message); }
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
        setActiveShift(null);
        setShowTutupModal(false);
        setUangFisik("");
        clearCart();
        alert(`Shift Ditutup!\n\nOmzet: ${formatRupiah(d.totalSales)}\nTunai: ${formatRupiah(d.totalTunai)}\nQRIS: ${formatRupiah(d.totalQRIS)}\nSelisih: ${formatRupiah(d.selisih)}`);
      } else { alert("Gagal tutup shift: " + res.message); }
    } catch { alert("Gagal terhubung ke server."); }
    finally { setShiftLoading(false); }
  };

  const handleCheckout = async () => {
    if (!activeShift) {
      alert("Harap buka shift terlebih dahulu sebelum melakukan transaksi!");
      setShowShiftModal(true);
      return;
    }
    if (cart.length === 0) return;
    if (paymentMethod === "Cash" && uangInput < totalBayar) { alert("Uang diterima kurang!"); return; }
    if (paymentMethod === "QRIS") { setShowQris(true); return; }

    setProcessing(true);
    try {
      const payload = {
        items: cart, subtotal, diskon: 0, total: totalBayar,
        metode: paymentMethod, uangDiterima: uangInput, kembalian,
        kasir: user.email, shiftId: activeShift,
      };
      const res = await apiFetch("simpanTransaksi", { data: payload });
      if (res.success) {
        alert("Transaksi Berhasil!\nID: " + res.idTrx);
        clearCart(); setUangDiterima("");
      } else { alert("Gagal: " + res.message); }
    } catch { alert("Terjadi kesalahan jaringan."); }
    finally { setProcessing(false); }
  };

  const handleQrisConfirm = async () => {
    setShowQris(false);
    setProcessing(true);
    try {
      const payload = {
        items: cart, subtotal, diskon: 0, total: totalBayar,
        metode: "QRIS", uangDiterima: totalBayar, kembalian: 0,
        kasir: user.email, shiftId: activeShift,
      };
      const res = await apiFetch("simpanTransaksi", { data: payload });
      if (res.success) {
        alert("Pembayaran QRIS Berhasil!\nID: " + res.idTrx);
        clearCart();
      } else { alert("Gagal: " + res.message); }
    } catch { alert("Terjadi kesalahan jaringan."); }
    finally { setProcessing(false); }
  };

  return (
    <DashboardLayout>
      {/* Kiri: Area Produk */}
      <div className="flex-1 flex flex-col h-full bg-slate-50/50">
        {/* Header Kiri */}
        <div className="h-20 flex items-center justify-between px-6 bg-white/50 border-b border-slate-100 backdrop-blur-md sticky top-0 z-10">
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-black text-slate-800">Pilih Menu</h2>
            {/* Status Shift */}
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
              className="w-full bg-white border border-slate-200 rounded-full py-2.5 pl-10 pr-4 text-sm font-bold text-slate-700 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all" />
          </div>
        </div>

        {/* Kategori Pills */}
        <div className="px-6 py-4 flex gap-2 overflow-x-auto no-scrollbar shrink-0">
          {categories.map((cat) => (
            <button key={cat} onClick={() => setActiveCategory(cat)}
              className={`px-5 py-2.5 rounded-full text-xs font-black uppercase tracking-wider whitespace-nowrap transition-all ${
                activeCategory === cat ? "bg-slate-900 text-white shadow-md" : "bg-white text-slate-500 border border-slate-200 hover:border-slate-300"
              }`}>{cat}</button>
          ))}
        </div>

        {/* Grid Produk */}
        <div className="flex-1 overflow-y-auto px-6 pb-6">
          {loadingData ? (
            <div className="h-full flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-slate-300" /></div>
          ) : filteredProducts.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-slate-400">
              <Search className="w-12 h-12 mb-3 opacity-20" />
              <p className="font-bold">Tidak ada produk ditemukan.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 animate-in fade-in duration-500">
              {filteredProducts.map((p) => (
                <div key={p.id} onClick={() => addToCart(p)}
                  className="bg-white p-2 rounded-3xl border border-slate-100 shadow-sm hover:shadow-xl hover:shadow-emerald-500/10 hover:border-emerald-200 transition-all cursor-pointer group flex flex-col">
                  <div className="aspect-square bg-slate-50 rounded-2xl mb-3 overflow-hidden flex items-center justify-center relative">
                    {p.image ? (
                      <img src={p.image} alt={p.name} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" />
                    ) : (
                      <ImageIcon className="w-10 h-10 text-slate-200" />
                    )}
                    {p.bestSeller && <span className="absolute top-2 right-2 bg-rose-500 text-white text-[9px] font-black uppercase tracking-widest px-2 py-1 rounded-full shadow-md">Hot</span>}
                    {p.isPackage && <span className="absolute top-2 left-2 bg-purple-500 text-white text-[9px] font-black uppercase px-2 py-1 rounded-full shadow-md">Paket</span>}
                  </div>
                  <div className="px-2 pb-2 flex-1 flex flex-col">
                    <p className="font-bold text-sm text-slate-800 leading-tight mb-1 line-clamp-2 flex-1">{p.name}</p>
                    {p.isPackage && p.packageDetails && (
                      <p className="text-[10px] text-slate-400 mb-1 line-clamp-1">{p.packageDetails}</p>
                    )}
                    <p className="text-emerald-500 font-black tracking-tight">{formatRupiah(p.price)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Kanan: Keranjang */}
      <div className="w-96 bg-white border-l border-slate-100 flex flex-col shrink-0 shadow-[-10px_0_30px_rgba(0,0,0,0.02)] z-20">
        <div className="h-20 flex items-center justify-between px-6 border-b border-slate-50">
          <div className="flex items-center gap-3">
            <Receipt className="w-5 h-5 text-slate-800" />
            <h2 className="text-xl font-black text-slate-800">Pesanan</h2>
          </div>
          <span className="bg-slate-100 text-slate-600 px-3 py-1 rounded-full text-xs font-black">
            {cart.reduce((a, c) => a + c.qty, 0)} Item
          </span>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-slate-300">
              <ShoppingCart className="w-16 h-16 mb-4 opacity-20" />
              <p className="font-bold text-sm">Keranjang masih kosong</p>
            </div>
          ) : (
            cart.map((item) => (
              <div key={item.id} className="bg-slate-50 border border-slate-100 rounded-2xl p-3 flex gap-3 animate-in slide-in-from-right-2">
                <div className="flex-1">
                  <p className="font-bold text-sm text-slate-800 mb-0.5">{item.name}</p>
                  {item.isPackage && item.packageDetails && (
                    <p className="text-[10px] text-slate-400 mb-0.5">{item.packageDetails}</p>
                  )}
                  <p className="text-emerald-500 font-black text-sm">{formatRupiah(item.price)}</p>
                </div>
                <div className="flex flex-col items-end justify-between">
                  <button onClick={() => removeFromCart(item.id)} className="text-slate-300 hover:text-red-500 transition-colors p-1">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                  <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg overflow-hidden shadow-sm">
                    <button onClick={() => updateQty(item.id, -1)} className="w-7 h-7 flex items-center justify-center text-slate-500 hover:bg-slate-100"><Minus className="w-3 h-3" /></button>
                    <span className="text-xs font-black w-4 text-center text-slate-800">{item.qty}</span>
                    <button onClick={() => updateQty(item.id, 1)} className="w-7 h-7 flex items-center justify-center text-slate-500 hover:bg-slate-100"><Plus className="w-3 h-3" /></button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Pembayaran */}
        <div className="p-6 bg-white border-t border-slate-100 shadow-[0_-10px_40px_rgba(0,0,0,0.03)]">
          <div className="flex justify-between items-center mb-4">
            <span className="text-slate-500 font-bold text-sm">Total Tagihan</span>
            <span className="text-2xl font-black text-slate-900 tracking-tight">{formatRupiah(totalBayar)}</span>
          </div>

          <div className="grid grid-cols-2 gap-3 mb-4">
            <button onClick={() => setPaymentMethod("Cash")}
              className={`py-3 rounded-xl font-bold flex flex-col items-center justify-center gap-1.5 transition-all border-2 ${paymentMethod === "Cash" ? "bg-emerald-50 border-emerald-500 text-emerald-600" : "bg-white border-slate-100 text-slate-400 hover:border-slate-300"}`}>
              <Banknote className="w-5 h-5" />
              <span className="text-[10px] uppercase tracking-wider">Tunai</span>
            </button>
            <button onClick={() => { setPaymentMethod("QRIS"); setUangDiterima(""); }}
              className={`py-3 rounded-xl font-bold flex flex-col items-center justify-center gap-1.5 transition-all border-2 ${paymentMethod === "QRIS" ? "bg-blue-50 border-blue-500 text-blue-600" : "bg-white border-slate-100 text-slate-400 hover:border-slate-300"}`}>
              <CreditCard className="w-5 h-5" />
              <span className="text-[10px] uppercase tracking-wider">QRIS</span>
            </button>
          </div>

          {paymentMethod === "Cash" && (
            <div className="mb-4">
              <input type="number" value={uangDiterima} onChange={(e) => setUangDiterima(e.target.value)}
                placeholder="Nominal uang diterima..."
                className="w-full bg-slate-50 rounded-xl px-4 py-3.5 font-black text-slate-700 text-center border-2 border-transparent focus:border-emerald-500 focus:bg-white focus:outline-none transition-all" />
              {uangInput > 0 && uangInput >= totalBayar && (
                <div className="mt-2 text-center text-sm font-bold text-slate-500">
                  Kembali: <span className="text-emerald-500">{formatRupiah(kembalian)}</span>
                </div>
              )}
            </div>
          )}

          {!activeShift && (
            <div className="mb-3 text-center">
              <p className="text-xs font-bold text-amber-500 bg-amber-50 rounded-xl px-3 py-2">
                ⚠️ Buka shift dulu sebelum transaksi
              </p>
            </div>
          )}

          <button
            disabled={cart.length === 0 || processing || (paymentMethod === "Cash" && uangInput < totalBayar)}
            onClick={handleCheckout}
            className="w-full bg-slate-900 text-white rounded-xl py-4 font-black uppercase tracking-widest shadow-xl shadow-slate-900/20 hover:bg-emerald-500 hover:shadow-emerald-500/30 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2">
            {processing ? <Loader2 className="w-5 h-5 animate-spin" /> : (
              <>
                <Bluetooth className="w-4 h-4" />
                <span>Bayar &amp; Cetak</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Modal Buka Shift */}
      {showShiftModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl w-full max-w-sm p-8 shadow-2xl">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-12 h-12 bg-emerald-50 rounded-2xl flex items-center justify-center">
                <DoorOpen className="w-6 h-6 text-emerald-500" />
              </div>
              <div>
                <h2 className="font-black text-xl text-slate-800">Buka Shift</h2>
                <p className="text-sm text-slate-400">Masukkan modal awal kasir</p>
              </div>
            </div>
            <label className="text-xs font-black text-slate-400 uppercase tracking-wider mb-2 block">Modal Awal (Rp)</label>
            <input type="number" value={modalAwal} onChange={e => setModalAwal(e.target.value)} placeholder="cth: 200000"
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-4 font-black text-2xl text-slate-700 text-center focus:outline-none focus:border-emerald-500 mb-6" />
            <div className="flex gap-3">
              <button onClick={() => setShowShiftModal(false)}
                className="flex-1 py-3 rounded-xl border border-slate-200 font-bold text-slate-500 hover:bg-slate-50 transition-colors">
                Batal
              </button>
              <button onClick={handleBukaShift} disabled={shiftLoading}
                className="flex-1 py-3 rounded-xl bg-emerald-500 text-white font-black hover:bg-emerald-600 transition-colors shadow-lg shadow-emerald-500/20 disabled:opacity-50 flex items-center justify-center gap-2">
                {shiftLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Mulai Shift"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Tutup Shift */}
      {showTutupModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl w-full max-w-sm p-8 shadow-2xl">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-12 h-12 bg-red-50 rounded-2xl flex items-center justify-center">
                <DoorClosed className="w-6 h-6 text-red-500" />
              </div>
              <div>
                <h2 className="font-black text-xl text-slate-800">Tutup Shift</h2>
                <p className="text-sm text-slate-400">Hitung uang fisik di laci kasir</p>
              </div>
            </div>
            <label className="text-xs font-black text-slate-400 uppercase tracking-wider mb-2 block">Uang Fisik di Laci (Rp)</label>
            <input type="number" value={uangFisik} onChange={e => setUangFisik(e.target.value)} placeholder="Jumlah uang fisik..."
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-4 font-black text-2xl text-slate-700 text-center focus:outline-none focus:border-red-400 mb-6" />
            <div className="flex gap-3">
              <button onClick={() => setShowTutupModal(false)}
                className="flex-1 py-3 rounded-xl border border-slate-200 font-bold text-slate-500 hover:bg-slate-50 transition-colors">
                Batal
              </button>
              <button onClick={handleTutupShift} disabled={shiftLoading}
                className="flex-1 py-3 rounded-xl bg-red-500 text-white font-black hover:bg-red-600 transition-colors shadow-lg shadow-red-500/20 disabled:opacity-50 flex items-center justify-center gap-2">
                {shiftLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Tutup Shift"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal QRIS */}
      {showQris && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm">
          <div className="bg-white rounded-3xl w-full max-w-sm p-8 shadow-2xl text-center">
            <QrCode className="w-10 h-10 text-blue-500 mx-auto mb-3" />
            <h2 className="font-black text-xl text-slate-800 mb-1">Scan QRIS</h2>
            <p className="text-sm text-slate-400 mb-1">Total: <span className="font-black text-slate-700">{formatRupiah(totalBayar)}</span></p>
            {warungConfig?.qris ? (
              <div className="my-4 flex justify-center">
                <img src={warungConfig.qris} alt="QRIS" className="max-h-64 object-contain rounded-2xl border border-slate-100 shadow-sm" />
              </div>
            ) : (
              <div className="my-6 w-48 h-48 mx-auto bg-slate-100 rounded-2xl flex flex-col items-center justify-center text-slate-400">
                <QrCode className="w-16 h-16 mb-2 opacity-30" />
                <p className="text-xs">Upload QRIS di Pengaturan</p>
              </div>
            )}
            <div className="flex gap-3 mt-2">
              <button onClick={() => setShowQris(false)}
                className="flex-1 py-3 rounded-xl border border-slate-200 font-bold text-slate-500 hover:bg-slate-50 transition-colors">
                Batal
              </button>
              <button onClick={handleQrisConfirm}
                className="flex-1 py-3 rounded-xl bg-blue-500 text-white font-black hover:bg-blue-600 transition-colors shadow-lg shadow-blue-500/20">
                Sudah Bayar
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
