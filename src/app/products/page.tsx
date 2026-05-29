"use client";

import { useEffect, useState, useRef } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { apiFetch } from "@/lib/api";
import { useAppStore } from "@/lib/store";
import { swalSuccess, swalError, swalConfirm, compressImage } from "@/lib/utils";
import { Loader2, Package, Plus, Edit, Trash2, X, Upload, Star, Archive, ChefHat, Search } from "lucide-react";

const emptyForm = { name: "", price: "", category: "Makanan", available: true, bestSeller: false, isPackage: false, packageDetails: "", imageBase64: "", previewImage: "", image: "" };

export default function ProductsPage() {
  const user = useAppStore(s => s.user);
  const [items, setItems] = useState<any[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [searchQuery, setSearchQuery] = useState("");
  const [filterCategory, setFilterCategory] = useState("Semua");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    setLoading(true);
    try { 
      const res = await apiFetch("getData"); 
      if (res.success) {
        setItems(res.data.items);
        setCategories(res.data.categories?.filter((c: string) => c !== "Semua") || []);
      }
    } catch {}
    finally { setLoading(false); }
  };

  const handleDelete = async (id: string, name: string) => {
    const r = await swalConfirm("Hapus Produk?", `"${name}" akan dihapus permanen.`);
    if (!r.isConfirmed) return;
    setLoading(true);
    try { await apiFetch("manageProduk", { operation: "DELETE", itemData: { id }, email: user?.email }); fetchData(); }
    catch { swalError("Gagal", "Gagal menghapus produk."); setLoading(false); }
  };

  const openModal = (item?: any) => {
    if (item) { setEditId(item.id); setForm({ name: item.name || "", price: item.price?.toString() || "", category: item.category || "Makanan", available: item.available ?? true, bestSeller: item.bestSeller ?? false, isPackage: item.isPackage ?? false, packageDetails: item.packageDetails || "", imageBase64: "", previewImage: item.image || "", image: item.image || "" }); }
    else { setEditId(null); setForm({ ...emptyForm }); }
    setIsModalOpen(true);
  };

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const raw = ev.target?.result as string;
      const compressed = await compressImage(raw, 600, 0.7);
      setForm(p => ({ ...p, imageBase64: compressed, previewImage: compressed }));
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const d: any = { id: editId || `PRD-${Date.now()}`, name: form.name, price: Number(form.price), category: form.category, available: form.available, bestSeller: form.bestSeller, isPackage: form.isPackage, packageDetails: form.isPackage ? form.packageDetails : "" };
      if (form.imageBase64) d.imageBase64 = form.imageBase64; else d.image = form.image;
      await apiFetch("manageProduk", { operation: editId ? "UPDATE" : "ADD", itemData: d, email: user?.email });
      setIsModalOpen(false); fetchData();
      swalSuccess("Berhasil!", editId ? "Produk berhasil diperbarui." : "Produk baru ditambahkan.");
    } catch { swalError("Gagal", "Gagal menyimpan produk."); }
    finally { setIsSubmitting(false); }
  };

  const fRp = (n: number) => `Rp ${n.toLocaleString("id-ID")}`;

  const filteredItems = items.filter(item => {
    const matchCat = filterCategory === "Semua" || item.category === filterCategory;
    const matchSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase());
    return matchCat && matchSearch;
  });

  return (
    <DashboardLayout>
      <div className="p-4 lg:p-8 w-full h-full overflow-y-auto">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-xl lg:text-2xl font-black text-slate-800 flex items-center gap-2"><Package className="w-5 h-5 text-[#EF3924]" /> Menu Editor</h1>
          <button onClick={() => openModal()} className="bg-[#EF3924] text-white px-3 py-2 rounded-xl font-bold flex items-center gap-1.5 hover:brightness-110 shadow-lg shadow-[#EF3924]/20 text-sm"><Plus className="w-4 h-4" /> Tambah</button>
        </div>

        <div className="bg-white p-3 rounded-xl shadow-sm border border-slate-100 flex flex-col sm:flex-row gap-3 mb-6">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input type="text" placeholder="Cari menu..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-bold text-slate-700 focus:outline-none focus:border-[#EF3924]" />
          </div>
          <select value={filterCategory} onChange={e => setFilterCategory(e.target.value)}
            className="w-full sm:w-48 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-bold text-slate-700 focus:outline-none focus:border-[#EF3924]">
            <option value="Semua">Semua Kategori</option>
            {categories.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>

        {loading ? <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-[#EF3924]" /></div> : (
          <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[9px] tracking-wider font-black">
                <tr><th className="px-3 py-3">Foto</th><th className="px-3 py-3">Nama</th><th className="px-3 py-3">Kategori</th><th className="px-3 py-3">Harga</th><th className="px-3 py-3">Status</th><th className="px-3 py-3 text-right">Aksi</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-50 font-medium text-slate-600">
                {filteredItems.map((item, i) => (
                  <tr key={i} className="hover:bg-slate-50">
                    <td className="px-3 py-2">
                      {item.image ? <div className="w-9 h-9 rounded-lg overflow-hidden border border-slate-100"><img src={item.image} alt="" className="w-full h-full object-cover" /></div>
                      : <div className="w-9 h-9 rounded-lg bg-slate-50 flex items-center justify-center border border-slate-100"><Package className="w-3.5 h-3.5 text-slate-300" /></div>}
                    </td>
                    <td className="px-3 py-2">
                      <p className="font-bold text-slate-800">{item.name}</p>
                      <div className="flex gap-1 mt-0.5">
                        {item.bestSeller && <span className="text-[8px] bg-amber-100 text-amber-600 px-1 py-0.5 rounded font-black">BEST</span>}
                        {item.isPackage && <span className="text-[8px] bg-purple-100 text-purple-600 px-1 py-0.5 rounded font-black">PAKET</span>}
                      </div>
                    </td>
                    <td className="px-3 py-2">{item.category}</td>
                    <td className="px-3 py-2 text-[#EF3924] font-bold">{fRp(item.price)}</td>
                    <td className="px-3 py-2"><span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${item.available ? "bg-green-100 text-green-600" : "bg-slate-100 text-slate-400"}`}>{item.available ? "Tersedia" : "Habis"}</span></td>
                    <td className="px-3 py-2 flex justify-end gap-1">
                      <button onClick={() => openModal(item)} className="text-amber-500 bg-amber-50 p-1.5 rounded-lg hover:bg-amber-100"><Edit className="w-3.5 h-3.5" /></button>
                      <button onClick={() => handleDelete(item.id, item.name)} className="text-red-500 bg-red-50 p-1.5 rounded-lg hover:bg-red-100"><Trash2 className="w-3.5 h-3.5" /></button>
                    </td>
                  </tr>
                ))}
                {filteredItems.length === 0 && <tr><td colSpan={6} className="px-4 py-10 text-center text-slate-400 text-sm">{items.length === 0 ? "Belum ada produk." : "Menu tidak ditemukan."}</td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl w-full max-w-md overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
            <div className="px-5 py-3 border-b border-slate-100 flex justify-between items-center bg-slate-50">
              <h2 className="font-black text-base text-slate-800">{editId ? "Edit Produk" : "Tambah Produk"}</h2>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-700 p-1 rounded-full"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-3">
              <div className="flex flex-col items-center">
                <div onClick={() => fileRef.current?.click()} className="w-24 h-24 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 flex flex-col items-center justify-center cursor-pointer overflow-hidden group hover:border-[#EF3924] relative">
                  {form.previewImage ? (<><img src={form.previewImage} alt="" className="w-full h-full object-cover" /><div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"><Upload className="w-5 h-5 text-white" /></div></>) : (<><Upload className="w-5 h-5 text-slate-300 mb-1" /><span className="text-[8px] font-black text-slate-400 uppercase">Foto</span></>)}
                </div>
                <input type="file" ref={fileRef} onChange={handleImageChange} accept="image/*" className="hidden" />
              </div>
              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1 block">Nama</label>
                <input required type="text" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5 font-bold text-sm text-slate-700 focus:outline-none focus:border-[#EF3924]" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1 block">Harga</label>
                  <input required type="number" value={form.price} onChange={e => setForm({ ...form, price: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5 font-bold text-sm text-slate-700 focus:outline-none focus:border-[#EF3924]" />
                </div>
                <div className="col-span-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1 block">Kategori</label>
                  <div className="flex flex-wrap gap-1 mb-2">
                    {categories.map(c => (
                      <button type="button" key={c} onClick={() => setForm({ ...form, category: c })} className={`px-2 py-1 rounded text-[10px] font-bold ${form.category === c ? 'bg-[#EF3924] text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>{c}</button>
                    ))}
                  </div>
                  <input type="text" value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} placeholder="Ketik kategori baru..." required className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5 font-bold text-sm text-slate-700 focus:outline-none focus:border-[#EF3924]" />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { key: "available", label: "Tersedia", icon: Archive, active: "border-green-400 bg-green-50 text-green-600" },
                  { key: "bestSeller", label: "Best Seller", icon: Star, active: "border-amber-400 bg-amber-50 text-amber-600" },
                  { key: "isPackage", label: "Paket", icon: ChefHat, active: "border-purple-400 bg-purple-50 text-purple-600" },
                ].map(({ key, label, icon: Ic, active }) => (
                  <button type="button" key={key} onClick={() => setForm(p => ({ ...p, [key]: !(p as any)[key] }))}
                    className={`flex flex-col items-center gap-1 p-2.5 rounded-lg border-2 font-bold text-[10px] transition-all ${(form as any)[key] ? active : "border-slate-100 bg-slate-50 text-slate-400"}`}>
                    <Ic className="w-3.5 h-3.5" />{label}
                  </button>
                ))}
              </div>
              {form.isPackage && (
                <div className="bg-purple-50 border border-purple-100 rounded-lg p-3 space-y-1">
                  <label className="text-[10px] font-black text-purple-500 uppercase tracking-wider block">Rincian Paket</label>
                  <textarea value={form.packageDetails} onChange={e => setForm({ ...form, packageDetails: e.target.value })} placeholder="cth: Nasi, 1 lauk, 1 sayur" rows={2}
                    className="w-full bg-white border border-purple-200 rounded px-2 py-1.5 text-xs font-medium text-slate-700 focus:outline-none focus:border-purple-400 resize-none" />
                </div>
              )}
              <button type="submit" disabled={isSubmitting} className="w-full bg-[#EF3924] text-white rounded-xl py-3 font-black uppercase tracking-widest hover:brightness-110 shadow-lg shadow-[#EF3924]/20 disabled:opacity-50 flex items-center justify-center gap-2 text-sm">
                {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : "Simpan Produk"}
              </button>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
