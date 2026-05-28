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
      resolve(c.toDataURL("image/jpeg", quality));
    };
    img.src = base64;
  });
};
