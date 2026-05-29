const API_URL = process.env.APPSCRIPT_URL || process.env.APPSCRIPT_URL || "";
const SECRET = process.env.APPSCRIPT_SECRET || process.env.APPSCRIPT_SECRET || "";

export const apiFetch = async (action: string, payload: any = {}) => {
  if (!API_URL) {
    console.error("❌ APPSCRIPT_URL belum diset di Environment Variables Vercel!");
    throw new Error("API URL not configured. Set APPSCRIPT_URL in Vercel Environment Variables.");
  }

  const data = {
    action,
    secret: SECRET,
    ...payload
  };

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      body: JSON.stringify(data),
      headers: {
        "Content-Type": "text/plain;charset=utf-8",
      },
    });

    if (!response.ok) {
      console.error(`API HTTP Error: ${response.status} ${response.statusText}`);
      throw new Error(`HTTP ${response.status}`);
    }

    const text = await response.text();
    try {
      const parsed = JSON.parse(text);
      if (action === "getData" && parsed.success) {
        if (typeof window !== "undefined") {
          localStorage.setItem("wnb_getData_cache", JSON.stringify(parsed));
        }
      }
      return parsed;
    } catch {
      console.error("API returned non-JSON:", text.substring(0, 200));
      throw new Error("Server returned invalid response");
    }
  } catch (error: any) {
    if (error.name === "TypeError" && error.message.includes("fetch")) {
      // Offline / Network Error
      if (action === "getData") {
        if (typeof window !== "undefined") {
          const cached = localStorage.getItem("wnb_getData_cache");
          if (cached) {
            console.log("Offline Mode: Using cached getData");
            return JSON.parse(cached);
          }
        }
      }
      return { success: false, isOffline: true, message: "Koneksi terputus. Anda dalam mode offline." };
    }
    console.error(`API Error [${action}]:`, error?.message || error);
    throw error;
  }
};
