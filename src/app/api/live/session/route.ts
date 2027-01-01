import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import {
  buildLiveShopSystemInstruction,
  DEFAULT_LIVE_MODEL,
  DEFAULT_LIVE_VOICE,
  LIVE_SHOP_TOOLS,
} from "@/lib/ai/liveConfig";
import type { Item, ItemAlias, Lang, LocationNode, Party, Shop, StockBalance } from "@/lib/types";

interface LiveSessionRequest {
  shop: Pick<Shop, "name" | "nameBn" | "presetType"> | null;
  lang: Lang;
  locations: LocationNode[];
  items: Item[];
  aliases: ItemAlias[];
  balances: StockBalance[];
  parties: Party[];
}

export async function POST(req: Request) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "GEMINI_API_KEY is not configured on the server." },
      { status: 503 }
    );
  }

  try {
    const body = (await req.json()) as LiveSessionRequest;
    const model = process.env.GEMINI_LIVE_MODEL || DEFAULT_LIVE_MODEL;
    const lang: Lang = body.lang === "en" ? "en" : "bn";

    const systemInstruction = buildLiveShopSystemInstruction({
      shop: body.shop ?? null,
      lang,
      locations: body.locations ?? [],
      items: body.items ?? [],
      aliases: body.aliases ?? [],
      balances: body.balances ?? [],
      parties: body.parties ?? [],
    });

    const serverAi = new GoogleGenAI({
      apiKey,
      httpOptions: { apiVersion: "v1beta" },
    });

    // Live Interactions API (v1beta): store=false, lowercase thinking_level, array speech_config
    const interaction = await serverAi.interactions.create({
      model,
      store: false,
      system_instruction: systemInstruction,
      tools: LIVE_SHOP_TOOLS,
      generation_config: {
        thinking_level: "minimal",
        speech_config: [
          {
            voice: DEFAULT_LIVE_VOICE,
            language: lang === "bn" ? "bn-BD" : "en-US",
          },
        ],
      },
      api_version: "v1beta",
    });

    // Mint an interaction-scoped ephemeral token so GEMINI_API_KEY never leaves the server
    const tokenResp = await serverAi.interactions.authTokens.create(interaction.id, {
      api_version: "v1beta",
    });

    return NextResponse.json({
      interactionId: interaction.id,
      authToken: tokenResp.auth_token,
      model,
      voice: DEFAULT_LIVE_VOICE,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Failed to initialize Gemini Live session",
      },
      { status: 500 }
    );
  }
}
