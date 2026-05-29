import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";

const API_URL = process.env.APPSCRIPT_URL || "";
const SECRET = process.env.APPSCRIPT_SECRET || "";

export async function POST(request: Request) {
  if (!API_URL || !SECRET) {
    return NextResponse.json({ success: false, error: "Server Configuration Error" }, { status: 500 });
  }

  try {
    const payload = await request.json();
    const action = payload.action;
    
    const session = await getSession();
    
    // Enforce authentication for protected actions
    const publicActions = ["requestOTP", "verifyOTP", "init"];
    if (!publicActions.includes(action) && !session) {
      return NextResponse.json({ success: false, error: "Unauthorized", message: "Sesi telah berakhir atau tidak valid" }, { status: 401 });
    }

    // Overwrite sensitive fields to prevent spoofing
    if (session && session.user) {
       const userEmail = (session.user as any).email;
       if (action === "simpanTransaksi" && payload.data) {
           payload.data.kasir = userEmail;
       } else if (["bukaShift", "voidTransaksi", "manageProduk", "updateConfig", "catatLog", "changePassword"].includes(action)) {
           payload.email = userEmail;
       }
    }

    // Inject backend secret
    const dataToSend = {
      ...payload,
      secret: SECRET
    };

    const response = await fetch(API_URL, {
      method: "POST",
      body: JSON.stringify(dataToSend),
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      cache: "no-store"
    });

    if (!response.ok) {
      return NextResponse.json({ success: false, error: `HTTP ${response.status}` }, { status: response.status });
    }

    const text = await response.text();
    try {
      const parsed = JSON.parse(text);
      return NextResponse.json(parsed);
    } catch {
      return NextResponse.json({ success: false, error: "Invalid response from Apps Script" }, { status: 500 });
    }
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
