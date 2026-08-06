"use client";

import type { ReactNode } from "react";
import { useMemo, useState } from "react";
import { Bot, CalendarCheck, CheckSquare, MessageSquareText, RefreshCw, Send, Sparkles, TrendingUp } from "lucide-react";
import {
  buildCustomerInterestWatch,
  buildDailyBrief,
  buildOperationalChecklist,
  buildPeriodSalesAnalysis,
  buildShiftSummary,
  buildTimeSalesWatch,
  sanitizeText,
  type SalesArrayRow,
  type SalesObjectRow,
  type ShiftObjectRow,
} from "@/lib/aiFeatures";

interface AIDashboardToolkitProps {
  salesSummary: Record<string, unknown>;
  allSalesReports: Array<SalesArrayRow | SalesObjectRow>;
  shiftReports: ShiftObjectRow[];
  filterDate: string;
  customDate?: string;
}

const quickQuestions = [
  "Bagaimana tren periode aktif dibanding pembandingnya?",
  "Jam ramai pada filter ini kapan?",
  "Metode bayar apa yang paling dominan?",
];

export default function AIDashboardToolkit({ salesSummary, allSalesReports, shiftReports, filterDate, customDate }: AIDashboardToolkitProps) {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const periodAnalysis = useMemo(() => buildPeriodSalesAnalysis(allSalesReports, filterDate, customDate), [allSalesReports, filterDate, customDate]);
  const dailyBrief = useMemo(() => buildDailyBrief(periodAnalysis), [periodAnalysis]);
  const interestWatch = useMemo(() => buildCustomerInterestWatch(allSalesReports), [allSalesReports]);
  const checklist = useMemo(() => buildOperationalChecklist(periodAnalysis), [periodAnalysis]);
  const shiftSummary = useMemo(() => buildShiftSummary(shiftReports), [shiftReports]);
  const timeSalesWatch = useMemo(() => buildTimeSalesWatch(periodAnalysis), [periodAnalysis]);

  const askDashboard = async (overrideQuestion?: string) => {
    const safeQuestion = sanitizeText(overrideQuestion || question);
    if (!safeQuestion) return;

    setLoading(true);
    setErrorMsg("");
    setAnswer("");
    setQuestion(safeQuestion);

    try {
      const res = await fetch("/api/ai/ask-dashboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: safeQuestion,
          context: {
            salesSummary,
            periodAnalysis,
            timeSalesWatch,
            shiftSummary,
            interestWatch,
            checklist,
          }
        })
      });

      const json = await res.json();
      if (json.success) {
        setAnswer(sanitizeText(json.data));
      } else {
        setErrorMsg(json.message || "Gagal menjawab pertanyaan.");
      }
    } catch {
      setErrorMsg("Tidak dapat terhubung ke layanan AI.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 2xl:grid-cols-[minmax(0,1fr)_420px] gap-5">
      <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-[#EF3924]/10 flex items-center justify-center text-[#EF3924]">
            <CalendarCheck className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-black text-slate-800">Brief Harian</h3>
            <p className="text-[11px] text-slate-400 font-medium">Ringkasan cepat dari data dashboard yang sedang terbaca</p>
          </div>
          </div>
          <span className="w-fit bg-slate-50 border border-slate-100 rounded-lg px-2.5 py-1 text-[10px] font-black text-slate-500 uppercase tracking-wider">
            Filter: {filterDate}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {dailyBrief.map((item) => (
            <div key={item.label} className="bg-slate-50/80 border border-slate-100 rounded-xl p-3.5 min-h-[82px]">
              <p className="text-[9px] font-black text-slate-400 uppercase tracking-wider mb-1">{item.label}</p>
              <p className="text-[11px] font-bold text-slate-700 leading-relaxed">{item.value}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-4 gap-3">
          <InsightList
            icon={<CalendarCheck className="w-4 h-4" />}
            title="Waktu & Penjualan"
            items={timeSalesWatch}
            tone="amber"
          />
          <InsightList
            icon={<TrendingUp className="w-4 h-4" />}
            title="Minat Pelanggan"
            items={interestWatch}
            tone="blue"
          />
          <InsightList
            icon={<CheckSquare className="w-4 h-4" />}
            title="Checklist Operasional"
            items={checklist}
            tone="emerald"
          />
          <div className="bg-slate-50/80 border border-slate-100 rounded-xl p-3">
            <div className="flex items-center gap-2 mb-2 text-purple-700">
              <Sparkles className="w-4 h-4" />
              <h4 className="text-xs font-black text-slate-800">Summary Shift</h4>
            </div>
            <p className="text-[11px] text-slate-600 leading-relaxed font-medium">{shiftSummary}</p>
          </div>
        </div>
      </div>

      <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 space-y-4 h-fit">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-slate-900 flex items-center justify-center text-white">
            <Bot className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-black text-slate-800">Ask Dashboard</h3>
            <p className="text-[11px] text-slate-400 font-medium">Tanya data penjualan yang sedang tampil</p>
          </div>
        </div>

        <div className="space-y-2">
          {quickQuestions.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => askDashboard(item)}
              disabled={loading}
              className="w-full text-left bg-slate-50 hover:bg-slate-100 border border-slate-100 rounded-xl px-3 py-2 text-[11px] font-bold text-slate-600 disabled:opacity-50"
            >
              {item}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
          <MessageSquareText className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") askDashboard();
            }}
            placeholder="Tanya insight dashboard..."
            className="w-full bg-transparent text-xs font-bold text-slate-700 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => askDashboard()}
            disabled={loading || !question.trim()}
            className="w-7 h-7 rounded-lg bg-[#EF3924] text-white flex items-center justify-center disabled:opacity-40"
            title="Kirim pertanyaan"
          >
            {loading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
          </button>
        </div>

        {errorMsg && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-[11px] font-bold text-amber-700">
            {errorMsg}
          </div>
        )}

        {answer && (
          <div className="bg-slate-900 text-white rounded-xl p-3">
            <p className="text-[11px] leading-relaxed font-medium">{answer}</p>
          </div>
        )}
      </div>
    </div>
  );
}

function InsightList({ icon, title, items, tone }: { icon: ReactNode; title: string; items: string[]; tone: "blue" | "emerald" | "amber" }) {
  const toneClass = tone === "blue" ? "text-blue-700" : tone === "amber" ? "text-amber-700" : "text-emerald-700";

  return (
    <div className="bg-slate-50/80 border border-slate-100 rounded-xl p-3">
      <div className={`flex items-center gap-2 mb-2 ${toneClass}`}>
        {icon}
        <h4 className="text-xs font-black text-slate-800">{title}</h4>
      </div>
      <div className="space-y-1.5">
        {items.slice(0, 3).map((item, index) => (
          <p key={`${title}-${index}`} className="text-[11px] text-slate-600 leading-relaxed font-medium">
            {item}
          </p>
        ))}
      </div>
    </div>
  );
}
