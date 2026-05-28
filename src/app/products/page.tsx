"use client";

import { useEffect, useState, useRef } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { apiFetch } from "@/lib/api";
import { useAppStore } from "@/lib/store";
import { Loader2, Package, Plus, Edit, Trash2, X, Upload, Star, Archive, ChefHat } from "lucide-react";

const CATEGORIES = ["Makanan", "Minuman", "Cemilan", "Sayur", "Lauk", "Paket"];

const emptyForm = {
  name: "",
  price: "",
  category: "Makanan",
  available: true,
  bestSeller: false,
  isPackage: false,
  packageDetails: "",
  imageBase64: "",
  previewImage: "",
  image: "",
};

export default function ProductsPage() {
  const user = useAppStore(state => state.user);
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState({ ...emptyForm });
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await apiFetch("getData");
      if (res.success) setItems(res.data.items);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Hapus produk "${name}"?`)) return;
    setLoading(true);
    try {
      await apiFetch("manageProduk", { operation: "DELETE", itemData: { id }, email: user?.email });
      fetchData();
    } catch (e) { alert("Gagal menghapus produk"); setLoading(false); }
  };

  const openModal = (item?: any) => {
    if (item) {
      setEditId(item.id);
      setForm({
        name: item.name || "",
        price: item.price?.toString() || "",
        category: item.category || "Makanan",
        available: item.available ?? true,
        bestSeller: item.bestSeller ?? false,
        isPackage: item.isPackage ?? false,
        packageDetails: item.packageDetails || "",
        imageBase64: "",
        previewImage: item.image || "",
        image: item.image || "",
      });
    } else {
      setEditId(null);
      setForm({ ...emptyForm });
    }
    setIsModalOpen(true);
  };

  const closeModal = () => setIsModalOpen(false);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const base64 = ev.target?.result as string;
      setForm(prev => ({ ...prev, imageBase64: base64, previewImage: base64 }));
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const itemData: any = {
        id: editId || `PRD-${new Date().getTime()}`,
        name: form.name,
        price: Number(form.price),
        category: form.category,
        available: form.available,
        bestSeller: form.bestSeller,
        isPackage: form.isPackage,
        packageDetails: form.isPackage ? form.packageDetails : "",
      };
      if (form.imageBase64) {
        itemData.imageBase64 = form.imageBase64;
      } else {
        itemData.image = form.image;
      }
      await apiFetch("manageProduk", {
        operation: editId ? "UPDATE" : "ADD",
        itemData,
        email: user?.email,
      });
      closeModal();
      fetchData();
    } catch { alert("Gagal menyimpan produk."); }
    finally { setIsSubmitting(false); }
  };

  const formatRp = (n: number) => `Rp ${n.toLocaleString("id-ID")}`;

  return (
    <DashboardLayout>
      <div className="p-8 w-full h-full overflow-y-auto relative">
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-2xl font-black text-slate-800 flex items-center gap-3">
            <Package className="w-6 h-6 text-emerald-500" />
            Menu Editor
          </h1>
          <button
            onClick={() => openModal()}
            className="bg-emerald-500 text-white px-4 py-2 rounded-xl font-bold flex items-center gap-2 hover:bg-emerald-600 transition-colors shadow-lg shadow-emerald-500/20"
          >
            <Plus className="w-4 h-4" /> Tambah Produk
          </button>
        </div>

        {loading ? (
          <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-emerald-500" /></div>
        ) : (
          <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider font-black">
                <tr>
                  <th className="px-4 py-4">Foto</th>
                  <th className="px-4 py-4">Nama Produk</th>
                  <th className="px-4 py-4">Kategori</th>
                  <th className="px-4 py-4">Harga</th>
                  <th className="px-4 py-4">Status</th>
                  <th className="px-4 py-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-600">
                {items.map((item, i) => (
                  <tr key={i} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3">
                      {item.image ? (
                        <div className="w-10 h-10 rounded-lg overflow-hidden border border-slate-100">
                          <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
                        </div>
                      ) : (
                        <div className="w-10 h-10 rounded-lg bg-slate-50 flex items-center justify-center text-slate-300 border border-slate-100">
                          <Package className="w-4 h-4" />
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-800">{item.name}</p>
                      <div className="flex gap-1 mt-1">
                        {item.bestSeller && <span className="text-[9px] bg-amber-100 text-amber-600 px-1.5 py-0.5 rounded font-black uppercase">Best Seller</span>}
                        {item.isPackage && <span className="text-[9px] bg-purple-100 text-purple-600 px-1.5 py-0.5 rounded font-black uppercase">Paket</span>}
                      </div>
                    </td>
                    <td className="px-4 py-3">{item.category}</td>
                    <td className="px-4 py-3 text-emerald-600 font-bold">{formatRp(item.price)}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-1 rounded-md text-[10px] font-bold ${item.available ? "bg-emerald-100 text-emerald-600" : "bg-slate-100 text-slate-400"}`}>
                        {item.available ? "Tersedia" : "Habis"}
                      </span>
                    </td>
                    <td className="px-4 py-3 flex justify-end gap-2">
                      <button onClick={() => openModal(item)} className="text-amber-500 bg-amber-50 p-2 rounded-lg hover:bg-amber-100 transition-colors"><Edit className="w-4 h-4" /></button>
                      <button onClick={() => handleDelete(item.id, item.name)} className="text-red-500 bg-red-50 p-2 rounded-lg hover:bg-red-100 transition-colors"><Trash2 className="w-4 h-4" /></button>
                    </td>
                  </tr>
                ))}
                {items.length === 0 && (
                  <tr><td colSpan={6} className="px-6 py-12 text-center text-slate-400">Belum ada produk.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-3xl w-full max-w-md overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-slate-50 flex justify-between items-center bg-slate-50/50">
              <h2 className="font-black text-lg text-slate-800">{editId ? "Edit Produk" : "Tambah Produk Baru"}</h2>
              <button onClick={closeModal} className="text-slate-400 hover:bg-slate-200 hover:text-slate-700 p-2 rounded-full transition-all">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
              {/* Image Upload */}
              <div className="flex flex-col items-center">
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="w-28 h-28 rounded-2xl border-2 border-dashed border-emerald-200 bg-emerald-50 flex flex-col items-center justify-center cursor-pointer overflow-hidden group hover:border-emerald-400 transition-all relative"
                >
                  {form.previewImage ? (
                    <>
                      <img src={form.previewImage} alt="Preview" className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-black/40 flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                        <Upload className="w-5 h-5 text-white mb-1" />
                        <span className="text-[10px] text-white font-bold">Ganti Foto</span>
                      </div>
                    </>
                  ) : (
                    <>
                      <Upload className="w-6 h-6 text-emerald-500 mb-2" />
                      <span className="text-[10px] font-black text-emerald-600 uppercase tracking-wider">Pilih Foto</span>
                    </>
                  )}
                </div>
                <input type="file" ref={fileInputRef} onChange={handleImageChange} accept="image/*" className="hidden" />
                {form.previewImage && !form.imageBase64 && (
                  <p className="text-[10px] text-slate-400 mt-2">Foto saat ini (klik untuk ganti)</p>
                )}
              </div>

              {/* Nama */}
              <div>
                <label className="text-xs font-black text-slate-400 uppercase tracking-wider mb-1.5 block">Nama Produk</label>
                <input required type="text" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 font-bold text-slate-700 focus:outline-none focus:border-emerald-500" />
              </div>

              {/* Harga & Kategori */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-black text-slate-400 uppercase tracking-wider mb-1.5 block">Harga (Rp)</label>
                  <input required type="number" value={form.price} onChange={e => setForm({ ...form, price: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 font-bold text-slate-700 focus:outline-none focus:border-emerald-500" />
                </div>
                <div>
                  <label className="text-xs font-black text-slate-400 uppercase tracking-wider mb-1.5 block">Kategori</label>
                  <select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 font-bold text-slate-700 focus:outline-none focus:border-emerald-500">
                    {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </div>

              {/* Checkboxes */}
              <div className="grid grid-cols-3 gap-2 pt-1">
                {[
                  { key: "available", label: "Tersedia", icon: Archive, color: "emerald" },
                  { key: "bestSeller", label: "Best Seller", icon: Star, color: "amber" },
                  { key: "isPackage", label: "Menu Paket", icon: ChefHat, color: "purple" },
                ].map(({ key, label, icon: Icon, color }) => (
                  <button
                    type="button"
                    key={key}
                    onClick={() => setForm(prev => ({ ...prev, [key]: !prev[key as keyof typeof prev] }))}
                    className={`flex flex-col items-center gap-1.5 p-3 rounded-xl border-2 font-bold text-xs transition-all ${
                      form[key as keyof typeof form]
                        ? `border-${color}-400 bg-${color}-50 text-${color}-600`
                        : "border-slate-100 bg-slate-50 text-slate-400"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {label}
                  </button>
                ))}
              </div>

              {/* Rincian Paket - muncul hanya jika Menu Paket diceklis */}
              {form.isPackage && (
                <div className="bg-purple-50 border border-purple-100 rounded-xl p-4 space-y-2 animate-in fade-in slide-in-from-top-2">
                  <label className="text-xs font-black text-purple-500 uppercase tracking-wider block">
                    Rincian Paket (Lauk, Sayur, dll.)
                  </label>
                  <textarea
                    value={form.packageDetails}
                    onChange={e => setForm({ ...form, packageDetails: e.target.value })}
                    placeholder="cth: Nasi, 1 lauk (ayam/ikan/telur), 1 sayur, tempe"
                    rows={3}
                    className="w-full bg-white border border-purple-200 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 focus:outline-none focus:border-purple-400 resize-none"
                  />
                  <p className="text-[10px] text-purple-400">Tuliskan semua komponen yang termasuk dalam paket ini.</p>
                </div>
              )}

              <div className="pt-4">
                <button type="submit" disabled={isSubmitting}
                  className="w-full bg-emerald-500 text-white rounded-xl py-3.5 font-black uppercase tracking-widest hover:bg-emerald-600 transition-all shadow-lg shadow-emerald-500/20 disabled:opacity-50 flex items-center justify-center gap-2">
                  {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : "Simpan Produk"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
