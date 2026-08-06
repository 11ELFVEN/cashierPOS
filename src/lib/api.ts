import { safeLocalStorage } from "./utils";

export const apiFetch = async (action: string, payload: any = {}) => {
  const data = {
    action,
    ...payload
  };

  try {
    const response = await fetch("/api/proxy", {
      method: "POST",
      body: JSON.stringify(data),
      headers: {
        "Content-Type": "application/json",
      },
    });

    if (!response.ok) {
      if (response.status === 401) {
        // Unauthorized, clear storage and redirect to login
        safeLocalStorage.removeItem("wnb-kasir-storage");
        if (typeof window !== "undefined") {
          window.location.href = "/login";
        }
      }
      throw new Error(`HTTP ${response.status}`);
    }

    const parsed = await response.json();
    if ((action === "getData" || action === "getReports") && parsed.success) {
      safeLocalStorage.setItem(`wnb_${action}_cache`, JSON.stringify(parsed));
    }
    return parsed;
  } catch (error: any) {
    if (error.name === "TypeError" && error.message.includes("fetch")) {
      // Offline / Network Error
      if (action === "getData" || action === "getReports") {
        const cached = safeLocalStorage.getItem(`wnb_${action}_cache`);
        if (cached) {
          try {
            console.log(`Offline Mode: Using cached ${action}`);
            return JSON.parse(cached);
          } catch {}
        }
      }
      return { success: false, isOffline: true, message: "Koneksi terputus. Anda dalam mode offline." };
    }
    console.error(`API Error [${action}]:`, error?.message || error);
    throw error;
  }
};
