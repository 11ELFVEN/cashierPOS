import OpenAI from "openai";

export function getAIClient() {
  const apiKey = process.env.GROQ_API_KEY || process.env.OPENAI_API_KEY || "";
  const baseURL = process.env.GROQ_API_KEY
    ? "https://api.groq.com/openai/v1"
    : process.env.AI_BASE_URL || "https://api.groq.com/openai/v1";

  if (!apiKey) {
    throw new Error("GROQ_API_KEY atau OPENAI_API_KEY belum dikonfigurasi di Environment Variable.");
  }

  return new OpenAI({
    apiKey,
    baseURL,
  });
}

export const DEFAULT_AI_MODEL = process.env.AI_MODEL || "llama-3.3-70b-versatile";
