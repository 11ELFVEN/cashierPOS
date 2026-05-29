"use client";

import { useEffect, useState, useRef } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { apiFetch } from "@/lib/api";
import { useAppStore } from "@/lib/store";
import { swalSuccess, swalError, swalConfirm, swalHtml } from "@/lib/utils";
import { compressImage } from "@/lib/utils";
import { Loader2, Settings, Store, Save, Upload, Image as ImageIcon, QrCode, Users, Activity, UserPlus, Trash2, Edit } from "lucide-react";
import Swal from "sweetalert2";

export default function SettingsPage() {
  const user = useAppStore(s => s.user);
  const { warungConfig, setWarungConfig, setUser } = useAppStore();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ name: "", address: "", phone: "", footer: "", logo: "", qris: "", logoBase64: "", qrisBase64: "", previewLogo: "", previewQris: "" });
  const [profileName, setProfileName] = useState("");
  const [adminUsers, setAdminUsers] = useState<any[]>([]);
  const [activityLogs, setActivityLogs] = useState<any[]>([]);
  const logoRef = useRef<HTMLInputElement>(null);
  const qrisRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (warungConfig) setForm(p => ({ ...p, name: warungConfig.name || "", address: warungConfig.address || "", phone: warungConfig.phone || "", footer: warungConfig.footer || "", logo: warungConfig.logo || "", qris: warungConfig.qris || "", previewLogo: warungConfig.logo || "", previewQris: warungConfig.qris || "" }));
    if (user) {
      setProfileName(user.nama || "");
      if (user.role === "Admin") {
        fetchAdminData();
      }
    }
  }, [warungConfig, user]);

  const fetchAdminData = async () => {
    try {
      const [uRes, lRes] = await Promise.all([
        apiFetch("getUsers", { email: user?.email }),
        apiFetch("getActivityLogs", { email: user?.email })
      ]);
      if (uRes.success) {
        setAdminUsers(uRes.data || []);
      } else {
        console.error("uRes failed:", uRes);
        // Optional: swalError("Debug", JSON.stringify(uRes));
      }
      if (lRes.success) setActivityLogs((lRes.data || []).reverse().slice(0, 50)); // Last 50 logs
    } catch { console.error("Gagal load admin data"); }
  };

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
        if (profileUpdated) swalSuccess("Berhasil", "Profil dan Pengaturan tersimpan");
        else swalSuccess("Berhasil", "Pengaturan warung tersimpan");
      } else {
        swalError("Gagal", res.message || "Gagal menyimpan pengaturan");
      }
    } catch {
      swalError("Error", "Terjadi kesalahan server");
    } finally {
      setLoading(false);
    }
  };

  const handleAddUser = async () => {
    const { value: formValues } = await Swal.fire({
      title: "Tambah Akun Kasir",
      html: `
        <input id="swal-email" type="email" class="swal2-input" placeholder="Email">
        <input id="swal-pass" type="password" class="swal2-input" placeholder="Password (bebas)">
        <input id="swal-nama" type="text" class="swal2-input" placeholder="Nama Kasir">
        <select id="swal-role" class="swal2-input"><option value="Staff">Staff</option><option value="Admin">Admin</option></select>
      `,
      focusConfirm: false,
      showCancelButton: true,
      confirmButtonText: "Simpan",
      confirmButtonColor: "#EF3924",
      preConfirm: () => {
        return {
          email: (document.getElementById("swal-email") as HTMLInputElement).value,
          password: (document.getElementById("swal-pass") as HTMLInputElement).value,
          nama: (document.getElementById("swal-nama") as HTMLInputElement).value,
          role: (document.getElementById("swal-role") as HTMLSelectElement).value
        };
      }
    });

    if (formValues?.email && formValues?.password) {
      const res = await apiFetch("manageUser", { operation: "ADD", userData: formValues, email: user?.email });
      if (res.success) { swalSuccess("Berhasil", res.message); fetchAdminData(); }
      else swalError("Gagal", res.message);
    }
  };

  const handleDeleteUser = async (email: string) => {
    const r = await swalConfirm("Hapus Akun?", `Yakin ingin menghapus ${email}?`);
    if (r.isConfirmed) {
      const res = await apiFetch("manageUser", { operation: "DELETE", userData: { email }, email: user?.email });
      if (res.success) { swalSuccess("Berhasil", res.message); fetchAdminData(); }
      else swalError("Gagal", res.message);
    }
  };

  const handleChangeRole = async (email: string, currentRole: string) => {
    const { value: role } = await Swal.fire({
      title: "Ubah Role",
      input: "select",
      inputOptions: { "Staff": "Staff", "Admin": "Admin" },
      inputValue: currentRole,
      showCancelButton: true,
      confirmButtonColor: "#EF3924",
    });
    if (role && role !== currentRole) {
      const res = await apiFetch("manageUser", { operation: "UPDATE", userData: { email, role }, email: user?.email });
      if (res.success) { swalSuccess("Berhasil", res.message); fetchAdminData(); }
      else swalError("Gagal", res.message);
    }
  };

  const handleChangePassword = async () => {
    const { value: formValues } = await Swal.fire({
      title: "Ganti Password",
      html: `
        <input id="swal-old-pass" type="password" class="swal2-input" placeholder="Password Lama">
        <input id="swal-new-pass" type="password" class="swal2-input" placeholder="Password Baru">
      `,
      focusConfirm: false,
      showCancelButton: true,
      confirmButtonText: "Simpan",
      confirmButtonColor: "#EF3924",
      preConfirm: () => {
        const oldP = (document.getElementById("swal-old-pass") as HTMLInputElement).value;
        const newP = (document.getElementById("swal-new-pass") as HTMLInputElement).value;
        if (!oldP || !newP) {
          Swal.showValidationMessage("Semua kolom harus diisi");
          return false;
        }
        if (newP.length < 6) {
          Swal.showValidationMessage("Password baru minimal 6 karakter");
          return false;
        }
        return { oldPassword: oldP, newPassword: newP };
      }
    });

    if (formValues) {
      setLoading(true);
      try {
        const res = await apiFetch("changePassword", { oldPassword: formValues.oldPassword, newPassword: formValues.newPassword });
        if (res.success) {
          swalSuccess("Berhasil", "Password berhasil diubah!");
        } else {
          swalError("Gagal", res.message || "Gagal mengubah password");
        }
      } catch (err) {
        swalError("Error", "Gagal menghubungi server");
      } finally {
        setLoading(false);
      }
    }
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
              <div className="flex-1"><h3 className="font-black text-slate-800 text-sm">Profil Kasir / Admin</h3><p className="text-[10px] text-slate-400">Nama yang tampil di aplikasi dan struk.</p></div>
              <button type="button" onClick={handleChangePassword} className="bg-slate-800 text-white px-3 py-1.5 rounded-lg text-xs font-bold hover:bg-slate-700">Ganti Password</button>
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

          <div className="flex justify-end pb-10">
            <button type="submit" disabled={loading} className="bg-[#EF3924] text-white px-6 py-2.5 rounded-xl font-black flex items-center gap-2 hover:brightness-110 transition-all shadow-lg shadow-[#EF3924]/20 disabled:opacity-50 text-sm">
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Save className="w-4 h-4" /> Simpan Konfigurasi</>}
            </button>
          </div>
        </form>

        {/* ADMIN SECTIONS */}
        {user?.role === "Admin" && (
          <div className="mt-8 space-y-6 max-w-3xl">
            {/* Manajemen User */}
            <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-5">
              <div className="flex items-center justify-between pb-3 border-b border-slate-50 mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 bg-purple-50 rounded-lg flex items-center justify-center text-purple-500"><Users className="w-4 h-4" /></div>
                  <div><h3 className="font-black text-slate-800 text-sm">Manajemen User (Admin)</h3><p className="text-[10px] text-slate-400">Kelola akun kasir dan role.</p></div>
                </div>
                <button onClick={handleAddUser} className="bg-purple-500 text-white px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 hover:bg-purple-600"><UserPlus className="w-3.5 h-3.5" /> Tambah</button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 uppercase text-[9px] font-black">
                    <tr><th className="px-3 py-2">Email</th><th className="px-3 py-2">Nama</th><th className="px-3 py-2">Role</th><th className="px-3 py-2 text-right">Aksi</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50 font-medium text-slate-600">
                    {adminUsers.map((u, i) => (
                      <tr key={i} className="hover:bg-slate-50">
                        <td className="px-3 py-2.5">{u.email}</td>
                        <td className="px-3 py-2.5 font-bold text-slate-800">{u.nama}</td>
                        <td className="px-3 py-2.5"><span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${u.role === "Admin" ? "bg-purple-100 text-purple-600" : "bg-slate-100 text-slate-600"}`}>{u.role}</span></td>
                        <td className="px-3 py-2.5 text-right flex justify-end gap-1">
                          <button onClick={() => handleChangeRole(u.email, u.role)} className="p-1 text-blue-500 hover:bg-blue-50 rounded"><Edit className="w-3.5 h-3.5" /></button>
                          {u.email !== user.email && <button onClick={() => handleDeleteUser(u.email)} className="p-1 text-red-500 hover:bg-red-50 rounded"><Trash2 className="w-3.5 h-3.5" /></button>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Log Aktivitas */}
            <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-5">
              <div className="flex items-center gap-3 pb-3 border-b border-slate-50 mb-4">
                <div className="w-9 h-9 bg-amber-50 rounded-lg flex items-center justify-center text-amber-500"><Activity className="w-4 h-4" /></div>
                <div><h3 className="font-black text-slate-800 text-sm">Log Aktivitas (Admin)</h3><p className="text-[10px] text-slate-400">50 Aktivitas terakhir di sistem.</p></div>
              </div>
              <div className="overflow-x-auto max-h-64 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 uppercase text-[9px] font-black sticky top-0">
                    <tr><th className="px-3 py-2">Waktu</th><th className="px-3 py-2">User</th><th className="px-3 py-2">Aksi</th><th className="px-3 py-2">Detail</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50 font-medium text-slate-600">
                    {activityLogs.map((l, i) => (
                      <tr key={i} className="hover:bg-slate-50">
                        <td className="px-3 py-2 whitespace-nowrap">{new Date(l[0]).toLocaleString('id-ID')}</td>
                        <td className="px-3 py-2">{l[1]}</td>
                        <td className="px-3 py-2 font-bold">{l[2]}</td>
                        <td className="px-3 py-2 max-w-xs truncate" title={l[3]}>{l[3]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
