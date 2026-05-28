"use client";

import { useEffect, useState, useRef } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { apiFetch } from "@/lib/api";
import { useAppStore } from "@/lib/store";
import { Loader2, Settings, Store, Save, Upload, Image as ImageIcon, QrCode } from "lucide-react";

export default function SettingsPage() {
  const user = useAppStore(state => state.user);
  const { warungConfig, setWarungConfig } = useAppStore();
  const [loading, setLoading] = useState(false);

  const [form, setForm] = useState({
    name: "",
    address: "",
    phone: "",
    footer: "",
    logo: "",
    qris: "",
    logoBase64: "",
    qrisBase64: "",
    previewLogo: "",
    previewQris: "",
  });

  const logoRef = useRef<HTMLInputElement>(null);
  const qrisRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (warungConfig) {
      setForm(prev => ({
        ...prev,
        name: warungConfig.name || "",
        address: warungConfig.address || "",
        phone: warungConfig.phone || "",
        footer: warungConfig.footer || "",
        logo: warungConfig.logo || "",
        qris: warungConfig.qris || "",
        previewLogo: warungConfig.logo || "",
        previewQris: warungConfig.qris || "",
      }));
    }
  }, [warungConfig]);

  const handleImagePick = (field: "logo" | "qris", e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const base64 = ev.target?.result as string;
      if (field === "logo") {
        setForm(prev => ({ ...prev, logoBase64: base64, previewLogo: base64 }));
      } else {
        setForm(prev => ({ ...prev, qrisBase64: base64, previewQris: base64 }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const payload: any = {
        name: form.name,
        address: form.address,
        phone: form.phone,
        footer: form.footer,
        logo: form.logo,
        qris: form.qris,
      };
      if (form.logoBase64) payload.logoBase64 = form.logoBase64;
      if (form.qrisBase64) payload.qrisBase64 = form.qrisBase64;

      const res = await apiFetch("updateConfig", { configData: payload, email: user?.email });
      if (res.success) {
        const newConfig = {
          ...warungConfig,
          name: form.name,
          address: form.address,
          phone: form.phone,
          footer: form.footer,
          logo: res.logoUrl || form.logo,
          qris: res.qrisUrl || form.qris,
        };
        setWarungConfig(newConfig);
        setForm(prev => ({
          ...prev,
          logo: newConfig.logo,
          qris: newConfig.qris,
          logoBase64: "",
          qrisBase64: "",
        }));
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

  const ImageUploadBox = ({
    label, icon: Icon, preview, inputRef, field, hint
  }: {
    label: string; icon: any; preview: string; inputRef: any; field: "logo" | "qris"; hint?: string;
  }) => (
    <div>
      <label className="text-xs font-black text-slate-400 uppercase tracking-wider mb-2 block">{label}</label>
      <div className="flex items-center gap-4">
        <div
          onClick={() => inputRef.current?.click()}
          className="w-24 h-24 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 flex flex-col items-center justify-center cursor-pointer overflow-hidden group hover:border-emerald-400 hover:bg-emerald-50 transition-all relative shrink-0"
        >
          {preview ? (
            <>
              <img src={preview} alt={label} className="w-full h-full object-contain p-2" />
              <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                <Upload className="w-5 h-5 text-white" />
              </div>
            </>
          ) : (
            <>
              <Icon className="w-6 h-6 text-slate-300 mb-1" />
              <span className="text-[9px] font-black text-slate-400 uppercase">Upload</span>
            </>
          )}
        </div>
        <div className="flex-1">
          <button type="button" onClick={() => inputRef.current?.click()}
            className="text-sm font-bold text-emerald-600 bg-emerald-50 px-4 py-2 rounded-xl hover:bg-emerald-100 transition-colors flex items-center gap-2">
            <Upload className="w-4 h-4" />
            {preview ? "Ganti Gambar" : "Pilih Gambar"}
          </button>
          {hint && <p className="text-[10px] text-slate-400 mt-2">{hint}</p>}
        </div>
      </div>
      <input type="file" ref={inputRef} onChange={(e) => handleImagePick(field, e)} accept="image/*" className="hidden" />
    </div>
  );

  return (
    <DashboardLayout>
      <div className="p-8 w-full max-w-2xl overflow-y-auto">
        <h1 className="text-2xl font-black text-slate-800 flex items-center gap-3 mb-8">
          <Settings className="w-6 h-6 text-emerald-500" />
          Pengaturan Warung
        </h1>

        <form onSubmit={handleSave} className="space-y-6">
          {/* Profil Bisnis */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6 space-y-5">
            <div className="flex items-center gap-3 pb-4 border-b border-slate-50">
              <div className="w-10 h-10 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-500">
                <Store className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-black text-slate-800">Profil Bisnis</h3>
                <p className="text-xs text-slate-400 font-medium">Informasi dicetak di struk kasir.</p>
              </div>
            </div>

            <div>
              <label className="text-xs font-black text-slate-400 uppercase tracking-wider mb-1.5 block">Nama Warung</label>
              <input type="text" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 font-bold text-slate-700 focus:outline-none focus:border-emerald-500" />
            </div>
            <div>
              <label className="text-xs font-black text-slate-400 uppercase tracking-wider mb-1.5 block">Alamat</label>
              <textarea value={form.address} onChange={e => setForm({ ...form, address: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 font-bold text-slate-700 focus:outline-none focus:border-emerald-500" rows={2} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-black text-slate-400 uppercase tracking-wider mb-1.5 block">No. Telepon / WA</label>
                <input type="text" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 font-bold text-slate-700 focus:outline-none focus:border-emerald-500" />
              </div>
              <div>
                <label className="text-xs font-black text-slate-400 uppercase tracking-wider mb-1.5 block">Footer Struk</label>
                <input type="text" value={form.footer} onChange={e => setForm({ ...form, footer: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 font-bold text-slate-700 focus:outline-none focus:border-emerald-500" />
              </div>
            </div>
          </div>

          {/* Logo & QRIS Upload */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6 space-y-6">
            <div className="flex items-center gap-3 pb-4 border-b border-slate-50">
              <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center text-blue-500">
                <ImageIcon className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-black text-slate-800">Gambar & Pembayaran</h3>
                <p className="text-xs text-slate-400 font-medium">Logo tampil di sidebar. QRIS untuk pembayaran digital.</p>
              </div>
            </div>

            <ImageUploadBox
              label="Logo Warung"
              icon={ImageIcon}
              preview={form.previewLogo}
              inputRef={logoRef}
              field="logo"
              hint="Logo akan tampil di pojok kiri atas sidebar aplikasi kasir."
            />
            <div className="border-t border-slate-50 pt-5">
              <ImageUploadBox
                label="QRIS Pembayaran"
                icon={QrCode}
                preview={form.previewQris}
                inputRef={qrisRef}
                field="qris"
                hint="Upload foto/gambar QRIS asli kamu. Akan ditampilkan saat kasir memilih metode pembayaran QRIS."
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button type="submit" disabled={loading}
              className="bg-emerald-500 text-white px-8 py-3 rounded-xl font-black flex items-center gap-2 hover:bg-emerald-600 transition-colors shadow-lg shadow-emerald-500/20 disabled:opacity-50">
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <><Save className="w-5 h-5" /> Simpan Perubahan</>}
            </button>
          </div>
        </form>
      </div>
    </DashboardLayout>
  );
}
