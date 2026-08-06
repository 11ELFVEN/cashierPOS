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

    const systemPrompt = `Anda adalah analis penjualan warung makan WNB Kasir.
Tugas Anda adalah menganalisis data ringkasan penjualan sesuai periode filter aktif dan memberikan 3-4 insight terbaik.

ATURAN STRICT:
1. DILARANG MENGGUNAKAN EMOJI ATAU EMOTICON APAPUN!
2. DILARANG MENYEBUT ATAU MEMBERIKAN SARAN TENTANG STOK, KETERSEDIAAN, PERSEDIAAN, BAHAN BAKU, DAPUR, ATAU INVENTARIS!
3. DILARANG MENYARANKAN DISKON, POTONGAN HARGA, PROMO, ATAU VOUCHER OTOMATIS. Diskon adalah keputusan manual pemilik/kasir.
4. Gunakan istilah periode aktif dari field "periodeAktif" atau "filterDate". Jika filter bukan "Hari Ini", JANGAN menyebut "hari ini" di judul maupun detail.
5. Angka utama yang wajib dipakai adalah "totalOmzetPeriode", "totalTransaksiPeriode", dan "produkTerjualPeriode". Field lama yang mengandung kata HariIni hanya kompatibilitas, bukan label periode.
6. Fokus pada: tren omzet periode aktif, jumlah transaksi periode aktif, produk terjual periode aktif, minat pelanggan, kombinasi produk (cross-selling tanpa diskon), metode bayar, dan jam paling ramai.
7. Jika data pembanding tersedia, bandingkan periode aktif dengan pembanding yang relevan. Jangan memaksakan perbandingan hari ini vs kemarin untuk filter Minggu Ini atau Bulan Ini.
8. Jawaban HARUS berupa JSON Array murni yang valid tanpa pembungkus markdown (tanpa backtick json), dengan skema berikut:
[
  {
    "type": "trend" | "combo" | "demand" | "peak",
    "title": "Judul Insight Singkat",
    "detail": "Penjelasan detail dan saran aksi konkret dalam Bahasa Indonesia."
  }
]`;

    const userPrompt = `Berikut adalah data ringkasan penjualan warung. Periode aktif saat ini adalah "${salesSummary.periodeAktif || salesSummary.filterDate || "Periode Terpilih"}". Gunakan label periode aktif tersebut dalam jawaban:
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
