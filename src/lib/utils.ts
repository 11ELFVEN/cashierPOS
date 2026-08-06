import Swal from "sweetalert2";

const BRAND = "#EF3924";

export const swalSuccess = (title: string, text?: string) =>
  Swal.fire({ icon: "success", title, text, confirmButtonColor: BRAND, timer: 2500, timerProgressBar: true });

export const swalError = (title: string, text?: string) =>
  Swal.fire({ icon: "error", title, text, confirmButtonColor: BRAND });

export const swalInfo = (title: string, text?: string) =>
  Swal.fire({ icon: "info", title, text, confirmButtonColor: BRAND });

export const swalConfirm = (title: string, text?: string) =>
  Swal.fire({ icon: "warning", title, text, showCancelButton: true, confirmButtonColor: BRAND, cancelButtonColor: "#94a3b8", confirmButtonText: "Ya", cancelButtonText: "Batal" });

export const swalInput = (title: string, placeholder: string, inputType: any = "number") =>
  Swal.fire({ title, input: inputType, inputPlaceholder: placeholder, showCancelButton: true, confirmButtonColor: BRAND, cancelButtonColor: "#94a3b8", confirmButtonText: "OK", cancelButtonText: "Batal" });

export const swalHtml = (title: string, html: string) =>
  Swal.fire({ title, html, confirmButtonColor: BRAND, width: 500 });

export const compressImage = (base64: string, maxW = 600, quality = 0.6): Promise<string> => {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      let w = img.width, h = img.height;
      if (w > maxW) { h = (maxW / w) * h; w = maxW; }
      c.width = w; c.height = h;
      c.getContext("2d")!.drawImage(img, 0, 0, w, h);
      resolve(c.toDataURL("image/png"));
    };
    img.src = base64;
  });
};

export const parseDateStr = (ts: string | number | Date): Date => {
  if (!ts) return new Date("invalid");
  if (ts instanceof Date) return ts;
  let s = ts.toString().trim();
  
  if (s.includes("T")) return new Date(s);
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return new Date(s.replace(" ", "T"));
  
  const mmap: any = {
    jan: '01', january: '01',
    feb: '02', february: '02',
    mar: '03', march: '03',
    apr: '04', april: '04',
    mei: '05', may: '05',
    jun: '06', june: '06',
    jul: '07', july: '07',
    agu: '08', agustus: '08', aug: '08', august: '08',
    sep: '09', september: '09',
    okt: '10', oktober: '10', oct: '10', october: '10',
    nov: '11', november: '11',
    des: '12', desember: '12', dec: '12', december: '12'
  };
  s = s.replace(/[a-zA-Z]+/g, (match) => {
    const m = match.toLowerCase();
    return mmap[m] || mmap[m.substring(0,3)] || match;
  });
  s = s.replace(/\./g, ":");
  
  const p = s.split(/\s+/);
  if (p.length >= 4 && p[0].length <= 2) {
    let time = p[3];
    if (time.split(":").length === 2) time += ":00";
    return new Date(`${p[2]}-${p[1].padStart(2, '0')}-${p[0].padStart(2, '0')}T${time}`);
  }
  
  return new Date(ts);
};

export const safeLocalStorage = {
  getItem: (key: string): string | null => {
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        return localStorage.getItem(key);
      }
    } catch (e) {
      console.warn("safeLocalStorage getItem error:", e);
    }
    return null;
  },
  setItem: (key: string, value: string): void => {
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        localStorage.setItem(key, value);
      }
    } catch (e) {
      console.warn("safeLocalStorage setItem error:", e);
    }
  },
  removeItem: (key: string): void => {
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        localStorage.removeItem(key);
      }
    } catch (e) {
      console.warn("safeLocalStorage removeItem error:", e);
    }
  }
};
