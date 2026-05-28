const API_URL = process.env.NEXT_PUBLIC_APPSCRIPT_URL || process.env.APPSCRIPT_URL || "";
const SECRET = process.env.NEXT_PUBLIC_APPSCRIPT_SECRET || process.env.APPSCRIPT_SECRET || "";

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
      return JSON.parse(text);
    } catch {
      console.error("API returned non-JSON:", text.substring(0, 200));
      throw new Error("Server returned invalid response");
    }
  } catch (error: any) {
    console.error(`API Error [${action}]:`, error?.message || error);
    throw error;
  }
};
