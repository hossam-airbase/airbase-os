import { randomUUID } from "node:crypto";
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import type { AiAdvisoryResponse, ApmeActionType, MarketRegimeType } from "../domain/types.ts";

const APME_ACTIONS = [
  "HOLD",
  "MOVE_STOP",
  "TRAIL_STOP",
  "TAKE_PARTIAL_PROFIT",
  "REDUCE_POSITION",
  "CLOSE_POSITION",
  "EMERGENCY_CLOSE",
  "NO_ACTION",
] as const satisfies readonly ApmeActionType[];

const MARKET_REGIMES = [
  "STRONG_BULLISH_TREND",
  "WEAK_BULLISH_TREND",
  "STRONG_BEARISH_TREND",
  "WEAK_BEARISH_TREND",
  "SIDEWAYS_CONSOLIDATION",
  "HIGH_VOLATILITY_EXPANSION",
  "LOW_VOLATILITY_COMPRESSION",
  "NEWS_DRIVEN_VOLATILITY",
  "UNSTABLE_ABNORMAL",
] as const satisfies readonly MarketRegimeType[];

export const AiOutputSchema = z.object({
  action: z.enum(APME_ACTIONS),
  marketRegime: z.enum(MARKET_REGIMES),
  confidence: z.number().min(0).max(1),
  evidence: z.array(z.string().min(1).max(300)).min(1).max(8),
  riskAssessment: z.object({
    thesisValid: z.boolean(),
    recommendedStopChange: z.boolean(),
    portfolioRiskIncreased: z.boolean(),
    notes: z.string().max(600),
  }),
});

const JSON_RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    action: { type: "string", enum: [...APME_ACTIONS] },
    marketRegime: { type: "string", enum: [...MARKET_REGIMES] },
    confidence: { type: "number" },
    evidence: { type: "array", items: { type: "string" } },
    riskAssessment: {
      type: "object",
      properties: {
        thesisValid: { type: "boolean" },
        recommendedStopChange: { type: "boolean" },
        portfolioRiskIncreased: { type: "boolean" },
        notes: { type: "string" },
      },
      required: ["thesisValid", "recommendedStopChange", "portfolioRiskIncreased", "notes"],
    },
  },
  required: ["action", "marketRegime", "confidence", "evidence", "riskAssessment"],
};

const SYSTEM_PROMPT = [
  "You are an institutional quantitative trading advisor inside Airbase OS.",
  "You are strictly ADVISORY: you do not have broker credentials, cannot place orders, and cannot override deterministic risk limits.",
  "Base your analysis strictly on the factual broker market/position metrics provided in the prompt. Never fabricate prices, fills, or historical data.",
  "Return concise, evidence-grounded JSON matching the exact schema.",
].join(" ");

export function getAiProviderStatus(): {
  geminiConfigured: boolean;
  openaiConfigured: boolean;
} {
  return {
    geminiConfigured: Boolean(process.env["GEMINI_API_KEY"]?.trim()),
    openaiConfigured: Boolean(process.env["OPENAI_API_KEY"]?.trim()),
  };
}

let cachedGemini: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env["GEMINI_API_KEY"]?.trim();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured in Settings -> Secrets.");
  }
  if (!cachedGemini) {
    cachedGemini = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    });
  }
  return cachedGemini;
}

export async function runGeminiAdvisory(params: {
  instrument: string | null;
  positionId: string | null;
  taskType: string;
  contextJson: string;
}): Promise<AiAdvisoryResponse> {
  const started = Date.now();
  const ai = getGeminiClient();
  const model = "gemini-helium";

  const interaction = await ai.interactions.create({
    model,
    input: `Task: ${params.taskType}\nInstrument: ${params.instrument ?? "PORTFOLIO"}\nFactual Broker Context:\n${params.contextJson}`,
    system_instruction: SYSTEM_PROMPT,
    store: false,
    response_format: {
      type: "text",
      mime_type: "application/json",
      schema: JSON_RESPONSE_SCHEMA,
    },
  });

  const rawText = interaction.output_text?.trim();
  if (!rawText) {
    throw new Error("Gemini returned an empty advisory response.");
  }
  const parsed = AiOutputSchema.parse(JSON.parse(rawText));
  const latencyMs = Date.now() - started;

  return {
    decisionId: randomUUID(),
    provider: "gemini",
    model,
    instrument: params.instrument,
    positionId: params.positionId,
    action: parsed.action,
    marketRegime: parsed.marketRegime,
    confidence: parsed.confidence,
    evidence: parsed.evidence,
    riskAssessment: parsed.riskAssessment,
    expiresAt: new Date(Date.now() + 10 * 60_000).toISOString(),
    latencyMs,
  };
}

export async function runOpenAiAdvisory(params: {
  instrument: string | null;
  positionId: string | null;
  taskType: string;
  contextJson: string;
}): Promise<AiAdvisoryResponse> {
  const apiKey = process.env["OPENAI_API_KEY"]?.trim();
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not configured in Settings -> Secrets.");
  }
  const started = Date.now();
  const model = "gpt-4o-mini";

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        {
          role: "user",
          content: `Task: ${params.taskType}\nInstrument: ${params.instrument ?? "PORTFOLIO"}\nFactual Broker Context:\n${params.contextJson}\nReturn JSON with keys: action, marketRegime, confidence, evidence, riskAssessment { thesisValid, recommendedStopChange, portfolioRiskIncreased, notes }.`,
        },
      ],
      response_format: { type: "json_object" },
    }),
    signal: AbortSignal.timeout(20_000),
  });

  if (!res.ok) {
    throw new Error(`OpenAI API request failed (HTTP ${res.status}).`);
  }
  const body = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = body.choices?.[0]?.message?.content?.trim();
  if (!content) {
    throw new Error("OpenAI returned an empty advisory response.");
  }
  const parsed = AiOutputSchema.parse(JSON.parse(content));
  const latencyMs = Date.now() - started;

  return {
    decisionId: randomUUID(),
    provider: "openai",
    model,
    instrument: params.instrument,
    positionId: params.positionId,
    action: parsed.action,
    marketRegime: parsed.marketRegime,
    confidence: parsed.confidence,
    evidence: parsed.evidence,
    riskAssessment: parsed.riskAssessment,
    expiresAt: new Date(Date.now() + 10 * 60_000).toISOString(),
    latencyMs,
  };
}
