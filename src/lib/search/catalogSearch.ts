import type { Item, ItemAlias, LocationNode, StockBalance } from "../types";

export interface CatalogCandidate {
  item: Item;
  score: number;
  matchedOn: string;
  totalQty: number;
  spots: Array<{ locationId: string; locationName: string; qty: number; anchorPhotoUrl?: string }>;
}

const STOP_WORDS = new Set([
  "বিক্রি", "করলাম", "করেছি", "দিলাম", "দিয়েছি", "নিল", "নিলো", "আছে", "কোথায়", "কোথায়", "কই",
  "কয়টা", "কয়টা", "বাকি", "টাকা", "নগদ", "টা", "টি", "পিস", "সেট", "জোড়া", "জোড়া", "ক্যান",
  "কেজি", "গ্রাম", "লিটার", "পাতা", "হালি", "ডজন", "কার্টন", "বস্তা", "রাখা", "রাখলাম", "আনলাম",
  "থেকে", "এবং", "আর", "বের", "গেল", "লাগাইছি", "মিস্ত্রি", "গ্যারেজে", "গাড়ির", "গাড়ির",
  "sold", "sell", "baki", "taka", "tk", "pcs", "set", "pair", "can", "kg", "liter", "where", "koi",
  "is", "how", "many", "left", "stock", "from", "to", "put", "add", "move", "the", "and", "of", "in", "on", "a",
]);

