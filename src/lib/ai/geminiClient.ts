// Latest Gemini Interactions API client:
// - Multimodal voice clips, text & rare challan/part photos via `gemini-helium` (v1/interactions, thinking_level: "minimal")
// - Live real-time voice sessions handled via `gemini-live-1` in /api/live/session
// - Optional Sarvam AI saaras:v4 (6.9% Bangla CER) 5% dialect rescue hook

import { GoogleGenAI } from "@google/genai";
import type { ParsedVoiceResponse, TokenTelemetry } from "../types";
import { DEFAULT_MULTIMODAL_MODEL } from "./liveConfig";

const BDT_PER_USD = 125.34; // Verified BB Dec 28, 2026 baseline

const VOICE_SYSTEM_PROMPT = `You are Amar Dokan, a calm, ultra-accurate Bangladeshi shop assistant managing a spatial inventory map and baki khata (including grocery, hardware, pharmacy, and messy car parts workshops).
Understand colloquial Bangla, Banglish, regional dialects (Dhakaiya, Sylheti, Chittagonian, Noakhali), car models, OEM part codes, and English.
Normalize BD units: paoa=0.25, adha=0.5, sowa=1.25, der=1.5, arai=2.5, hali=4, dojon=12, kuri=20, mon=40kg, set, pair/jora, can, drum.
CLOSED-WORLD RULE: Only use itemId and locationId values present in the provided shop catalog. Never hallucinate IDs.
If two catalog items match closely (e.g. 1L vs 2L, 20mg vs 40mg, Axio vs Noah brake pad), set confidenceBand="low" and return candidateOptions.
If audio is noisy, quantity > 5x normal, or baki customer is unclear, set confidenceBand="medium" and mark uncertainFields.
Return compact JSON ONLY matching:
{
  "transcript": "exact Bangla/Banglish transcript",
  "intent": "setup_add|sale|baki_sale|baki_pay|restock|transfer|return_in|damage|override|query|undo|unknown",
  "confidence": 0.0-1.0,
  "confidenceBand": "high|medium|low",
  "replyBn": "1 short natural Bangla sentence (tail-loaded number)",
  "replyEn": "1 short English sentence",
  "lines": [
    {
      "id": "l1",
      "eventType": "setup_add|sale|baki_sale|baki_pay|restock|transfer|return_in|damage|override",
      "itemId": "existing id or omit if new",
      "itemName": "Bangla name",
      "locationId": "existing id or omit",
      "locationName": "Bangla shelf/rack name",
      "toLocationId": "optional for transfer",
      "toLocationName": "optional",
      "qty": 1,
      "uom": "pcs|set|pair|can|drum|kg|g|L|strip|box|carton|dozen|hali|ft|goj|sack",
      "unitPrice": 0,
      "partyName": "optional customer name",
      "bakiAmount": 0,
      "uncertainFields": ["qty"],
      "candidateOptions": [{"itemId":"...","label":"...","locationName":"...","qty":0,"sellPrice":0}]
    }
  ]
}`;

const VOICE_RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    transcript: { type: "string" },
    intent: {
      type: "string",
      enum: [
        "setup_add",
        "sale",
        "baki_sale",
        "baki_pay",
        "restock",
        "transfer",
        "return_in",
        "damage",
        "override",
        "query",
        "undo",
        "unknown",
      ],
    },
    confidence: { type: "number" },
    confidenceBand: { type: "string", enum: ["high", "medium", "low"] },
    replyBn: { type: "string" },
    replyEn: { type: "string" },
    lines: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          eventType: { type: "string" },
          itemId: { type: "string" },
          itemName: { type: "string" },
          locationId: { type: "string" },
          locationName: { type: "string" },
          toLocationId: { type: "string" },
          toLocationName: { type: "string" },
          qty: { type: "number" },
          uom: { type: "string" },
          unitPrice: { type: "number" },
          buyCost: { type: "number" },
          partyName: { type: "string" },
          bakiAmount: { type: "number" },
          uncertainFields: { type: "array", items: { type: "string" } },
          candidateOptions: {
            type: "array",
            items: {
              type: "object",
              properties: {
                itemId: { type: "string" },
                label: { type: "string" },
                locationName: { type: "string" },
                qty: { type: "number" },
                sellPrice: { type: "number" },
              },
            },
          },
        },
        required: ["id", "eventType", "itemName", "locationName", "qty", "uom"],
      },
    },
  },
  required: ["transcript", "intent", "confidence", "confidenceBand", "replyBn", "replyEn", "lines"],
};

function parseJsonSafe<T>(raw: string | null | undefined): T | null {
  if (!raw) return null;
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "");
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    return null;
  }
}

