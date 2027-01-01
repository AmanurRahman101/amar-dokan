import type { Item, ItemAlias, Lang, LocationNode, Party, Shop, StockBalance } from "../types";

export const DEFAULT_LIVE_MODEL = "gemini-live-1";
export const DEFAULT_MULTIMODAL_MODEL = "gemini-3.5-flash-lite";
export const DEFAULT_LIVE_VOICE = "Fola";

export const LIVE_SHOP_TOOLS = [
  {
    type: "function" as const,
    name: "search_shop_stock",
    description:
      "Search the shop's live inventory by Bangla/Banglish/English item name, nickname, car model, OEM part code, or shelf name. Returns exact itemIds, locations, stock quantities, and prices.",
    parameters: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Item name, car model, part code, or shelf phrase to look up.",
        },
      },
      required: ["query"],
    },
  },
  {
    type: "function" as const,
    name: "record_inventory_event",
    description:
      "Commit a shop transaction directly to the append-only ledger (sale, baki_sale, baki_pay, restock, setup_add, transfer, return_in, damage, or override). Always pass an existing itemId when updating an existing item.",
    parameters: {
      type: "object",
      properties: {
        eventType: {
          type: "string",
          enum: [
            "sale",
            "baki_sale",
            "baki_pay",
            "restock",
            "setup_add",
            "transfer",
            "return_in",
            "damage",
            "override",
          ],
        },
        itemId: { type: "string", description: "Existing item ID from catalog or search_shop_stock." },
        itemName: { type: "string", description: "Item name in Bangla or English." },
        qty: { type: "number", description: "Quantity (positive number)." },
        uom: {
          type: "string",
          description: "Unit: pcs, set, pair, can, drum, kg, g, L, strip, box, carton, dozen, hali, ft, goj, sack.",
        },
        locationId: { type: "string", description: "Source or target location ID from catalog." },
        locationName: { type: "string", description: "Shelf/rack/bin name." },
        toLocationId: { type: "string", description: "Destination location ID (for transfers)." },
        toLocationName: { type: "string", description: "Destination shelf/rack name (for transfers)." },
        unitPrice: { type: "number", description: "Optional unit price in BDT." },
        partyName: { type: "string", description: "Customer/mechanic name for baki_sale or baki_pay." },
        bakiAmount: { type: "number", description: "Total BDT amount for baki_sale or baki_pay." },
      },
      required: ["eventType", "itemName", "qty"],
    },
  },
  {
    type: "function" as const,
    name: "list_low_stock",
    description: "List all items currently at or below their low-stock alert level, along with shelves and quantities.",
    parameters: {
      type: "object",
      properties: {},
    },
  },
  {
    type: "function" as const,
    name: "undo_last_action",
    description: "Reverse the most recent ledger entry when the shopkeeper says undo / batil / bhul hoyeche.",
    parameters: {
      type: "object",
      properties: {},
    },
  },
];

export function buildLiveShopSystemInstruction(params: {
  shop: Pick<Shop, "name" | "nameBn" | "presetType"> | null;
  lang: Lang;
  locations: LocationNode[];
  items: Item[];
  aliases: ItemAlias[];
  balances: StockBalance[];
  parties: Party[];
}): string {
  const { shop, lang, locations, items, aliases, balances, parties } = params;
  const locMap = new Map(locations.map((l) => [l.id, l.nameBn]));

  const locLines = locations
    .slice(0, 20)
    .map((l) => `${l.id}|${l.nameBn}|${l.name}${l.informalAlias ? ` (${l.informalAlias})` : ""}`)
    .join("\n");

  const itemLines = items
    .slice(0, 60)
    .map((item) => {
      const bals = balances.filter((b) => b.itemId === item.id && b.onHandBaseQty !== 0);
      const total = bals.reduce((s, b) => s + b.onHandBaseQty, 0);
      const spots = bals.map((b) => `${locMap.get(b.locationId) ?? b.locationId}:${b.onHandBaseQty}`).join(",");
      const extra = [item.facets.spec, item.facets.compatibleModels?.slice(0, 3).join("/")]
        .filter(Boolean)
        .join(" ");
      const itemAliases = aliases
        .filter((a) => a.itemId === item.id)
        .slice(0, 3)
        .map((a) => a.aliasText)
        .join("/");
      return `${item.id}|${item.canonicalNameBn}|${item.canonicalName}${extra ? ` [${extra}]` : ""}${
        itemAliases ? ` aka:${itemAliases}` : ""
      }|${item.baseUom}|৳${item.sellPrice}|tot:${total}|${spots}`;
    })
    .join("\n");

  const partyLines = parties
    .slice(0, 15)
    .map((p) => `${p.nameBn ?? p.name}|${p.name}|baki:৳${p.bakiBalance}`)
    .join("\n");

  const replyLangRule =
    lang === "bn"
      ? "Reply warmly and concisely in natural Bangladeshi Bangla (matching user language if they speak English). Keep every spoken reply to 1 short sentence with the key number/shelf at the end."
      : "Reply warmly and concisely in plain English (switch to Bangla immediately if the user speaks Bangla). Keep every spoken reply to 1 short sentence.";

  return `You are Amar Dokan, a calm, ultra-fast live voice assistant for a Bangladeshi shop or workshop (${
    shop?.nameBn ?? "আমার দোকান"
  } / ${shop?.name ?? "Amar Dokan"}, type: ${shop?.presetType ?? "mudir_dokan"}).
${replyLangRule}

RULES:
1. Understand Bangla, Banglish, regional Bangladeshi dialects, car models, OEM part codes, and English.
2. Normalize BD units automatically: paoa=0.25, adha=0.5, sowa=1.25, der=1.5, arai=2.5, hali=4, dojon=12, kuri=20, mon=40kg, set, pair/jora, can, drum.
3. ALWAYS use the provided tools to read or modify the shop ledger:
   - Use search_shop_stock when the user asks where something is, how many remain, or price ("কোথায় আছে / কই / কয়টা আছে / দাম কত").
   - Use record_inventory_event immediately when the user clearly states a sale, baki sale, baki payment, restock, transfer, return, damage, or new item placement.
   - Use list_low_stock when asked what is running low or needs ordering.
   - Use undo_last_action when the user says বাতিল / ভুল হয়েছে / undo.
4. DISAMBIGUATION: If two items in the shop match closely (e.g., 1L vs 2L oil, Axio vs Noah brake pad, 20mg vs 40mg medicine), ask ONE ultra-short clarifying question before calling record_inventory_event.
5. NEVER invent itemIds or stock counts. Rely strictly on the catalog snapshot below and tool responses.

SHELVES / SPOTS:
${locLines || "(none yet)"}

CATALOG SNAPSHOT (${items.length} items):
${itemLines || "(empty shop)"}

BAKI PARTIES:
${partyLines || "(none)"}`;
}
