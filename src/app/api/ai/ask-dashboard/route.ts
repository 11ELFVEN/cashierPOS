import { NextResponse } from "next/server";
import { getAIClient, DEFAULT_AI_MODEL } from "@/lib/ai";
import { getSession } from "@/lib/session";

const sanitizeText = (value: unknown) =>
  String(value || "")
    .replace(/[\p{Extended_Pictographic}\uFE0F]/gu, "")
    .replace(/[^\p{L}\p{N}\s.,:;!?%()/+\-'"&]/gu, "")
    .replace(/\s+/g, " ")
    .trim();

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ success: false, message: "Sesi tidak valid." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const question = sanitizeText(body?.question);
    const context = body?.context;

    if (!question) {
      return NextResponse.json({ success: false, message: "Pertanyaan belum diisi." }, { status: 400 });
    }

    let ai;
    try {
      ai = getAIClient();
    } catch (error) {
      return NextResponse.json({
        success: false,
        message: error instanceof Error ? error.message : "API key AI belum dikonfigurasi."
      }, { status: 500 });
    }

    const systemPrompt = `Anda adalah analis dashboard WNB Kasir.
Jawab pertanyaan pengguna berdasarkan konteks ringkasan yang diberikan.

ATURAN STRICT:
1. Dilarang memakai emoji atau emoticon.
2. Dilarang membahas stok, bahan baku dapur, prediksi inventory, atau pembelian bahan.
3. Dilarang menyarankan diskon, potongan harga, promo, voucher, atau perubahan harga otomatis.
4. Jika data tidak cukup, katakan bahwa data belum cukup dan beri langkah operasional yang aman.
5. Jawab singkat, praktis, dan dalam Bahasa Indonesia. Maksimal 4 kalimat.`;

    const completion = await ai.chat.completions.create({
      model: DEFAULT_AI_MODEL,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: `Pertanyaan: ${question}\n\nKonteks dashboard:\n${JSON.stringify(context || {}, null, 2)}` }
      ],
      temperature: 0.3,
    });

    const answer = sanitizeText(completion.choices[0]?.message?.content || "");
    return NextResponse.json({ success: true, data: answer || "Belum ada jawaban yang bisa dibuat dari data saat ini." });
  } catch (error) {
    return NextResponse.json({
      success: false,
      message: error instanceof Error ? error.message : "Terjadi kesalahan pada Ask Dashboard."
    }, { status: 500 });
  }
}