function stripNoiseWords(input: string): string {
  const cleaned = input
    .toLowerCase()
    .replace(
      /(?:^|\s)[০-৯0-9]+(?:\.[০-৯0-9]+)?\s*(?:(?:টা|টি|পিস|সেট|জোড়া|জোড়া|ক্যান|কেজি|গ্রাম|হালি|ডজন|কার্টন|বস্তা|টাকা)(?=\s|$|[?,।!])|(?:pcs|set|sets|pair|pairs|can|cans|kg|ta|taka|tk)\b)/gi,
      " "
    )
    .replace(/[?,।!'"()]/g, " ")
    .split(/\s+/)
    .filter((tok) => tok.length > 1 && !STOP_WORDS.has(tok));
  return cleaned.join(" ").trim();
}

function trigrams(input: string): Set<string> {
  const s = `  ${input.toLowerCase().trim()}  `;
  const set = new Set<string>();
  for (let i = 0; i <= s.length - 3; i++) {
    set.add(s.slice(i, i + 3));
  }
  return set;
}

function trigramSimilarity(a: string, b: string): number {
  const rawA = a.toLowerCase().trim();
  const cleanA = stripNoiseWords(rawA) || rawA;
  const cleanB = b.toLowerCase().trim();
  if (!cleanA || !cleanB) return 0;
  if (cleanA === cleanB) return 1;
  if (cleanA.includes(cleanB) || cleanB.includes(cleanA)) {
    const ratio = Math.min(cleanA.length, cleanB.length) / Math.max(cleanA.length, cleanB.length);
    return 0.72 + ratio * 0.24;
  }

  // Token overlap bonus (handles Banglish & Bangla compound phrases + brand-only queries like "রূপচাঁদা তেল")
  const tokensA = cleanA.split(/\s+/).filter((t) => t.length > 1);
  const tokensB = cleanB.split(/\s+/).filter((t) => t.length > 1);
  let matchedA = 0;
  let strongBrandHit = false;
  for (const ta of tokensA) {
    const hit = tokensB.some((tb) => tb === ta || (ta.length >= 3 && (tb.includes(ta) || ta.includes(tb))));
    if (hit) {
      matchedA++;
      if (ta.length >= 4) strongBrandHit = true;
    }
  }
  const recallA = tokensA.length > 0 ? matchedA / tokensA.length : 0;
  const jaccardTok =
    tokensA.length + tokensB.length > 0
      ? matchedA / Math.max(tokensA.length, tokensB.length)
      : 0;
  const tokenScore = strongBrandHit ? Math.max(recallA * 0.82, jaccardTok * 0.9) : jaccardTok * 0.85;

  const setA = trigrams(cleanA);
  const setB = trigrams(cleanB);
  let shared = 0;
  for (const g of setA) {
    if (setB.has(g)) shared++;
  }
  const union = setA.size + setB.size - shared;
  const triScore = union > 0 ? shared / union : 0;

  return Math.max(triScore, tokenScore);
}

export function searchTopKCatalog(
  query: string,
  items: Item[],
  aliases: ItemAlias[],
  locations: LocationNode[],
  balances: StockBalance[],
  limit = 8
): CatalogCandidate[] {
  const locMap = new Map(locations.map((l) => [l.id, l]));
  const aliasesByItem = new Map<string, ItemAlias[]>();
  for (const a of aliases) {
    const arr = aliasesByItem.get(a.itemId) ?? [];
    arr.push(a);
    aliasesByItem.set(a.itemId, arr);
  }

  const scored: CatalogCandidate[] = [];
  for (const item of items) {
    const candidatesToTest: Array<{ text: string; label: string }> = [
      { text: item.canonicalName, label: item.canonicalName },
      { text: item.canonicalNameBn, label: item.canonicalNameBn },
    ];
    if (item.facets.genericName) {
      candidatesToTest.push({ text: item.facets.genericName, label: item.facets.genericName });
    }
    if (item.facets.spec) {
      candidatesToTest.push({ text: item.facets.spec, label: item.facets.spec });
    }
    if (item.facets.grade) {
      candidatesToTest.push({ text: item.facets.grade, label: item.facets.grade });
    }
    if (item.facets.compatibleModels?.length) {
      for (const model of item.facets.compatibleModels) {
        candidatesToTest.push({ text: model, label: model });
      }
      candidatesToTest.push({
        text: `${item.facets.compatibleModels.join(" ")} ${item.canonicalName}`,
        label: item.canonicalName,
      });
    }
    for (const al of aliasesByItem.get(item.id) ?? []) {
      candidatesToTest.push({ text: al.aliasText, label: al.aliasText });
    }

    let bestScore = 0;
    let matchedOn = item.canonicalNameBn;
    for (const c of candidatesToTest) {
      const s = trigramSimilarity(query, c.text);
      if (s > bestScore) {
        bestScore = s;
        matchedOn = c.label;
      }
    }

    const itemBals = balances.filter((b) => b.itemId === item.id);
    const totalQty = itemBals.reduce((acc, b) => acc + b.onHandBaseQty, 0);
    const spots = itemBals
      .map((b) => {
        const l = locMap.get(b.locationId);
        return {
          locationId: b.locationId,
          locationName: l ? l.nameBn : b.locationId,
          qty: b.onHandBaseQty,
          anchorPhotoUrl: l?.anchorPhotoUrl,
        };
      })
      .sort((a, b) => b.qty - a.qty);

    if (!query.trim() || bestScore >= 0.14) {
      scored.push({
        item,
        score: query.trim() ? bestScore : 1,
        matchedOn,
        totalQty,
        spots,
      });
    }
  }

  return scored.sort((a, b) => b.score - a.score).slice(0, limit);
}

export function buildCompactCatalogContext(
  candidates: CatalogCandidate[],
  locations: LocationNode[],
  parties: Array<{ name: string; nameBn?: string; aliases: string[]; bakiBalance: number }>
): string {
  const locLines = locations.map((l) => `${l.id}|${l.nameBn}|${l.name}|${l.informalAlias}`).join("\n");
  const itemLines = candidates
    .map((c) => {
      const spotStr = c.spots.map((s) => `${s.locationName}:${s.qty}`).join(",");
      const extra = [c.item.facets.spec, c.item.facets.compatibleModels?.join("/")].filter(Boolean).join(" ");
      return `${c.item.id}|${c.item.canonicalNameBn}|${c.item.canonicalName}${extra ? ` (${extra})` : ""}|${c.item.baseUom}|৳${c.item.sellPrice}|tot:${c.totalQty}|${spotStr}`;
    })
    .join("\n");
  const partyLines = parties
    .slice(0, 12)
    .map((p) => `${p.nameBn ?? p.name}|${p.name}|baki:৳${p.bakiBalance}`)
    .join("\n");

  return `LOCATIONS:\n${locLines}\nITEMS (top-${candidates.length}):\n${itemLines}\nPARTIES:\n${partyLines}`;
}
