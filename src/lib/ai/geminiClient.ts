// Live Gemini 3.1 Flash-Lite (native Bangla audio + rare WebP vision, thinking OFF)
// + Optional Sarvam AI saaras:v4 (6.9% Bangla CER) 5% rescue hook

import type { ParsedVoiceResponse, TokenTelemetry } from "../types";

const BDT_PER_USD = 125.34; // Verified BB Dec 28, 2026 baseline

const VOICE_SYSTEM_PROMPT = `You are Amar Dokan, a calm, ultra-accurate Bangladeshi shop assistant managing a spatial inventory map and baki khata (including grocery, hardware, pharmacy, and messy car parts workshops).
Understand colloquial Bangla, Banglish, regional dialects (Dhakaiya, Sylheti, Chittagonian, Noakhali), car models, OEM part codes, and English.
Normalize BD units: paoa=0.25, adha=0.5, sowa=1.25, der=1.5, arai=2.5, hali=4, dojon=12, kuri=20, mon=40kg, set, pair/jora, can, drum.
CLOSED-WORLD RULE: Only use itemId and locationId values present in the provided shop catalog. Never hallucinate IDs.
If two catalog items match closely (e.g. 1L vs 2L, 20mg vs 40mg, Axio vs Noah brake pad), set confidenceBand="low" and return candidateOptions.
If audio is noisy, quantity > 5x normal, or baki customer is unclear, set confidenceBand="medium" and mark uncertainFields.
Return compact JSON matching:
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

export async function callGeminiVoice(params: {
  audioBase64?: string;
  mimeType?: string;
  transcriptText?: string;
  catalogContext: string;
  audioSeconds?: number;
}): Promise<ParsedVoiceResponse | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const model = process.env.GEMINI_MODEL || "gemini-3.1-flash-lite";
  const started = Date.now();

  const parts: Array<Record<string, unknown>> = [
    { text: `SHOP CATALOG CONTEXT:\n${params.catalogContext}` },
  ];

  if (params.audioBase64 && params.mimeType) {
    parts.push({
      inlineData: {
        mimeType: params.mimeType,
        data: params.audioBase64,
      },
    });
    parts.push({ text: "Transcribe and parse this Bangladeshi shopkeeper voice clip into JSON." });
  } else if (params.transcriptText) {
    parts.push({ text: `UTTERANCE: ${params.transcriptText}` });
  } else {
    return null;
  }

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: VOICE_SYSTEM_PROMPT }] },
        contents: [{ role: "user", parts }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: "application/json",
          thinkingConfig: { thinkingBudget: 0 }, // Critical cost guardrail: disable thinking tokens!
        },
      }),
    }
  );

  if (!res.ok) return null;
  const json = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
  };

  const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) return null;

  const parsed = JSON.parse(text) as Omit<ParsedVoiceResponse, "telemetry">;
  const inputTokens = json.usageMetadata?.promptTokenCount ?? 800;
  const outputTokens = json.usageMetadata?.candidatesTokenCount ?? 60;
  const audioToks = Math.round((params.audioSeconds ?? 0) * 32);
  const textInToks = Math.max(0, inputTokens - audioToks);
  const usd = (audioToks * 0.5 + textInToks * 0.25 + outputTokens * 1.5) / 1_000_000;

  const telemetry: TokenTelemetry = {
    provider: "gemini-3.1-flash-lite",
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

  const model = process.env.GEMINI_MODEL || "gemini-3.1-flash-lite";
  const promptByTrigger: Record<typeof params.trigger, string> = {
    challan_ocr:
      "Read this Bangladeshi supplier memo/challan. Extract each item, qty, uom, and buyCost/unitPrice into PENDING_DRAFT lines. Flag handwritten or blurry digits in uncertainFields.",
    part_match:
      "Identify this loose hardware/spare part or product and match it against SHOP CATALOG CONTEXT. Return best matching candidateOptions.",
    label_read:
      "Read this medicine box/strip/IMEI/pesticide/product label. Extract brand, strength/spec, batch, expiry or serial into itemName and lines.",
    variant_ref:
      "Describe this garment/product variant (design, color, rough category) concisely in Bangla and English.",
    rack_anchor:
      "Summarize the visible shelf/rack items as a quick overview draft without committing stock automatically.",
  };

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [
              { text: `${VOICE_SYSTEM_PROMPT}\n\nTASK: ${promptByTrigger[params.trigger]}\n\n${params.catalogContext}` },
              { inlineData: { mimeType: params.mimeType, data: params.imageBase64 } },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: "application/json",
          thinkingConfig: { thinkingBudget: 0 },
        },
      }),
    }
  );

  if (!res.ok) return null;
  const json = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) return null;
  return JSON.parse(text) as Partial<ParsedVoiceResponse>;
}
