import { NextResponse } from "next/server";
import { DEFAULT_LIVE_MODEL, DEFAULT_MULTIMODAL_MODEL } from "@/lib/ai/liveConfig";

export async function GET() {
  const hasKey = Boolean(process.env.GEMINI_API_KEY);
  const liveModel = process.env.GEMINI_LIVE_MODEL || DEFAULT_LIVE_MODEL;
  const multimodalModel = process.env.GEMINI_MODEL || DEFAULT_MULTIMODAL_MODEL;

  return NextResponse.json({
    ok: true,
    liveVoiceEnabled: hasKey,
    liveVoiceModel: liveModel,
    multimodalModel,
    voiceProvider: hasKey ? `${liveModel} + ${multimodalModel}` : "local-parser",
    sarvamRescueEnabled: Boolean(process.env.SARVAM_API_KEY),
    supabaseSyncEnabled: Boolean(
      process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
    ),
  });
}
