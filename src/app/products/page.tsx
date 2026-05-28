"use client";

import { useEffect, useState, useRef } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { apiFetch } from "@/lib/api";
import { useAppStore } from "@/lib/store";
import { Loader2, Package, Plus, Edit, Trash2, X, Upload } from "lucide-react";

export default function ProductsPage() {
  const user = useAppStore(state => state.user);
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  
  // Form State
  const [formData, setFormData] = useState({
    name: "",
    price: "",
    category: "Makanan",
    available: true,
    imageBase64: "",
    previewImage: "" // Bisa berisi URL lama atau Base64 baru
  });
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const res = await apiFetch("getData");
      if (res.success) {
        setItems(res.data.items);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Hapus produk ${name}?`)) return;
    try {
      setLoading(true);
      await apiFetch("manageProduk", { operation: "DELETE", itemData: { id }, email: user?.email });
      fetchData();
    } catch (e) {
      alert("Gagal menghapus produk");
      setLoading(false);
    }
  };

  const openModal = (item?: any) => {
    if (item) {
      setEditId(item.id);
      setFormData({
        name: item.name,
        price: item.price.toString(),
        category: item.category,
        available: item.available,
        imageBase64: "",
        previewImage: item.image || ""
      });
    } else {
      setEditId(null);
      setFormData({
        name: "",
        price: "",
        category: "Makanan",
        available: true,
        imageBase64: "",
        previewImage: ""
      });
    }
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Membaca file gambar sebagai format teks (Base64)
    const reader = new FileReader();
    reader.onload = (event) => {
      const base64 = event.target?.result as string;
      setFormData(prev => ({ ...prev, imageBase64: base64, previewImage: base64 }));
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    try {
      const itemData: any = {
        id: editId || `PRD-${new Date().getTime()}`,
        name: formData.name,
        price: Number(formData.price),
        category: formData.category,
        available: formData.available,
      };

      if (formData.imageBase64) {
        // Jika ada gambar baru yang dipilih
        itemData.imageBase64 = formData.imageBase64;
      } else {
        // Pertahankan URL gambar lama
        itemData.image = formData.previewImage;
      }

      await apiFetch("manageProduk", { 
        operation: editId ? "UPDATE" : "ADD", 
        itemData, 
        email: user?.email 
      });
      
      closeModal();
      setLoading(true);
      fetchData(); // Muat ulang data
    } catch (error) {
      alert("Gagal menyimpan produk.");
    } finally {
      setIsSubmitting(false);
    }
  };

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
          <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-emerald-500"/></div>
        ) : (
          <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider font-black">
                <tr>
                  <th className="px-6 py-4">Foto</th>
                  <th className="px-6 py-4">Nama Produk</th>
                  <th className="px-6 py-4">Kategori</th>
                  <th className="px-6 py-4">Harga</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-600">
                {items.map((item, i) => (
                  <tr key={i} className="hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-4">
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
                    <td className="px-6 py-4 font-bold text-slate-800">{item.name}</td>
                    <td className="px-6 py-4">{item.category}</td>
                    <td className="px-6 py-4 text-emerald-600 font-bold">Rp {item.price.toLocaleString('id-ID')}</td>
                    <td className="px-6 py-4">
                      <span className={`px-2 py-1 rounded-md text-[10px] font-bold ${item.available ? 'bg-emerald-100 text-emerald-600' : 'bg-slate-100 text-slate-400'}`}>
                        {item.available ? 'Tersedia' : 'Habis'}
                      </span>
                    </td>
                    <td className="px-6 py-4 flex justify-end gap-2">
                      <button onClick={() => openModal(item)} className="text-amber-500 bg-amber-50 p-2 rounded-lg hover:bg-amber-100 transition-colors"><Edit className="w-4 h-4" /></button>
                      <button onClick={() => handleDelete(item.id, item.name)} className="text-red-500 bg-red-50 p-2 rounded-lg hover:bg-red-100 transition-colors"><Trash2 className="w-4 h-4" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* MODAL / DIALOG */}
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
              {/* Image Upload Area */}
              <div className="flex flex-col items-center">
                <div 
                  onClick={() => fileInputRef.current?.click()}
                  className="w-32 h-32 rounded-2xl border-2 border-dashed border-emerald-200 bg-emerald-50 flex flex-col items-center justify-center cursor-pointer overflow-hidden group hover:border-emerald-400 transition-all relative"
                >
                  {formData.previewImage ? (
                    <>
                      <img src={formData.previewImage} alt="Preview" className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-black/40 flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                        <Upload className="w-6 h-6 text-white mb-1" />
                        <span className="text-[10px] text-white font-bold uppercase">Ganti Foto</span>
                      </div>
                    </>
                  ) : (
                    <>
                      <Upload className="w-6 h-6 text-emerald-500 mb-2 group-hover:scale-110 transition-transform" />
                      <span className="text-[10px] font-black text-emerald-600 uppercase tracking-wider text-center px-2">Pilih Foto</span>
                    </>
                  )}
                </div>
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  onChange={handleImageChange} 
                  accept="image/*" 
                  className="hidden" 
                />
              </div>

              <div>
                <label className="text-xs font-black text-slate-400 uppercase tracking-wider mb-2 block">Nama Produk</label>
                <input 
                  required
                  type="text" 
                  value={formData.name}
                  onChange={e => setFormData({...formData, name: e.target.value})}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 font-bold text-slate-700 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-black text-slate-400 uppercase tracking-wider mb-2 block">Harga</label>
                  <input 
                    required
                    type="number" 
                    value={formData.price}
                    onChange={e => setFormData({...formData, price: e.target.value})}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 font-bold text-slate-700 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-black text-slate-400 uppercase tracking-wider mb-2 block">Kategori</label>
                  <select 
                    value={formData.category}
                    onChange={e => setFormData({...formData, category: e.target.value})}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 font-bold text-slate-700 focus:outline-none focus:border-emerald-500"
                  >
                    <option value="Makanan">Makanan</option>
                    <option value="Minuman">Minuman</option>
                    <option value="Cemilan">Cemilan</option>
                    <option value="Sayur">Sayur</option>
                    <option value="Lauk">Lauk</option>
                    <option value="Paket">Paket</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <input 
                  type="checkbox" 
                  id="available" 
                  checked={formData.available}
                  onChange={e => setFormData({...formData, available: e.target.checked})}
                  className="w-5 h-5 text-emerald-500 rounded border-slate-300 focus:ring-emerald-500"
                />
                <label htmlFor="available" className="font-bold text-sm text-slate-700 cursor-pointer">Stok Tersedia</label>
              </div>

              <div className="pt-6">
                <button 
                  type="submit" 
                  disabled={isSubmitting}
                  className="w-full bg-emerald-500 text-white rounded-xl py-3.5 font-black uppercase tracking-widest hover:bg-emerald-600 transition-all shadow-lg shadow-emerald-500/20 disabled:opacity-50 flex items-center justify-center gap-2"
                >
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
