import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    ok: true,
    voiceProvider: process.env.GEMINI_API_KEY
      ? process.env.GEMINI_MODEL || "gemini-3.1-flash-lite"
      : "local-parser",
    sarvamRescueEnabled: Boolean(process.env.SARVAM_API_KEY),
    supabaseSyncEnabled: Boolean(
      process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
    ),
  });
}
