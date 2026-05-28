"use client";

import { useEffect, useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { apiFetch } from "@/lib/api";
import { useAppStore } from "@/lib/store";
import { Loader2, Settings, Store, Save } from "lucide-react";

export default function SettingsPage() {
  const user = useAppStore(state => state.user);
  const { warungConfig, setWarungConfig } = useAppStore();
  const [loading, setLoading] = useState(false);
  
  const [form, setForm] = useState({
    name: warungConfig?.name || "",
    address: warungConfig?.address || "",
    phone: warungConfig?.phone || "",
    footer: warungConfig?.footer || ""
  });

  useEffect(() => {
    if (warungConfig) {
      setForm({
        name: warungConfig.name || "",
        address: warungConfig.address || "",
        phone: warungConfig.phone || "",
        footer: warungConfig.footer || ""
      });
    }
  }, [warungConfig]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const payload = { ...warungConfig, ...form };
      const res = await apiFetch("updateConfig", { configData: payload, email: user?.email });
      if (res.success) {
        setWarungConfig(payload);
        alert("Konfigurasi berhasil disimpan!");
      } else {
        alert("Gagal: " + res.message);
      }
    } catch (e) {
      alert("Error menyimpan konfigurasi");
    } finally {
      setLoading(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="p-8 w-full max-w-2xl overflow-y-auto">
        <h1 className="text-2xl font-black text-slate-800 flex items-center gap-3 mb-8">
          <Settings className="w-6 h-6 text-emerald-500" />
          Pengaturan Warung
        </h1>

        <form onSubmit={handleSave} className="bg-white rounded-2xl shadow-sm border border-slate-100 p-8 space-y-6">
          <div className="flex items-center gap-4 mb-6 pb-6 border-b border-slate-50">
            <div className="w-16 h-16 bg-emerald-50 rounded-2xl flex items-center justify-center text-emerald-500">
              <Store className="w-8 h-8" />
            </div>
            <div>
              <h3 className="font-black text-lg text-slate-800">Profil Bisnis</h3>
              <p className="text-sm text-slate-500 font-medium">Informasi ini akan dicetak di struk kasir.</p>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="text-xs font-black text-slate-400 uppercase tracking-wider mb-2 block">Nama Warung</label>
              <input 
                type="text" 
                value={form.name}
                onChange={e => setForm({...form, name: e.target.value})}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 font-bold text-slate-700 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
            
            <div>
              <label className="text-xs font-black text-slate-400 uppercase tracking-wider mb-2 block">Alamat</label>
              <textarea 
                value={form.address}
                onChange={e => setForm({...form, address: e.target.value})}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 font-bold text-slate-700 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                rows={3}
              />
            </div>

            <div>
              <label className="text-xs font-black text-slate-400 uppercase tracking-wider mb-2 block">No. WhatsApp / Telepon</label>
              <input 
                type="text" 
                value={form.phone}
                onChange={e => setForm({...form, phone: e.target.value})}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 font-bold text-slate-700 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            <div>
              <label className="text-xs font-black text-slate-400 uppercase tracking-wider mb-2 block">Pesan Kaki (Footer Struk)</label>
              <input 
                type="text" 
                value={form.footer}
                onChange={e => setForm({...form, footer: e.target.value})}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 font-bold text-slate-700 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
          </div>

          <div className="pt-6 border-t border-slate-50 flex justify-end">
            <button 
              type="submit" 
              disabled={loading}
              className="bg-emerald-500 text-white px-8 py-3 rounded-xl font-black flex items-center gap-2 hover:bg-emerald-600 transition-colors shadow-lg shadow-emerald-500/20 disabled:opacity-50"
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : (
                <><Save className="w-5 h-5" /> Simpan Perubahan</>
              )}
            </button>
          </div>
        </form>
      </div>
    </DashboardLayout>
  );
}
