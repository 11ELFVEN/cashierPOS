import { NextResponse } from "next/server";
import { getAIClient, DEFAULT_AI_MODEL } from "@/lib/ai";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { salesSummary } = body;

    if (!salesSummary) {
      return NextResponse.json({ success: false, message: "Data ringkasan penjualan tidak ditemukan." }, { status: 400 });
    }

    let openai;
    try {
      openai = getAIClient();
    } catch (e: any) {
      return NextResponse.json({
        success: false,
        message: e.message || "API key AI belum dikonfigurasi."
      }, { status: 500 });
    }

    const systemPrompt = `Anda adalah konsultan bisnis analisis penjualan warung makan WNB Kasir.
Tugas Anda adalah menganalisis data ringkasan penjualan dan memberikan 3-4 insight bisnis terbaik.

ATURAN STRICT:
1. DILARANG MENGGUNAKAN EMOJI ATAU EMOTICON APAPUN!
2. DILARANG MEMBERIKAN PERINGATAN STOK ATAU BAHAN BAKU DAPUR!
3. DILARANG MENYARANKAN DISKON, POTONGAN HARGA, PROMO, ATAU VOUCHER OTOMATIS. Diskon adalah keputusan manual pemilik/kasir.
4. Fokus pada: Perbandingan Tren Penjualan (Total Omzet, Total Transaksi, & Produk Terjual Hari Ini vs Kemarin), Minat Pelanggan, Kombinasi Produk (Cross-selling tanpa diskon), dan Jam Paling Ramai (Peak Hours).
5. Jika tersedia data perbandingan kemarin dan hari ini, Anda WAJIB memberikan 1 insight khusus yang membandingkan persentase/kenaikan omzet, jumlah transaksi, dan produk terjual antara kemarin dan hari ini.
6. Jawaban HARUS berupa JSON Array murni yang valid tanpa pembungkus markdown (tanpa backtick json), dengan skema berikut:
[
  {
    "type": "trend" | "combo" | "demand" | "peak",
    "title": "Judul Insight Singkat",
    "detail": "Penjelasan detail dan saran aksi konkret dalam Bahasa Indonesia."
  }
]`;

    const userPrompt = `Berikut adalah data ringkasan penjualan warung:
${JSON.stringify(salesSummary, null, 2)}`;

    const completion = await openai.chat.completions.create({
      model: DEFAULT_AI_MODEL,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt }
      ],
      temperature: 0.5,
    });

    const rawContent = completion.choices[0]?.message?.content || "[]";
    const cleanedContent = rawContent.replace(/```json/g, "").replace(/```/g, "").trim();
    
    let insights = [];
    try {
      insights = JSON.parse(cleanedContent);
    } catch {
      insights = [
        {
          type: "trend",
          title: "Analisis Penjualan",
          detail: cleanedContent.replace(/[^\w\s.,\-()]/gi, "")
        }
      ];
    }

    return NextResponse.json({ success: true, data: insights });
  } catch (error: any) {
    console.error("AI Insights API Error:", error);
    return NextResponse.json({ success: false, message: error.message || "Terjadi kesalahan pada AI API." }, { status: 500 });
  }
}