export async function callGeminiVoice(params: {
  audioBase64?: string;
  mimeType?: string;
  transcriptText?: string;
  catalogContext: string;
  audioSeconds?: number;
}): Promise<ParsedVoiceResponse | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const model = process.env.GEMINI_MODEL || DEFAULT_MULTIMODAL_MODEL;
  const started = Date.now();

  const inputBlocks: Array<Record<string, unknown>> = [
    { type: "text", text: `SHOP CATALOG CONTEXT:\n${params.catalogContext}` },
  ];

  if (params.audioBase64 && params.mimeType) {
    inputBlocks.push({
      type: "audio",
      mime_type: params.mimeType,
      data: params.audioBase64,
    });
    inputBlocks.push({
      type: "text",
      text: "Transcribe and parse this Bangladeshi shopkeeper voice clip into JSON.",
    });
  } else if (params.transcriptText) {
    inputBlocks.push({ type: "text", text: `UTTERANCE: ${params.transcriptText}` });
  } else {
    return null;
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const interaction = await ai.interactions.create({
      model,
      store: false,
      system_instruction: VOICE_SYSTEM_PROMPT,
      input: inputBlocks as never,
      generation_config: {
        thinking_level: "minimal",
      },
      response_format: VOICE_RESPONSE_SCHEMA,
    });

    const parsed = parseJsonSafe<Omit<ParsedVoiceResponse, "telemetry">>(interaction.output_text);
    if (!parsed) return null;

    const usage = interaction.usage;
    const inputTokens = usage?.total_input_tokens ?? 800;
    const outputTokens = usage?.total_output_tokens ?? 60;
    // Gemini Helium list pricing ($1.50/1M input, $7.50/1M output)
    const usd = (inputTokens * 1.5 + outputTokens * 7.5) / 1_000_000;

    const provider: TokenTelemetry["provider"] =
      model === "gemini-3.5-flash-lite"
        ? "gemini-3.5-flash-lite"
        : model === "gemini-3.1-flash-lite"
        ? "gemini-3.1-flash-lite"
        : "gemini-helium";

    const telemetry: TokenTelemetry = {
      provider,
      inputTokens,
      outputTokens,
      audioSeconds: params.audioSeconds,
      estimatedBdt: Number((usd * BDT_PER_USD).toFixed(4)),
      latencyMs: Date.now() - started,
    };

    return {
      ...parsed,
      lines: Array.isArray(parsed.lines) ? parsed.lines : [],
      telemetry,
    };
  } catch {
    return null;
  }
}

export async function callSarvamRescueStt(audioBase64: string, mimeType: string): Promise<string | null> {
  const apiKey = process.env.SARVAM_API_KEY;
  if (!apiKey) return null;

  try {
    const bytes = Buffer.from(audioBase64, "base64");
    const form = new FormData();
    form.append("file", new Blob([bytes], { type: mimeType }), "clip.webm");
    form.append("model", "saaras:v4");
    form.append("language_code", "bn-IN");
    form.append("mode", "codemix");

    const res = await fetch("https://api.sarvam.ai/speech-to-text", {
      method: "POST",
      headers: { "api-subscription-key": apiKey },
      body: form,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { transcript?: string };
    return data.transcript?.trim() || null;
  } catch {
    return null;
  }
}

export async function callGeminiImageVision(params: {
  imageBase64: string;
  mimeType: string;
  trigger: "challan_ocr" | "part_match" | "label_read" | "variant_ref" | "rack_anchor";
  catalogContext: string;
}) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const model = process.env.GEMINI_MODEL || DEFAULT_MULTIMODAL_MODEL;
  const promptByTrigger: Record<typeof params.trigger, string> = {
    challan_ocr:
      "Read this Bangladeshi supplier memo/challan. Extract each item, qty, uom, and buyCost/unitPrice into PENDING_DRAFT lines. Flag handwritten or blurry digits in uncertainFields.",
    part_match:
      "Identify this loose hardware/spare part or car part and match it against SHOP CATALOG CONTEXT. Return best matching candidateOptions.",
    label_read:
      "Read this medicine box/strip/IMEI/pesticide/part label. Extract brand, strength/spec, batch, expiry or serial into itemName and lines.",
    variant_ref:
      "Describe this garment/product variant (design, color, rough category) concisely in Bangla and English.",
    rack_anchor:
      "Summarize the visible shelf/rack items as a quick overview draft without committing stock automatically.",
  };

  try {
    const ai = new GoogleGenAI({ apiKey });
    const interaction = await ai.interactions.create({
      model,
      store: false,
      system_instruction: VOICE_SYSTEM_PROMPT,
      input: [
        {
          type: "text",
          text: `TASK: ${promptByTrigger[params.trigger]}\n\n${params.catalogContext}`,
        },
        {
          type: "image",
          mime_type: params.mimeType,
          data: params.imageBase64,
        },
      ] as never,
      generation_config: {
        thinking_level: "minimal",
      },
      response_format: VOICE_RESPONSE_SCHEMA,
    });

    return parseJsonSafe<Partial<ParsedVoiceResponse>>(interaction.output_text);
  } catch {
    return null;
  }
}
