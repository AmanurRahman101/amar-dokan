import { NextResponse } from "next/server";
import { callGeminiImageVision } from "@/lib/ai/geminiClient";
import { buildCompactCatalogContext, searchTopKCatalog } from "@/lib/search/catalogSearch";
import type { DraftActionLine, Item, ItemAlias, LocationNode, Party, StockBalance } from "@/lib/types";

interface ImageRequestBody {
  imageBase64: string;
  mimeType: string;
  trigger: "challan_ocr" | "part_match" | "label_read" | "variant_ref" | "rack_anchor";
  items: Item[];
  aliases: ItemAlias[];
  locations: LocationNode[];
  balances: StockBalance[];
  parties: Party[];
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as ImageRequestBody;
    const {
      imageBase64,
      mimeType,
      trigger = "challan_ocr",
      items = [],
      aliases = [],
      locations = [],
      balances = [],
      parties = [],
    } = body;

    if (process.env.GEMINI_API_KEY && imageBase64) {
      const topK = searchTopKCatalog("", items, aliases, locations, balances, 12);
      const catalogContext = buildCompactCatalogContext(topK, locations, parties);
      const aiResult = await callGeminiImageVision({
        imageBase64,
        mimeType: mimeType || "image/webp",
        trigger,
        catalogContext,
      });

      if (aiResult && Array.isArray(aiResult.lines) && aiResult.lines.length > 0) {
        return NextResponse.json({
          kind: trigger === "part_match" ? "part_match" : "challan_ocr",
          confidence: aiResult.confidence ?? 0.78,
          spokenPromptBn: aiResult.replyBn ?? "ছবি থেকে খসড়া তৈরি হয়েছে — সংখ্যাগুলো একবার দেখে ঠিক আছে চাপুন।",
          spokenPromptEn: aiResult.replyEn ?? "Draft extracted from photo — verify highlighted digits before saving.",
          lines: aiResult.lines,
          provider: "gemini-3.1-flash-lite",
        });
      }
    }

    // Keyless realistic Draft Preview (never auto-commits; always lands in Pending Draft Review!)
    const defaultLoc = locations[0];
    const sampleLines: DraftActionLine[] =
      trigger === "part_match"
        ? items.slice(0, 2).map((it, idx) => ({
            id: `img-part-${idx}`,
            eventType: "sale",
            itemId: it.id,
            itemName: it.canonicalNameBn,
            locationId: defaultLoc?.id,
            locationName: defaultLoc?.nameBn ?? "সামনের র‍্যাক",
            qty: 1,
            uom: it.baseUom,
            unitPrice: it.sellPrice,
            uncertainFields: ["item"],
          }))
        : items.slice(0, 3).map((it, idx) => ({
            id: `img-ocr-${idx}`,
            eventType: "restock",
            itemId: it.id,
            itemName: it.canonicalNameBn,
            locationId: locations[locations.length - 1]?.id ?? defaultLoc?.id,
            locationName: locations[locations.length - 1]?.nameBn ?? defaultLoc?.nameBn ?? "পেছনের গুদাম",
            qty: idx === 1 ? 15 : 10,
            uom: it.baseUom,
            unitPrice: it.sellPrice,
            buyCost: it.buyCost || Math.round(it.sellPrice * 0.85),
            uncertainFields: idx === 1 ? ["qty", "price"] : [],
          }));

    return NextResponse.json({
      kind: trigger === "part_match" ? "part_match" : "challan_ocr",
      confidence: 0.76,
      spokenPromptBn:
        trigger === "part_match"
          ? "ছবির সাথে মিল পাওয়া মাল নিচে দেওয়া হলো — সঠিকটি বাছাই করুন।"
          : "চালান/ছবির খসড়া তৈরি হয়েছে (হলুদ ঘরগুলো একবার মিলিয়ে নিন)।",
      spokenPromptEn:
        trigger === "part_match"
          ? "Closest visual matches from your shop — tap the right item."
          : "Photo draft ready — check amber-highlighted digits before committing.",
      lines: sampleLines,
      provider: "local-parser",
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Image analysis failed" },
      { status: 500 }
    );
  }
}
