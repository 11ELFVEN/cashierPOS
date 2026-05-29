"use client";

import { useEffect, useState, useRef } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { apiFetch } from "@/lib/api";
import { useAppStore } from "@/lib/store";
import { swalSuccess, swalError, swalConfirm } from "@/lib/utils";
import { compressImage } from "@/lib/utils";
import { Loader2, Settings, Store, Save, Upload, Image as ImageIcon, QrCode } from "lucide-react";

export default function SettingsPage() {
  const user = useAppStore(s => s.user);
  const { warungConfig, setWarungConfig, setUser } = useAppStore();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ name: "", address: "", phone: "", footer: "", logo: "", qris: "", logoBase64: "", qrisBase64: "", previewLogo: "", previewQris: "" });
  const [profileName, setProfileName] = useState("");
  const logoRef = useRef<HTMLInputElement>(null);
  const qrisRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (warungConfig) setForm(p => ({ ...p, name: warungConfig.name || "", address: warungConfig.address || "", phone: warungConfig.phone || "", footer: warungConfig.footer || "", logo: warungConfig.logo || "", qris: warungConfig.qris || "", previewLogo: warungConfig.logo || "", previewQris: warungConfig.qris || "" }));
    if (user) setProfileName(user.nama || "");
  }, [warungConfig, user]);

  const handleImagePick = async (field: "logo" | "qris", e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const raw = ev.target?.result as string;
      const compressed = await compressImage(raw, 400, 0.6);
      if (field === "logo") setForm(p => ({ ...p, logoBase64: compressed, previewLogo: compressed }));
      else setForm(p => ({ ...p, qrisBase64: compressed, previewQris: compressed }));
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const payload: any = { name: form.name, address: form.address, phone: form.phone, footer: form.footer, logo: form.logo, qris: form.qris };
      if (form.logoBase64) payload.logoBase64 = form.logoBase64;
      if (form.qrisBase64) payload.qrisBase64 = form.qrisBase64;
      
      const res = await apiFetch("updateConfig", { configData: payload, email: user?.email });
      let profileUpdated = false;

      if (profileName && profileName !== user?.nama && user?.email) {
        const pRes = await apiFetch("updateProfile", { email: user.email, newName: profileName });
        if (pRes.success) {
          setUser({ ...user, nama: pRes.nama });
          profileUpdated = true;
        }
      }

      if (res.success) {
        const nc = { ...warungConfig, name: form.name, address: form.address, phone: form.phone, footer: form.footer, logo: res.logoUrl || form.logo, qris: res.qrisUrl || form.qris };
        setWarungConfig(nc);
        setForm(p => ({ ...p, logo: nc.logo, qris: nc.qris, logoBase64: "", qrisBase64: "" }));
        swalSuccess("Berhasil!", profileUpdated ? "Profil dan Konfigurasi disimpan." : "Konfigurasi warung disimpan.");
      } else swalError("Gagal", res.message);
    } catch { swalError("Error", "Gagal menyimpan pengaturan."); }
    finally { setLoading(false); }
  };

  const ImgBox = ({ label, preview, inputRef, field, hint }: { label: string; preview: string; inputRef: any; field: "logo" | "qris"; hint?: string }) => (
    <div>
      <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-2 block">{label}</label>
      <div className="flex items-center gap-4">
        <div onClick={() => inputRef.current?.click()}
          className="w-20 h-20 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 flex flex-col items-center justify-center cursor-pointer overflow-hidden group hover:border-[#EF3924] transition-all relative shrink-0">
          {preview ? (
            <>
              <img src={preview} alt={label} className="w-full h-full object-contain p-1" />
              <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"><Upload className="w-4 h-4 text-white" /></div>
            </>
          ) : (
            <><ImageIcon className="w-5 h-5 text-slate-300 mb-1" /><span className="text-[8px] font-black text-slate-400 uppercase">Upload</span></>
          )}
        </div>
        <div className="flex-1">
          <button type="button" onClick={() => inputRef.current?.click()} className="text-xs font-bold text-[#EF3924] bg-[#EF3924]/10 px-3 py-1.5 rounded-lg hover:bg-[#EF3924]/20 transition-colors flex items-center gap-1">
            <Upload className="w-3 h-3" /> {preview ? "Ganti" : "Pilih"} Gambar
          </button>
          {hint && <p className="text-[9px] text-slate-400 mt-1">{hint}</p>}
        </div>
      </div>
      <input type="file" ref={inputRef} onChange={(e) => handleImagePick(field, e)} accept="image/*" className="hidden" />
    </div>
  );

  return (
    <DashboardLayout>
      <div className="p-4 lg:p-8 w-full max-w-2xl overflow-y-auto">
        <h1 className="text-xl lg:text-2xl font-black text-slate-800 flex items-center gap-2 mb-6">
          <Settings className="w-5 h-5 text-[#EF3924]" /> Pengaturan Warung
        </h1>
        <form onSubmit={handleSave} className="space-y-5">
          <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-5 space-y-4">
            <div className="flex items-center gap-3 pb-3 border-b border-slate-50">
              <div className="w-9 h-9 bg-slate-100 rounded-lg flex items-center justify-center text-slate-600"><Settings className="w-4 h-4" /></div>
              <div><h3 className="font-black text-slate-800 text-sm">Profil Kasir / Admin</h3><p className="text-[10px] text-slate-400">Nama yang tampil di aplikasi dan struk.</p></div>
            </div>
            <div>
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1 block">Nama Pengguna (Username)</label>
              <input type="text" value={profileName} onChange={e => setProfileName(e.target.value)} required className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5 font-bold text-sm text-slate-700 focus:outline-none focus:border-[#EF3924]" />
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-5 space-y-4">
            <div className="flex items-center gap-3 pb-3 border-b border-slate-50">
              <div className="w-9 h-9 bg-[#EF3924]/10 rounded-lg flex items-center justify-center text-[#EF3924]"><Store className="w-4 h-4" /></div>
              <div><h3 className="font-black text-slate-800 text-sm">Profil Bisnis</h3><p className="text-[10px] text-slate-400">Info dicetak di struk.</p></div>
            </div>
            <div>
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1 block">Nama Warung</label>
              <input type="text" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5 font-bold text-sm text-slate-700 focus:outline-none focus:border-[#EF3924]" />
            </div>
            <div>
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1 block">Alamat</label>
              <textarea value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5 font-bold text-sm text-slate-700 focus:outline-none focus:border-[#EF3924]" rows={2} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1 block">No. Telepon / WA</label>
                <input type="text" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5 font-bold text-sm text-slate-700 focus:outline-none focus:border-[#EF3924]" />
              </div>
              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1 block">Footer Struk</label>
                <input type="text" value={form.footer} onChange={e => setForm({ ...form, footer: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5 font-bold text-sm text-slate-700 focus:outline-none focus:border-[#EF3924]" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-5 space-y-5">
            <div className="flex items-center gap-3 pb-3 border-b border-slate-50">
              <div className="w-9 h-9 bg-blue-50 rounded-lg flex items-center justify-center text-blue-500"><ImageIcon className="w-4 h-4" /></div>
              <div><h3 className="font-black text-slate-800 text-sm">Gambar & Pembayaran</h3><p className="text-[10px] text-slate-400">Logo & QRIS.</p></div>
            </div>
            <ImgBox label="Logo Warung" preview={form.previewLogo} inputRef={logoRef} field="logo" hint="Tampil di sidebar kiri atas." />
            <div className="border-t border-slate-50 pt-4">
              <ImgBox label="QRIS Pembayaran" preview={form.previewQris} inputRef={qrisRef} field="qris" hint="Foto QRIS asli kamu. Muncul saat bayar QRIS." />
            </div>
          </div>

          <div className="flex justify-end">
            <button type="submit" disabled={loading} className="bg-[#EF3924] text-white px-6 py-2.5 rounded-xl font-black flex items-center gap-2 hover:brightness-110 transition-all shadow-lg shadow-[#EF3924]/20 disabled:opacity-50 text-sm">
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Save className="w-4 h-4" /> Simpan</>}
            </button>
          </div>
        </form>
      </div>
    </DashboardLayout>
  );
}
