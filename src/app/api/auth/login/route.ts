import { NextResponse } from "next/server";
import { createSession } from "@/lib/session";

export async function POST(request: Request) {
  try {
    const { user } = await request.json();
    if (!user || !user.email) {
      return NextResponse.json({ success: false, error: "Invalid user data" }, { status: 400 });
    }
    
    await createSession(user);
    
    return NextResponse.json({ success: true, message: "Logged in successfully" });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
