// Smart Local Bangla / Banglish / English Deterministic Intent Parser
// Runs offline or when GEMINI_API_KEY is not configured, enforcing the same
// 3-band confidence guardrails (high auto-commit, medium confirm, low 2-chip clarify).

import type {
  DraftActionLine,
  EventType,
  Item,
  ItemAlias,
  LocationNode,
  ParsedVoiceResponse,
  Party,
  StockBalance,
} from "../types";
import { searchTopKCatalog } from "../search/catalogSearch";
import { formatBdt, formatNumber, formatQty } from "../i18n/strings";
import { BD_UNIT_TABLE, normalizeBanglaNumbers } from "../units/bdUnits";

export interface LocalParseContext {
  items: Item[];
  aliases: ItemAlias[];
  locations: LocationNode[];
  balances: StockBalance[];
  parties: Party[];
  audioSeconds?: number;
}

function detectUom(clause: string, fallbackUom: string): string {
  const tokens = clause.toLowerCase().split(/[\s,।]+/);
  for (const tok of tokens) {
    const hit = BD_UNIT_TABLE[tok];
    if (hit) return hit.uom;
  }
  return fallbackUom;
}

function extractQtyAndPrice(clause: string): { qty: number; explicitTotal?: number } {
  const norm = normalizeBanglaNumbers(clause);
  const priceMatch = norm.match(/(\d+(?:\.\d+)?)\s*(?:টাকা|taka|tk|bdt)\b/i);
  const explicitTotal = priceMatch ? Number(priceMatch[1]) : undefined;

  // Remove price phrase before picking qty so "120 taka" isn't read as qty 120
  const withoutPrice = norm.replace(/(\d+(?:\.\d+)?)\s*(?:টাকা|taka|tk|bdt)(?=\s|$|[?,।!])/gi, " ");
  // Ignore item specs, OEM part codes, oil viscosities & bottle sizes (e.g., 500mg, 5W-30, 90915-YZZE1, 6PK1230, 4L, H4, 6204)
  const withoutSpecs = withoutPrice
    .replace(/\b\d+w-\d+\b/gi, " ")
    .replace(/\b[a-z0-9]*\d[a-z0-9]*-[a-z0-9]+\b/gi, " ")
    .replace(/\b(?:\d+[a-z]+[a-z0-9]*|[a-z]+\d+[a-z0-9]*)\b/gi, " ")
    .replace(/\b\d+(?:\.\d+)?\s*(?:mg|ml|mm|inch|inchi|ইঞ্চি|মি\.?গ্রা\.?|মি\.?লি\.?)(?=\s|$|[?,।!])/gi, " ")
    .replace(/\b(?:1|2|4|5)\s*(?:l|liter|litre|লিটার)(?=\s|$|[?,।!])/gi, " ")
    .replace(/\b\d{3,5}\b/g, " ");

  const numMatch = withoutSpecs.match(/(?:^|\s)(\d+(?:\.\d+)?)(?=\s|$|[?,।!])/);
  const qty = numMatch ? Number(numMatch[1]) : 1;
  return { qty: qty > 0 ? qty : 1, explicitTotal };
}

function findMentionedLocation(clause: string, locations: LocationNode[]): LocationNode | undefined {
  const lower = clause.toLowerCase();
  return locations.find(
    (l) =>
      lower.includes(l.name.toLowerCase()) ||
      clause.includes(l.nameBn) ||
      l.informalAlias
        .split(",")
        .map((s) => s.trim().toLowerCase())
        .some((al) => al.length > 2 && lower.includes(al))
  );
}

function findMentionedParty(clause: string, parties: Party[]): Party | undefined {
  const lower = clause.toLowerCase();
  return parties.find(
    (p) =>
      lower.includes(p.name.toLowerCase()) ||
      (p.nameBn && clause.includes(p.nameBn)) ||
      p.aliases.some((a) => a.length > 2 && lower.includes(a.toLowerCase()))
  );
}

