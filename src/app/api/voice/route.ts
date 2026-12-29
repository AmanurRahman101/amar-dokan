import { NextResponse } from "next/server";
import { callGeminiVoice, callSarvamRescueStt } from "@/lib/ai/geminiClient";
import { parseLocalUtterance } from "@/lib/ai/localParser";
import { buildCompactCatalogContext, searchTopKCatalog } from "@/lib/search/catalogSearch";
import type { Item, ItemAlias, LocationNode, Party, StockBalance } from "@/lib/types";

interface VoiceRequestBody {
  audioBase64?: string;
  mimeType?: string;
  audioSeconds?: number;
  transcriptText?: string;
  items: Item[];
  aliases: ItemAlias[];
  locations: LocationNode[];
  balances: StockBalance[];
  parties: Party[];
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as VoiceRequestBody;
    const {
      audioBase64,
      mimeType,
      audioSeconds,
      transcriptText,
      items = [],
      aliases = [],
      locations = [],
      balances = [],
      parties = [],
    } = body;

    // Top-K hybrid retrieval keeps prompt tokens flat even at 5,000 SKUs
    const topK = searchTopKCatalog(transcriptText || "", items, aliases, locations, balances, 8);
    const catalogContext = buildCompactCatalogContext(topK, locations, parties);

    // 1. Live Gemini 3.1 Flash-Lite path when GEMINI_API_KEY is configured
    if (process.env.GEMINI_API_KEY && (audioBase64 || transcriptText)) {
      let result = await callGeminiVoice({
        audioBase64,
        mimeType,
        transcriptText,
        catalogContext,
        audioSeconds,
      });

      // 2. Optional 5% Sarvam Saaras v4 rescue if Gemini confidence is low on noisy dialect audio
      if (result && result.confidence < 0.65 && audioBase64 && mimeType && process.env.SARVAM_API_KEY) {
        const rescuedTranscript = await callSarvamRescueStt(audioBase64, mimeType);
        if (rescuedTranscript) {
          const secondPass = await callGeminiVoice({
            transcriptText: rescuedTranscript,
            catalogContext,
            audioSeconds,
          });
          if (secondPass) {
            result = {
              ...secondPass,
              transcript: rescuedTranscript,
              telemetry: { ...secondPass.telemetry, provider: "sarvam-saaras-v4" },
            };
          }
        }
      }

      if (result) {
        return NextResponse.json(result);
      }
    }

    // 3. Zero-credential / Offline-capable smart Bangla & Banglish local parser
    const effectiveText = transcriptText?.trim() || "";
    if (!effectiveText) {
      return NextResponse.json({
        transcript: "",
        intent: "unknown",
        confidence: 0.25,
        confidenceBand: "low",
        replyBn:
          "ডেমো মোডে ব্রাউজারের ভয়েস টেক্সট পাওয়া যায়নি। GEMINI_API_KEY যোগ করুন অথবা নিচে লিখে বা উদাহরণ ট্যাপ করে দেখুন।",
        replyEn:
          "Browser speech transcript unavailable in keyless mode. Add GEMINI_API_KEY for native Bangla audio, or tap an example / type below.",
        lines: [],
        telemetry: {
          provider: "local-parser",
          inputTokens: 0,
          outputTokens: 0,
          audioSeconds,
          estimatedBdt: 0,
          latencyMs: 5,
        },
      });
    }

    const parsed = parseLocalUtterance(effectiveText, {
      items,
      aliases,
      locations,
      balances,
      parties,
      audioSeconds,
    });
    return NextResponse.json(parsed);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Voice processing failed" },
      { status: 500 }
    );
  }
}
