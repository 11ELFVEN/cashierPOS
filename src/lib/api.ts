const API_URL = process.env.NEXT_PUBLIC_APPSCRIPT_URL || process.env.APPSCRIPT_URL || "";
const SECRET = process.env.NEXT_PUBLIC_APPSCRIPT_SECRET || process.env.APPSCRIPT_SECRET || "";

export const apiFetch = async (action: string, payload: any = {}) => {
  if (!API_URL) throw new Error("API URL not configured in .env");

  // Format request exactly as Apps Script expects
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
        "Content-Type": "text/plain;charset=utf-8", // Google Apps Script avoids CORS preflight with text/plain
      },
    });
    const result = await response.json();
    return result;
  } catch (error) {
    console.error("API Error:", error);
    throw error;
  }
};