export function parseLocalUtterance(rawText: string, ctx: LocalParseContext): ParsedVoiceResponse {
  const started = Date.now();
  const transcript = rawText.trim();
  const lower = normalizeBanglaNumbers(transcript).toLowerCase();

  const makeTelemetry = () => ({
    provider: "local-parser" as const,
    inputTokens: Math.max(20, Math.round(transcript.length * 1.4)),
    outputTokens: 48,
    audioSeconds: ctx.audioSeconds,
    estimatedBdt: 0,
    latencyMs: Math.max(12, Date.now() - started),
  });

  if (!transcript) {
    return {
      transcript: "",
      intent: "unknown",
      confidence: 0.2,
      confidenceBand: "low",
      replyBn: "কোনো কথা শোনা যায়নি — আবার একটু কাছে এনে বলুন।",
      replyEn: "Nothing heard — hold the mic a bit closer and try again.",
      lines: [],
      telemetry: makeTelemetry(),
    };
  }

  // 1. UNDO command
  if (/(বাতিল|ভুল হয়েছে|আগেরটা বাদ|undo|cancel last|mistake)/i.test(lower)) {
    return {
      transcript,
      intent: "undo",
      confidence: 0.95,
      confidenceBand: "high",
      replyBn: "শেষের হিসাবটি বাতিল করা হয়েছে।",
      replyEn: "Reversed the latest entry.",
      lines: [],
      telemetry: makeTelemetry(),
    };
  }

  // 2. LOW-STOCK QUERY
  if (/(কোন মাল শেষ|কম আছে|low stock|running low|sesh hoye|কী কী লাগবে)/i.test(lower)) {
    const locMap = new Map(ctx.locations.map((l) => [l.id, l.nameBn]));
    const lowStockItems = ctx.items
      .map((item) => {
        const bals = ctx.balances.filter((b) => b.itemId === item.id);
        const total = bals.reduce((s, b) => s + b.onHandBaseQty, 0);
        const topLoc = bals.sort((a, b) => b.onHandBaseQty - a.onHandBaseQty)[0];
        return {
          itemId: item.id,
          name: item.canonicalNameBn,
          qty: total,
          uom: item.baseUom,
          reorderPoint: item.reorderPoint,
          locationName: topLoc ? locMap.get(topLoc.locationId) ?? "" : "অনির্ধারিত",
        };
      })
      .filter((x) => x.qty <= x.reorderPoint)
      .sort((a, b) => a.qty - b.qty);

    const topNames = lowStockItems.slice(0, 3).map((x) => `${x.name} (${formatNumber(x.qty, "bn")})`).join(", ");
    return {
      transcript,
      intent: "query",
      confidence: 0.96,
      confidenceBand: "high",
      replyBn:
        lowStockItems.length > 0
          ? `${formatNumber(lowStockItems.length, "bn")}টি মাল কম আছে: ${topNames}।`
          : "সব মালের স্টক পর্যাপ্ত আছে।",
      replyEn:
        lowStockItems.length > 0
          ? `${lowStockItems.length} items running low: ${topNames}.`
          : "All items look well stocked right now.",
      lines: [],
      queryResult: {
        spots: [],
        lowStockItems: lowStockItems.map(({ itemId, name, qty, uom, locationName }) => ({
          itemId,
          name,
          qty,
          uom,
          locationName,
        })),
      },
      telemetry: makeTelemetry(),
    };
  }

  // 3. SPATIAL / STOCK QUERY ("kothay ache?", "koi?", "koyta ache?", "where is?")
  if (/(কোথায়|কোথায়|কই|কয়টা|কয়টা|কতটুকু|আছে নাকি|kothay|koi\b|koyta|where is|how many|check stock)/i.test(lower)) {
    const hits = searchTopKCatalog(transcript, ctx.items, ctx.aliases, ctx.locations, ctx.balances, 5);
    const top = hits[0];
    if (!top || top.score < 0.2) {
      return {
        transcript,
        intent: "query",
        confidence: 0.45,
        confidenceBand: "low",
        replyBn: "এই নামে কোনো মাল ম্যাপে পাওয়া যায়নি। নতুন করে যোগ করতে চাইলে বলুন।",
        replyEn: "Couldn't find that item on your shop map. Say its shelf and count to add it.",
        lines: [],
        telemetry: makeTelemetry(),
      };
    }
    const spotSummary = top.spots
      .map((s) => `${s.locationName}-এ ${formatNumber(s.qty, "bn")}`)
      .join(" এবং ");
    return {
      transcript,
      intent: "query",
      confidence: 0.94,
      confidenceBand: "high",
      replyBn: `${top.item.canonicalNameBn}: ${formatQty(top.totalQty, top.item.baseUom, "bn")} (${spotSummary || "জায়গা নির্ধারিত নয়"}) · দর ${formatBdt(top.item.sellPrice, "bn")}।`,
      replyEn: `${top.item.canonicalName}: ${formatQty(top.totalQty, top.item.baseUom, "en")} (${top.spots.map((s) => `${s.locationName}: ${s.qty}`).join(", ")}) · ${formatBdt(top.item.sellPrice, "en")}.`,
      lines: [],
      queryResult: {
        itemId: top.item.id,
        locationId: top.spots[0]?.locationId,
        itemName: top.item.canonicalNameBn,
        totalQty: top.totalQty,
        uom: top.item.baseUom,
        spots: top.spots,
      },
      telemetry: makeTelemetry(),
    };
  }

  // 4. BAKI PAYMENT COLLECTION ("jama dise", "paid baki")
  if (/(জমা দি|বাকি দি(য়ে|য়ে)ছে|বাকি পরিশোধ|jama dis|paid baki|baki collection)/i.test(lower)) {
    const party = findMentionedParty(transcript, ctx.parties);
    const { qty, explicitTotal } = extractQtyAndPrice(transcript);
    const amount = explicitTotal ?? qty;
    return {
      transcript,
      intent: "baki_pay",
      confidence: party ? 0.93 : 0.68,
      confidenceBand: party ? "high" : "medium",
      replyBn: `${party?.nameBn ?? "কাস্টমার"} ৳${amount} বাকি জমা দিয়েছেন।`,
      replyEn: `Recorded ৳${amount} baki payment from ${party?.name ?? "customer"}.`,
      lines: [
        {
          id: "line-baki-pay",
          eventType: "baki_pay",
          itemName: "বাকি জমা",
          locationName: ctx.locations[0]?.nameBn ?? "",
          qty: 1,
          uom: "pcs",
          bakiAmount: amount,
          partyName: party?.nameBn ?? "কাস্টমার",
          uncertainFields: party ? undefined : ["party"],
        },
      ],
      telemetry: makeTelemetry(),
    };
  }

  // 5. TRANSFER ("godown theke ... anse / move / transfer")
  if (/(গুদাম থেকে|থেকে .* (আন|রাখ|নিলাম)|move .* to|transfer)/i.test(lower)) {
    const hits = searchTopKCatalog(transcript, ctx.items, ctx.aliases, ctx.locations, ctx.balances, 4);
    const top = hits[0];
    const { qty } = extractQtyAndPrice(transcript);
    const fromLoc =
      ctx.locations.find((l) => /godown|গুদাম/i.test(`${l.name} ${l.nameBn}`)) ?? ctx.locations[ctx.locations.length - 1];
    const toLoc =
      ctx.locations.find((l) => l.id !== fromLoc?.id && (transcript.includes(l.nameBn) || lower.includes(l.name.toLowerCase()))) ??
      ctx.locations[0];

    if (top && fromLoc && toLoc) {
      const uom = detectUom(transcript, top.item.baseUom);
      return {
        transcript,
        intent: "transfer",
        confidence: 0.92,
        confidenceBand: "high",
        replyBn: `${qty} ${uom} ${top.item.canonicalNameBn} ${fromLoc.nameBn} থেকে ${toLoc.nameBn}-এ সরানো হয়েছে।`,
        replyEn: `Moved ${qty} ${uom} ${top.item.canonicalName} from ${fromLoc.name} to ${toLoc.name}.`,
        lines: [
          {
            id: "line-transfer-1",
            eventType: "transfer",
            itemId: top.item.id,
            itemName: top.item.canonicalNameBn,
            locationId: fromLoc.id,
            locationName: fromLoc.nameBn,
            toLocationId: toLoc.id,
            toLocationName: toLoc.nameBn,
            qty,
            uom,
          },
        ],
        telemetry: makeTelemetry(),
      };
    }
  }

  // 6. Determine base transaction type for single or compound clauses
  const isBaki = /(বাকি|baki|udhar|উধার|পরে দিবে)/i.test(lower);
  const isDamage = /(ভেঙে|নষ্ট|পচে|expire|noshto|bhenge|damaged|spoiled|ভাঙা|নস্ট)/i.test(lower);
  const isReturn = /(ফেরত|রিটার্ন|ferot|return|মিলল না)/i.test(lower);
  const isOverride = /(আসলে|সঠিক স্টক|actually|ashole|stock is actually|count is)/i.test(lower);
  const isRestock = /(নতুন .* আস|আসছে|চালান|কিনলাম|ঢুকল|restock|received|bought|add stock)/i.test(lower);
  const isOutflow = /(বিক্রি|sold|bikri|বের করলাম|গেল|লাগাইছি|নিল|নিলো|issued|used)/i.test(lower);
  const isSetup = /(রাখা আছে|রাখলাম|আছে$|থাকবে|put .* in|keep .* in|rakhlam)/i.test(lower) && !isOutflow;

  const defaultEventType: EventType = isDamage
    ? "damage"
    : isReturn
    ? "return_in"
    : isOverride
    ? "override"
    : isRestock
    ? "restock"
    : isSetup
    ? "setup_add"
    : isBaki
    ? "baki_sale"
    : "sale";

  const globalParty = findMentionedParty(transcript, ctx.parties);
  const globalLoc = findMentionedLocation(transcript, ctx.locations);

  // Split compound utterances ("২টা লাক্স আর ৫ কেজি মিনিকেট")
  const clauses = transcript
    .split(/(?:\s+আর\s+|\s+এবং\s+|\s+and\s+|,|।)/i)
    .map((s) => s.trim())
    .filter((s) => s.length > 2);

  const lines: DraftActionLine[] = [];
  let lowestConf = 0.96;
  let needsClarify = false;
  let needsConfirm = false;

  for (let idx = 0; idx < clauses.length; idx++) {
    const clause = clauses[idx];
    const clauseParty = findMentionedParty(clause, ctx.parties) ?? globalParty;
    const clauseBaki = /(বাকি|baki|udhar)/i.test(clause) || (isBaki && Boolean(clauseParty));
    const clauseEventType: EventType =
      defaultEventType === "sale" && clauseBaki ? "baki_sale" : defaultEventType;

    const { qty, explicitTotal } = extractQtyAndPrice(clause);
    const candidates = searchTopKCatalog(clause, ctx.items, ctx.aliases, ctx.locations, ctx.balances, 4);
    const best = candidates[0];
    const runnerUp = candidates[1];

    // Check close ambiguity (e.g., "Rupchanda tel" matches both 1L & 2L closely!)
    const isAmbiguous =
      Boolean(best && runnerUp && best.score >= 0.3 && runnerUp.score >= 0.3 && Math.abs(best.score - runnerUp.score) < 0.08);

    if (isAmbiguous && best && runnerUp) {
      needsClarify = true;
      lowestConf = Math.min(lowestConf, 0.54);
      const uom = detectUom(clause, best.item.baseUom);
      lines.push({
        id: `line-${idx}`,
        eventType: clauseEventType,
        itemId: best.item.id,
        itemName: best.item.canonicalNameBn,
        locationId: best.spots[0]?.locationId ?? ctx.locations[0]?.id,
        locationName: best.spots[0]?.locationName ?? ctx.locations[0]?.nameBn ?? "",
        qty,
        uom,
        unitPrice: best.item.sellPrice,
        partyName: clauseBaki ? clauseParty?.nameBn : undefined,
        uncertainFields: ["item"],
        candidateOptions: [best, runnerUp].map((c) => ({
          itemId: c.item.id,
          label: c.item.canonicalNameBn,
          locationName: c.spots[0]?.locationName ?? ctx.locations[0]?.nameBn ?? "",
          qty: c.totalQty,
          sellPrice: c.item.sellPrice,
        })),
      });
      continue;
    }

    if (best && best.score >= 0.28) {
      const uom = detectUom(clause, best.item.baseUom);
      const pickedLoc =
        findMentionedLocation(clause, ctx.locations) ??
        globalLoc ??
        ctx.locations.find((l) => l.id === best.spots[0]?.locationId) ??
        ctx.locations[0];

      // Sanity check: huge quantity (>50 on single counter sale) triggers Medium confirm card
      const hugeQty = (clauseEventType === "sale" || clauseEventType === "baki_sale") && qty >= 50;
      const missingBakiParty = clauseEventType === "baki_sale" && !clauseParty;
      if (hugeQty || missingBakiParty || clauseEventType === "override") {
        needsConfirm = true;
        lowestConf = Math.min(lowestConf, 0.74);
      }

      const unitPrice = explicitTotal && qty > 0 ? Number((explicitTotal / qty).toFixed(2)) : best.item.sellPrice;
      lines.push({
        id: `line-${idx}`,
        eventType: clauseEventType,
        itemId: best.item.id,
        itemName: best.item.canonicalNameBn,
        locationId: pickedLoc?.id,
        locationName: pickedLoc?.nameBn ?? "",
        qty,
        uom,
        unitPrice,
        partyName: clauseEventType === "baki_sale" ? clauseParty?.nameBn ?? "কাস্টমার" : undefined,
        bakiAmount: clauseEventType === "baki_sale" ? explicitTotal ?? Math.round(unitPrice * qty) : undefined,
        uncertainFields: [
          ...(hugeQty ? (["qty"] as const) : []),
          ...(missingBakiParty ? (["party"] as const) : []),
        ],
      });
    } else if (defaultEventType === "setup_add" || defaultEventType === "restock") {
      // New unknown item during setup/walkthrough -> Medium confirm draft
      const cleanedName = clause
        .replace(/(\d+(?:\.\d+)?)\s*(টা|টি|পিস|সেট|জোড়া|জোড়া|ক্যান|কেজি|গ্রাম|লিটার|পাতা|হালি|ডজন|কার্টন|বস্তা|টাকা|pcs|set|pair|can|kg|ta|taka)?/gi, "")
        .replace(/(সামনের|পেছনের|কাউন্টারের|লোহার|র‍্যাকে|তাকে|ডিব্বায়|ড্রয়ারে|গুদামে|শেডে|বিনে|রাখা আছে|আছে|যোগ করো|add|in|rack|shelf)/gi, "")
        .trim();

      if (cleanedName.length >= 2) {
        needsConfirm = true;
        lowestConf = Math.min(lowestConf, 0.76);
        const pickedLoc = findMentionedLocation(clause, ctx.locations) ?? globalLoc ?? ctx.locations[0];
        lines.push({
          id: `line-new-${idx}`,
          eventType: defaultEventType,
          itemName: cleanedName,
          locationId: pickedLoc?.id,
          locationName: pickedLoc?.nameBn ?? "সামনের র‍্যাক",
          qty,
          uom: detectUom(clause, "pcs"),
          unitPrice: explicitTotal ? Math.round(explicitTotal / qty) : 0,
          uncertainFields: ["item", "location"],
        });
      }
    }
  }

  if (lines.length === 0) {
    return {
      transcript,
      intent: "unknown",
      confidence: 0.35,
      confidenceBand: "low",
      replyBn: "কোন মালটা বললেন ঠিক ধরতে পারিনি — মালের নাম আর সংখ্যাটা একটু পরিষ্কার বলুন।",
      replyEn: "Could not match a catalog item — try naming the item and quantity clearly.",
      lines: [],
      telemetry: makeTelemetry(),
    };
  }

  const band = needsClarify ? "low" : needsConfirm ? "medium" : "high";
  const summaryBn = lines
    .map((l) => `${formatQty(l.qty, l.uom, "bn")} ${l.itemName}${l.partyName ? ` (${l.partyName})` : ""}`)
    .join(" + ");
  const summaryEn = lines
    .map((l) => `${formatQty(l.qty, l.uom, "en")} ${l.itemName}${l.partyName ? ` (${l.partyName})` : ""}`)
    .join(" + ");

  const replyBn = needsClarify
    ? `${lines[0].candidateOptions?.map((o) => o.label).join(" নাকি ")} — কোনটা হবে?`
    : needsConfirm
    ? `একবার মিলিয়ে নিন: ${summaryBn}। ঠিক আছে?`
    : `হিসাব রাখা হয়েছে: ${summaryBn}।`;

  const replyEn = needsClarify
    ? `Which one did you mean: ${lines[0].candidateOptions?.map((o) => o.label).join(" or ")}?`
    : needsConfirm
    ? `Quick check before saving: ${summaryEn}. Confirm?`
    : `Saved: ${summaryEn}.`;

  return {
    transcript,
    intent: defaultEventType,
    confidence: lowestConf,
    confidenceBand: band,
    replyBn,
    replyEn,
    lines,
    telemetry: makeTelemetry(),
  };
}
