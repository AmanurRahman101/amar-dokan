// Deterministic Bangladesh colloquial numeral & unit normalizer
// Handles Bengali digits (০-৯), Bangla/Banglish number words, and local units
// (paoa, adha, sowa, der, arai, hali, dojon, kuri, mon, bosta, carton, strip, goj)

const BENGALI_TO_ASCII: Record<string, string> = {
  "০": "0",
  "১": "1",
  "২": "2",
  "৩": "3",
  "৪": "4",
  "৫": "5",
  "৬": "6",
  "৭": "7",
  "৮": "8",
  "৯": "9",
};

const WORD_NUMBERS: Array<[RegExp, number]> = [
  [/\b(আড়াই|আড়াই|arai|arhai)\b/gi, 2.5],
  [/\b(দেড়|দেড়|der|deyr|derh)\b/gi, 1.5],
  [/\b(সোয়া|সোয়া|sowa|shoa)\b/gi, 1.25],
  [/\b(পোয়া|পোয়া|paoa|poa)\b/gi, 0.25],
  [/\b(আধা|অর্ধেক|adha|half)\b/gi, 0.5],
  [/\b(একশ|একশো|eksho|hundred)\b/gi, 100],
  [/\b(পঞ্চাশ|ponchash|fifty)\b/gi, 50],
  [/\b(চল্লিশ|chollish|forty)\b/gi, 40],
  [/\b(ত্রিশ|tirish|thirty)\b/gi, 30],
  [/\b(পঁচিশ|pochish|twenty five)\b/gi, 25],
  [/\b(বিশ|কুড়ি|কুড়ি|bish|kuri|twenty)\b/gi, 20],
  [/\b(পনেরো|পনের|ponero|fifteen)\b/gi, 15],
  [/\b(বারো|বার|baro|twelve)\b/gi, 12],
  [/\b(দশ|দশটা|dosh|doshta|ten)\b/gi, 10],
  [/\b(নয়|নয়|নয়টা|noy|noyta|nine)\b/gi, 9],
  [/\b(আট|আটটা|at|aat|atta|eight)\b/gi, 8],
  [/\b(সাত|সাতটা|shat|sat|shatta|seven)\b/gi, 7],
  [/\b(ছয়|ছয়|ছয়টা|choy|choyta|six)\b/gi, 6],
  [/\b(পাঁচ|পাচ|পাঁচটা|pach|paach|pachta|five)\b/gi, 5],
  [/\b(চার|চারটা|char|charta|four)\b/gi, 4],
  [/\b(তিন|তিনটা|tin|tinta|three)\b/gi, 3],
  [/\b(দুই|দুইটা|দুটা|দুটি|dui|duita|duta|two)\b/gi, 2],
  [/\b(এক|একটা|একটি|ek|ekta|ekti|one)\b/gi, 1],
];

export interface NormalizedUnit {
  uom: string;
  multiplierToCanonical: number;
  canonicalUom: string;
}

export const BD_UNIT_TABLE: Record<string, NormalizedUnit> = {
  // Piece / count
  টা: { uom: "pcs", multiplierToCanonical: 1, canonicalUom: "pcs" },
  টি: { uom: "pcs", multiplierToCanonical: 1, canonicalUom: "pcs" },
  পিস: { uom: "pcs", multiplierToCanonical: 1, canonicalUom: "pcs" },
  ta: { uom: "pcs", multiplierToCanonical: 1, canonicalUom: "pcs" },
  pc: { uom: "pcs", multiplierToCanonical: 1, canonicalUom: "pcs" },
  pcs: { uom: "pcs", multiplierToCanonical: 1, canonicalUom: "pcs" },
  piece: { uom: "pcs", multiplierToCanonical: 1, canonicalUom: "pcs" },
  pieces: { uom: "pcs", multiplierToCanonical: 1, canonicalUom: "pcs" },
  হালি: { uom: "hali", multiplierToCanonical: 4, canonicalUom: "pcs" },
  hali: { uom: "hali", multiplierToCanonical: 4, canonicalUom: "pcs" },
  ডজন: { uom: "dozen", multiplierToCanonical: 12, canonicalUom: "pcs" },
  dojon: { uom: "dozen", multiplierToCanonical: 12, canonicalUom: "pcs" },
  dozen: { uom: "dozen", multiplierToCanonical: 12, canonicalUom: "pcs" },
  doz: { uom: "dozen", multiplierToCanonical: 12, canonicalUom: "pcs" },
  কুড়ি: { uom: "kuri", multiplierToCanonical: 20, canonicalUom: "pcs" },
  kuri: { uom: "kuri", multiplierToCanonical: 20, canonicalUom: "pcs" },
  কার্টন: { uom: "carton", multiplierToCanonical: 24, canonicalUom: "pcs" },
  কার্টুন: { uom: "carton", multiplierToCanonical: 24, canonicalUom: "pcs" },
  carton: { uom: "carton", multiplierToCanonical: 24, canonicalUom: "pcs" },
  ctn: { uom: "carton", multiplierToCanonical: 24, canonicalUom: "pcs" },
  পাতা: { uom: "strip", multiplierToCanonical: 1, canonicalUom: "strip" },
  strip: { uom: "strip", multiplierToCanonical: 1, canonicalUom: "strip" },
  প্যাকেট: { uom: "packet", multiplierToCanonical: 1, canonicalUom: "pcs" },
  packet: { uom: "packet", multiplierToCanonical: 1, canonicalUom: "pcs" },
  pkt: { uom: "packet", multiplierToCanonical: 1, canonicalUom: "pcs" },
  বক্স: { uom: "box", multiplierToCanonical: 10, canonicalUom: "strip" },
  box: { uom: "box", multiplierToCanonical: 10, canonicalUom: "strip" },
  বোতল: { uom: "bottle", multiplierToCanonical: 1, canonicalUom: "pcs" },
  bottle: { uom: "bottle", multiplierToCanonical: 1, canonicalUom: "pcs" },
  // Workshop & auto parts units
  সেট: { uom: "set", multiplierToCanonical: 1, canonicalUom: "set" },
  set: { uom: "set", multiplierToCanonical: 1, canonicalUom: "set" },
  sets: { uom: "set", multiplierToCanonical: 1, canonicalUom: "set" },
  জোড়া: { uom: "pair", multiplierToCanonical: 1, canonicalUom: "pair" },
  জোড়া: { uom: "pair", multiplierToCanonical: 1, canonicalUom: "pair" },
  jora: { uom: "pair", multiplierToCanonical: 1, canonicalUom: "pair" },
  pair: { uom: "pair", multiplierToCanonical: 1, canonicalUom: "pair" },
  pairs: { uom: "pair", multiplierToCanonical: 1, canonicalUom: "pair" },
  ক্যান: { uom: "can", multiplierToCanonical: 1, canonicalUom: "can" },
  can: { uom: "can", multiplierToCanonical: 1, canonicalUom: "can" },
  cans: { uom: "can", multiplierToCanonical: 1, canonicalUom: "can" },
  গ্যালন: { uom: "can", multiplierToCanonical: 1, canonicalUom: "can" },
  gallon: { uom: "can", multiplierToCanonical: 1, canonicalUom: "can" },
  ড্রাম: { uom: "drum", multiplierToCanonical: 1, canonicalUom: "drum" },
  drum: { uom: "drum", multiplierToCanonical: 1, canonicalUom: "drum" },
  // Weight
  কেজি: { uom: "kg", multiplierToCanonical: 1, canonicalUom: "kg" },
  kg: { uom: "kg", multiplierToCanonical: 1, canonicalUom: "kg" },
  kilo: { uom: "kg", multiplierToCanonical: 1, canonicalUom: "kg" },
  গ্রাম: { uom: "g", multiplierToCanonical: 0.001, canonicalUom: "kg" },
  gm: { uom: "g", multiplierToCanonical: 0.001, canonicalUom: "kg" },
  g: { uom: "g", multiplierToCanonical: 0.001, canonicalUom: "kg" },
  gram: { uom: "g", multiplierToCanonical: 0.001, canonicalUom: "kg" },
  মণ: { uom: "mon", multiplierToCanonical: 40, canonicalUom: "kg" },
  mon: { uom: "mon", multiplierToCanonical: 40, canonicalUom: "kg" },
  বস্তা: { uom: "sack", multiplierToCanonical: 50, canonicalUom: "kg" },
  bosta: { uom: "sack", multiplierToCanonical: 50, canonicalUom: "kg" },
  sack: { uom: "sack", multiplierToCanonical: 50, canonicalUom: "kg" },
  // Volume
  লিটার: { uom: "L", multiplierToCanonical: 1, canonicalUom: "L" },
  liter: { uom: "L", multiplierToCanonical: 1, canonicalUom: "L" },
  litre: { uom: "L", multiplierToCanonical: 1, canonicalUom: "L" },
  l: { uom: "L", multiplierToCanonical: 1, canonicalUom: "L" },
  ml: { uom: "ml", multiplierToCanonical: 0.001, canonicalUom: "L" },
  // Length (hardware / electrical)
  ফুট: { uom: "ft", multiplierToCanonical: 1, canonicalUom: "ft" },
  ft: { uom: "ft", multiplierToCanonical: 1, canonicalUom: "ft" },
  feet: { uom: "ft", multiplierToCanonical: 1, canonicalUom: "ft" },
  গজ: { uom: "goj", multiplierToCanonical: 3, canonicalUom: "ft" },
  goj: { uom: "goj", multiplierToCanonical: 3, canonicalUom: "ft" },
  কয়েল: { uom: "coil", multiplierToCanonical: 300, canonicalUom: "ft" },
  coil: { uom: "coil", multiplierToCanonical: 300, canonicalUom: "ft" },
};

export function normalizeDigits(raw: string): string {
  return raw.replace(/[০-৯]/g, (ch) => BENGALI_TO_ASCII[ch] ?? ch);
}

export function normalizeBanglaNumbers(raw: string): string {
  let out = normalizeDigits(raw);
  // Handle attached Bengali counters like "২টা", "৫কেজি", "৩পাতা", "২সেট", "১ক্যান"
  out = out.replace(/(\d+(?:\.\d+)?)(টা|টি|পিস|সেট|জোড়া|জোড়া|ক্যান|কেজি|গ্রাম|লিটার|পাতা|হালি|ডজন|কার্টন|বস্তা|ফুট|গজ)/g, "$1 $2");
  for (const [pattern, value] of WORD_NUMBERS) {
    out = out.replace(pattern, ` ${value} `);
  }
  return out.replace(/\s+/g, " ").trim();
}

export function convertToBaseQty(
  txQty: number,
  txUom: string,
  itemBaseUom: string,
  itemConversions: Array<{ fromUom: string; factorToBase: number }> = []
): { baseQty: number; lockedFactor: number } {
  const cleanUom = txUom.trim().toLowerCase();
  const baseLower = itemBaseUom.trim().toLowerCase();

  if (cleanUom === baseLower || !cleanUom) {
    return { baseQty: txQty, lockedFactor: 1 };
  }

  const custom = itemConversions.find((c) => c.fromUom.toLowerCase() === cleanUom);
  if (custom) {
    return { baseQty: Number((txQty * custom.factorToBase).toFixed(3)), lockedFactor: custom.factorToBase };
  }

  const entry = BD_UNIT_TABLE[cleanUom] ?? BD_UNIT_TABLE[txUom.trim()];
  if (entry) {
    if (entry.canonicalUom.toLowerCase() === baseLower) {
      return {
        baseQty: Number((txQty * entry.multiplierToCanonical).toFixed(3)),
        lockedFactor: entry.multiplierToCanonical,
      };
    }
    if (entry.uom === "kg" && baseLower === "g") {
      return { baseQty: txQty * 1000, lockedFactor: 1000 };
    }
    if (entry.uom === "g" && baseLower === "kg") {
      return { baseQty: Number((txQty * 0.001).toFixed(3)), lockedFactor: 0.001 };
    }
    if (entry.uom === "L" && baseLower === "ml") {
      return { baseQty: txQty * 1000, lockedFactor: 1000 };
    }
  }

  return { baseQty: txQty, lockedFactor: 1 };
}
