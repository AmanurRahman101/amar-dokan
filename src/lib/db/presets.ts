import type {
  InventoryEvent,
  Item,
  ItemAlias,
  LocationNode,
  Party,
  Shop,
  ShopArchetypeId,
  StockBalance,
} from "../types";

export interface ShopArchetypePreset {
  id: ShopArchetypeId;
  nameBn: string;
  nameEn: string;
  taglineBn: string;
  taglineEn: string;
  defaultUoms: string[];
  starterZones: Array<{ nameBn: string; nameEn: string; informalAlias: string; zoneType: LocationNode["zoneType"] }>;
  killerPhotoHintBn: string;
  killerPhotoHintEn: string;
  sampleVoiceBn: string;
  sampleVoiceEn: string;
  hasFullDemo?: boolean;
}

export const SHOP_ARCHETYPES: ShopArchetypePreset[] = [
  {
    id: "mudir_dokan",
    nameBn: "মুদির দোকান",
    nameEn: "Grocery (Mudir Dokan)",
    taglineBn: "খোলা চাল-ডাল, প্যাকেট, তেল ও বাকি খাতা",
    taglineEn: "Loose rice/oil, FMCG packs & daily baki",
    defaultUoms: ["pcs", "kg", "g", "L", "hali", "dozen", "sack"],
    starterZones: [
      { nameBn: "সামনের র‍্যাক", nameEn: "Front Rack", informalAlias: "shamner rack", zoneType: "rack" },
      { nameBn: "তেল ও চালের কোনা", nameEn: "Oil & Sack Corner", informalAlias: "chal tel kona", zoneType: "zone" },
      { nameBn: "কাউন্টারের নিচে", nameEn: "Under Counter", informalAlias: "counter niche", zoneType: "drawer" },
      { nameBn: "পেছনের গুদাম", nameEn: "Back Godown", informalAlias: "pichoner godown", zoneType: "godown" },
    ],
    killerPhotoHintBn: "পাইকারি বাজারের হাতের লেখা চালানের ছবি তুললেই সব মাল ঢুকে যাবে",
    killerPhotoHintEn: "Snap a handwritten wholesale memo to draft 15–30 restock items",
    sampleVoiceBn: "২টা লাক্স আর রহিম ভাইকে ৫ কেজি মিনিকেট বাকি দিলাম",
    sampleVoiceEn: "Sold 2 Lux and 5 kg Miniket baki to Rahim",
    hasFullDemo: true,
  },
  {
    id: "hardware",
    nameBn: "হার্ডওয়্যার ও ইলেকট্রিক্যাল",
    nameEn: "Hardware & Electrical",
    taglineBn: "ছোট নাট-বল্টু, স্ক্রু, তার ও পাইপ ফিটিংস",
    taglineEn: "Loose screws, bolts, cables & fittings",
    defaultUoms: ["pcs", "dozen", "ft", "goj", "kg", "coil"],
    starterZones: [
      { nameBn: "ডান দেয়ালের খোপ", nameEn: "Right Wall Pigeonholes", informalAlias: "daan deyal khop", zoneType: "rack" },
      { nameBn: "কাউন্টারের লাল ডিব্বা", nameEn: "Counter Red Jar", informalAlias: "lal dibba", zoneType: "jar" },
      { nameBn: "নীল ড্রয়ার র‍্যাক", nameEn: "Blue Drawer Rack", informalAlias: "nil drawer", zoneType: "drawer" },
      { nameBn: "পাইপ ও তারের কোনা", nameEn: "Pipe & Cable Corner", informalAlias: "pipe tar kona", zoneType: "zone" },
    ],
    killerPhotoHintBn: "ছোট অচেনা স্ক্রু বা খোপের ১টা ছবি তুলে রাখলে পরে সহজেই চেনা যায়",
    killerPhotoHintEn: "Snap a loose screw or bin once to anchor its spot forever",
    sampleVoiceBn: "২ ইঞ্চি ব্রাস স্ক্রু কোথায় আছে, কয়টা?",
    sampleVoiceEn: "Where is 2-inch brass screw and how many left?",
    hasFullDemo: true,
  },
  {
    id: "pharmacy",
    nameBn: "ফার্মেসি / ওষুধের দোকান",
    nameEn: "Pharmacy / Medicine",
    taglineBn: "পাতা-বক্স হিসাব, জেনেরিক ও মেয়াদ (Expiry)",
    taglineEn: "Strips, boxes, generics & expiry lots",
    defaultUoms: ["strip", "pcs", "box", "bottle"],
    starterZones: [
      { nameBn: "ড্রয়ার এ–সি", nameEn: "Drawers A–C", informalAlias: "drawer a c", zoneType: "drawer" },
      { nameBn: "ড্রয়ার ডি–এন", nameEn: "Drawers D–N", informalAlias: "drawer d n", zoneType: "drawer" },
      { nameBn: "কাউন্টার ট্রে", nameEn: "Counter Strip Tray", informalAlias: "counter tray", zoneType: "shelf" },
      { nameBn: "কোল্ড ফ্রিজ", nameEn: "Cold Fridge", informalAlias: "fridge", zoneType: "fridge" },
    ],
    killerPhotoHintBn: "ওষুধের বক্স বা পাতার ছবি তুললে নাম, এমজি ও মেয়াদ পড়া সহজ",
    killerPhotoHintEn: "Snap a medicine box to capture brand, strength, batch & expiry",
    sampleVoiceBn: "২ পাতা নাপা ৫০০ আর ১ পাতা সেকলো ২০ বিক্রি করলাম",
    sampleVoiceEn: "Sold 2 strips Napa 500 and 1 strip Seclo 20",
    hasFullDemo: true,
  },
  {
    id: "clothing",
    nameBn: "কাপড় ও বুটিক / জুতা",
    nameEn: "Clothing, Boutique & Shoes",
    taglineBn: "ডিজাইন, কালার, সাইজ ও এক্সচেঞ্জ ট্র্যাকিং",
    taglineEn: "Design, color, size matrix & exchanges",
    defaultUoms: ["pcs", "dozen"],
    starterZones: [
      { nameBn: "সামনের ডিসপ্লে", nameEn: "Front Display", informalAlias: "front display", zoneType: "showcase" },
      { nameBn: "সাইজ র‍্যাক", nameEn: "Size Rack", informalAlias: "size rack", zoneType: "rack" },
      { nameBn: "পেছনের কার্টন", nameEn: "Back Cartons", informalAlias: "pichoner carton", zoneType: "carton" },
    ],
    killerPhotoHintBn: "নতুন ডিজাইনের ১টা ছবি তুললেই কালার ও সাইজ সহজে আলাদা থাকে",
    killerPhotoHintEn: "1 photo per design keeps lookalike prints & sizes unmistakable",
    sampleVoiceBn: "মেরুন পাঞ্জাবি এল সাইজ ১টা বিক্রি করলাম ১৮৫০ টাকা",
    sampleVoiceEn: "Sold 1 Maroon Panjabi size L for 1850 taka",
  },
  {
    id: "cosmetics",
    nameBn: "কসমেটিকস ও স্টেশনারি",
    nameEn: "Cosmetics, Gift & Stationery",
    taglineBn: "শেড নম্বর, কলম-খাতা ও গিফট আইটেম",
    taglineEn: "Shade codes, pens, gifts & trays",
    defaultUoms: ["pcs", "dozen", "box"],
    starterZones: [
      { nameBn: "গ্লাস কাউন্টার", nameEn: "Glass Counter", informalAlias: "glass counter", zoneType: "showcase" },
      { nameBn: "শেড ট্রে", nameEn: "Shade Tray", informalAlias: "shade tray", zoneType: "shelf" },
      { nameBn: "স্টেশনারি র‍্যাক", nameEn: "Stationery Rack", informalAlias: "stationery rack", zoneType: "rack" },
    ],
    killerPhotoHintBn: "ট্রে বা শেড লেবেলের ১টা ছবিতে বহু আইটেম চেনা যায়",
    killerPhotoHintEn: "Snap a shade label or tray for exact variant accuracy",
    sampleVoiceBn: "ম্যাটাডোর কলম ১ ডজন বিক্রি ১২০ টাকা",
    sampleVoiceEn: "Sold 1 dozen Matador pens for 120 taka",
  },
  {
    id: "electronics",
    nameBn: "মোবাইল ও ইলেকট্রনিকস",
    nameEn: "Mobile & Electronics",
    taglineBn: "মডেল, র‍্যাম/স্টোরেজ, ওয়ারেন্টি ও আইএমইআই",
    taglineEn: "Models, specs, warranties & IMEI",
    defaultUoms: ["pcs", "box"],
    starterZones: [
      { nameBn: "শোকেস", nameEn: "Main Showcase", informalAlias: "showcase", zoneType: "showcase" },
      { nameBn: "অ্যাক্সেসরিজ হুক", nameEn: "Accessory Hooks", informalAlias: "hook wall", zoneType: "rack" },
      { nameBn: "সেফ / লকার", nameEn: "Safe Locker", informalAlias: "locker", zoneType: "drawer" },
    ],
    killerPhotoHintBn: "ফোনের বক্সের আইএমইআই স্টিকারের ছবি তুললে ওয়ারেন্টি ভুল হয় না",
    killerPhotoHintEn: "Snap the box IMEI sticker for mistake-free warranty records",
    sampleVoiceBn: "টাইপ-সি চার্জার ২টা বিক্রি ৭০০ টাকা",
    sampleVoiceEn: "Sold 2 Type-C chargers for 700 taka",
  },
  {
    id: "auto_parts",
    nameBn: "বাইক ও গাড়ির পার্টস",
    nameEn: "Auto / Bike Spare Parts",
    taglineBn: "বিয়ারিং, সিল, মডেল ম্যাচিং ও তেল-মবিল",
    taglineEn: "Bearings, seals, model fit & engine oil",
    defaultUoms: ["pcs", "L", "box"],
    starterZones: [
      { nameBn: "পার্টস র‍্যাক", nameEn: "Parts Rack", informalAlias: "parts rack", zoneType: "rack" },
      { nameBn: "বিয়ারিং ড্রয়ার", nameEn: "Bearing Drawers", informalAlias: "bearing drawer", zoneType: "drawer" },
      { nameBn: "মবিল তাক", nameEn: "Engine Oil Shelf", informalAlias: "mobil shelf", zoneType: "shelf" },
    ],
    killerPhotoHintBn: "ভাঙা পুরোনো পার্টসের ছবি তুললেই দোকানের মিল খুঁজে দেবে",
    killerPhotoHintEn: "Snap a broken sample part to find the matching bin instantly",
    sampleVoiceBn: "পালসার ব্রেক শু ২ সেট বিক্রি ৫০০ টাকা",
    sampleVoiceEn: "Sold 2 sets Pulsar brake shoes for 500 taka",
  },
  {
    id: "restaurant",
    nameBn: "রেস্টুরেন্ট / বেকারি / চা-স্টল",
    nameEn: "Restaurant, Bakery & Cafe",
    taglineBn: "কাঁচামাল, প্রতিদিনের বাজার ও নষ্ট হিসাব",
    taglineEn: "Raw ingredients, daily bazar & spoilage",
    defaultUoms: ["kg", "L", "pcs", "packet"],
    starterZones: [
      { nameBn: "রান্নাঘর তাক", nameEn: "Kitchen Shelf", informalAlias: "kitchen", zoneType: "shelf" },
      { nameBn: "ফ্রিজ", nameEn: "Fridge", informalAlias: "fridge", zoneType: "fridge" },
      { nameBn: "স্টোর রুম", nameEn: "Dry Store", informalAlias: "store room", zoneType: "godown" },
    ],
    killerPhotoHintBn: "সকালের বাজারের মেমোর ছবি তুললেই সব কাঁচামাল যোগ হয়ে যাবে",
    killerPhotoHintEn: "Snap the morning bazar memo to log all raw stock at once",
    sampleVoiceBn: "৫ লিটার দুধ আর ৩ কেজি চিনি বাজার থেকে আসছে",
    sampleVoiceEn: "Received 5 L milk and 3 kg sugar from morning bazar",
  },
  {
    id: "wholesale",
    nameBn: "পাইকারি / ডিলার",
    nameEn: "Wholesale / Dealer (Paikari)",
    taglineBn: "গুদাম বনাম শোরুম, কার্টন-ডজন ও ডিলার বাকি",
    taglineEn: "Godown vs showroom, carton-to-piece & credit",
    defaultUoms: ["carton", "dozen", "sack", "kg", "pcs"],
    starterZones: [
      { nameBn: "সামনের শোরুম", nameEn: "Front Showroom", informalAlias: "showroom", zoneType: "zone" },
      { nameBn: "গুদাম ১", nameEn: "Godown 1", informalAlias: "godown 1", zoneType: "godown" },
      { nameBn: "ডেলিভারি ভ্যান", nameEn: "Delivery Van", informalAlias: "van", zoneType: "carton" },
    ],
    killerPhotoHintBn: "কোম্পানির চালানের ছবি তুললেই ২০-৪০ লাইন একসাথে ঢুকে যাবে",
    killerPhotoHintEn: "Snap supplier challans to ingest 20–40 lines in seconds",
    sampleVoiceBn: "গুদাম ১ থেকে ৩ কার্টন জুস শোরুমে আনলাম",
    sampleVoiceEn: "Moved 3 cartons juice from Godown 1 to Showroom",
  },
  {
    id: "fcommerce",
    nameBn: "এফ-কমার্স / ফেসবুক শপ",
    nameEn: "F-Commerce / Home Seller",
    taglineBn: "হোম শেলফ, কুরিয়ার সিওডি ও রিটার্ন ট্র্যাক",
    taglineEn: "Home shelves, COD parcels & RTO returns",
    defaultUoms: ["pcs", "packet"],
    starterZones: [
      { nameBn: "আলমারি / র‍্যাক", nameEn: "Home Almirah", informalAlias: "almirah", zoneType: "rack" },
      { nameBn: "প্যাকিং টেবিল", nameEn: "Packing Table", informalAlias: "packing table", zoneType: "zone" },
      { nameBn: "রিটার্ন বক্স", nameEn: "RTO Return Box", informalAlias: "return box", zoneType: "carton" },
    ],
    killerPhotoHintBn: "অর্ডার স্ক্রিনশট বা কুরিয়ার লেবেলের ছবি দিয়ে স্টক আপডেট করুন",
    killerPhotoHintEn: "Snap order screenshots or courier labels to update reserved/RTO stock",
    sampleVoiceBn: "পাঠাও থেকে ২টা ড্রেস রিটার্ন আসছে, রিটার্ন বক্সে রাখলাম",
    sampleVoiceEn: "2 dresses returned from Pathao, placed in Return Box",
  },
  {
    id: "agri_input",
    nameBn: "সার, বীজ ও কীটনাশক",
    nameEn: "Agri-Input (Seed & Fertilizer)",
    taglineBn: "বস্তা-কেজি, বোতল, মেয়াদ ও ফসল বাকি",
    taglineEn: "Bags, chemical bottles, expiry & harvest credit",
    defaultUoms: ["sack", "kg", "bottle", "packet"],
    starterZones: [
      { nameBn: "সার গুদাম", nameEn: "Fertilizer Godown", informalAlias: "sar godown", zoneType: "godown" },
      { nameBn: "কীটনাশক তাক", nameEn: "Pesticide Shelf", informalAlias: "kitnashok tak", zoneType: "shelf" },
      { nameBn: "বীজ র‍্যাক", nameEn: "Seed Rack", informalAlias: "bij rack", zoneType: "rack" },
    ],
    killerPhotoHintBn: "কীটনাশকের বোতলের ছবি তুললে ভুল ওষুধ দেওয়া এড়ানো যায়",
    killerPhotoHintEn: "Snap pesticide bottle labels to prevent lookalike mix-ups",
    sampleVoiceBn: "২ বস্তা ইউরিয়া জব্বার চাচাকে বাকি দিলাম",
    sampleVoiceEn: "2 sacks Urea baki to Jabbar Chacha",
  },
  {
    id: "optical",
    nameBn: "চশমার দোকান (অপটিক্যাল)",
    nameEn: "Optical / Eyeglasses",
    taglineBn: "ফ্রেম ট্রে, লেন্স পাওয়ার ও ল্যাব স্ট্যাটাস",
    taglineEn: "Frame trays, lens power tuples & lab status",
    defaultUoms: ["pcs", "box"],
    starterZones: [
      { nameBn: "ফ্রেম ডিসপ্লে ট্রে", nameEn: "Frame Display Tray", informalAlias: "frame tray", zoneType: "showcase" },
      { nameBn: "লেন্স ড্রয়ার", nameEn: "Lens Drawer", informalAlias: "lens drawer", zoneType: "drawer" },
      { nameBn: "রেডি অর্ডার তাক", nameEn: "Ready Orders Shelf", informalAlias: "ready shelf", zoneType: "shelf" },
    ],
    killerPhotoHintBn: "ডাক্তারের চশমার প্রেসক্রিপশন স্লিপের ছবি তুলুন",
    killerPhotoHintEn: "Snap the doctor's eye prescription slip to avoid power typos",
    sampleVoiceBn: "কালো মেটাল ফ্রেম ১টা বিক্রি ৯৫০ টাকা",
    sampleVoiceEn: "Sold 1 black metal frame for 950 taka",
  },
  {
    id: "salon",
    nameBn: "সেলুন ও বিউটি পার্লার",
    nameEn: "Salon & Beauty Parlour",
    taglineBn: "খোলা বোতল, শেড ও কর্মীর ব্যবহারের হিসাব",
    taglineEn: "Open backbar bottles, shades & retail split",
    defaultUoms: ["bottle", "pcs", "ml"],
    starterZones: [
      { nameBn: "কাজ করার স্টেশন", nameEn: "Work Stations", informalAlias: "station", zoneType: "shelf" },
      { nameBn: "কালার ক্যাবিনেট", nameEn: "Color Cabinet", informalAlias: "cabinet", zoneType: "rack" },
      { nameBn: "রিজার্ভ তাক", nameEn: "Reserve Shelf", informalAlias: "reserve", zoneType: "godown" },
    ],
    killerPhotoHintBn: "ক্যাবিনেটের ১টা ছবি তুলে খালি বোতল সহজে চিহ্নিত করুন",
    killerPhotoHintEn: "Snap the open cabinet to spot empty/low bottles fast",
    sampleVoiceBn: "লরিয়েল শ্যাম্পু ১ বোতল স্টেশনে নিলাম",
    sampleVoiceEn: "Moved 1 L'Oreal shampoo bottle to Work Stations",
  },
];

export interface DemoShopBundle {
  shop: Shop;
  locations: LocationNode[];
  items: Item[];
  aliases: ItemAlias[];
  parties: Party[];
  balances: StockBalance[];
  events: InventoryEvent[];
}

function makeTime(minutesAgo: number): string {
  return new Date(Date.now() - minutesAgo * 60_000).toISOString();
}

export function buildDemoBundle(preset: "mudir_dokan" | "hardware" | "pharmacy"): DemoShopBundle {
  const now = makeTime(120);

  if (preset === "hardware") {
    const shopId = "shop-demo-hardware";
    const shop: Shop = {
      id: shopId,
      name: "Bikrampur Hardware & Sanitary",
      nameBn: "বিক্রমপুর হার্ডওয়্যার অ্যান্ড স্যানিটারি",
      presetType: "hardware",
      currency: "BDT",
      language: "bn",
      ownerPin: "1234",
      isDemo: true,
      createdAt: now,
    };
    const locations: LocationNode[] = [
      { id: "hw-loc-1", shopId, parentId: null, name: "Counter Red Jar", nameBn: "কাউন্টারের লাল ডিব্বা", informalAlias: "lal dibba, counter jar", zoneType: "jar", createdAt: now },
      { id: "hw-loc-2", shopId, parentId: null, name: "Right Wall Pigeonhole", nameBn: "ডান দেয়ালের খোপ", informalAlias: "daan deyal, khop", zoneType: "rack", createdAt: now },
      { id: "hw-loc-3", shopId, parentId: null, name: "Blue Drawer Rack", nameBn: "নীল ড্রয়ার র‍্যাক", informalAlias: "nil drawer, rack 3", zoneType: "drawer", createdAt: now },
      { id: "hw-loc-4", shopId, parentId: null, name: "Pipe & Cable Corner", nameBn: "পাইপ ও তারের কোনা", informalAlias: "pipe kona, tar", zoneType: "zone", createdAt: now },
      { id: "hw-loc-5", shopId, parentId: null, name: "Back Carton Godown", nameBn: "পেছনের কার্টন গুদাম", informalAlias: "pichoner carton, godown", zoneType: "godown", createdAt: now },
    ];
    const items: Item[] = [
      { id: "hw-i-1", shopId, canonicalName: "2-inch Brass Screw", canonicalNameBn: "২ ইঞ্চি ব্রাস স্ক্রু", category: "Fasteners", baseUom: "pcs", reorderPoint: 30, sellPrice: 4, buyCost: 2.5, conversions: [{ fromUom: "dozen", factorToBase: 12 }, { fromUom: "box", factorToBase: 100 }], facets: { spec: '2" brass star-head', supplierName: "Nawabpur Fasteners" }, createdAt: now },
      { id: "hw-i-2", shopId, canonicalName: "10mm Hex Nut-Bolt", canonicalNameBn: "১০ মিমি নাট-বোল্ট", category: "Fasteners", baseUom: "pcs", reorderPoint: 25, sellPrice: 8, buyCost: 5, conversions: [{ fromUom: "dozen", factorToBase: 12 }], facets: { spec: "10mm GI steel", supplierName: "Nawabpur Fasteners" }, createdAt: now },
      { id: "hw-i-3", shopId, canonicalName: "BRB 1.5mm Cable (Red)", canonicalNameBn: "বিআরবি ১.৫ মিমি তার (লাল)", category: "Electrical", baseUom: "ft", reorderPoint: 100, sellPrice: 14, buyCost: 11, conversions: [{ fromUom: "goj", factorToBase: 3 }, { fromUom: "coil", factorToBase: 300 }], facets: { spec: "1.5mm copper red", supplierName: "BRB Dealer" }, createdAt: now },
      { id: "hw-i-4", shopId, canonicalName: "1/2-inch PVC Elbow", canonicalNameBn: "১/২ ইঞ্চি পিভিসি এলবো", category: "Sanitary", baseUom: "pcs", reorderPoint: 15, sellPrice: 18, buyCost: 12, conversions: [{ fromUom: "dozen", factorToBase: 12 }], facets: { spec: '1/2" RFL PVC', supplierName: "RFL Sanitary" }, createdAt: now },
      { id: "hw-i-5", shopId, canonicalName: "Red PVC Tape", canonicalNameBn: "লাল পিভিসি টেপ", category: "Electrical", baseUom: "pcs", reorderPoint: 10, sellPrice: 25, buyCost: 16, conversions: [{ fromUom: "dozen", factorToBase: 12 }], facets: { spec: "Insulation tape", supplierName: "Nawabpur Electric" }, createdAt: now },
      { id: "hw-i-6", shopId, canonicalName: "6204 Ball Bearing", canonicalNameBn: "৬২০৪ বল বিয়ারিং", category: "Parts", baseUom: "pcs", reorderPoint: 6, sellPrice: 140, buyCost: 95, conversions: [], facets: { spec: "6204-2RS", grade: "Master", supplierName: "Dhaka Bearing House" }, createdAt: now },
    ];
    const aliases: ItemAlias[] = [
      { id: "hw-a-1", shopId, itemId: "hw-i-1", aliasText: "choto brass screw", script: "banglish", learnedFromCorrection: false, createdAt: now },
      { id: "hw-a-2", shopId, itemId: "hw-i-1", aliasText: "2 inch screw", script: "en", learnedFromCorrection: false, createdAt: now },
      { id: "hw-a-3", shopId, itemId: "hw-i-1", aliasText: "ছোট স্ক্রু", script: "bn", learnedFromCorrection: true, createdAt: now },
      { id: "hw-a-4", shopId, itemId: "hw-i-2", aliasText: "10 number nut", script: "banglish", learnedFromCorrection: false, createdAt: now },
      { id: "hw-a-5", shopId, itemId: "hw-i-3", aliasText: "brb tar", script: "banglish", learnedFromCorrection: false, createdAt: now },
      { id: "hw-a-6", shopId, itemId: "hw-i-4", aliasText: "half inch elbow", script: "en", learnedFromCorrection: false, createdAt: now },
      { id: "hw-a-7", shopId, itemId: "hw-i-5", aliasText: "lal tape", script: "banglish", learnedFromCorrection: false, createdAt: now },
      { id: "hw-a-8", shopId, itemId: "hw-i-6", aliasText: "6204 bearing", script: "en", learnedFromCorrection: false, createdAt: now },
    ];
    const parties: Party[] = [
      { id: "hw-p-1", shopId, name: "Mizan Mistri", nameBn: "মিজান মিস্ত্রি", phone: "8801711000222", kind: "customer", aliases: ["mizan", "mistri", "মিজান"], bakiBalance: 1450, updatedAt: makeTime(35) },
      { id: "hw-p-2", shopId, name: "Sohel Electrician", nameBn: "সোহেল ইলেকট্রিশিয়ান", phone: "8801811000333", kind: "customer", aliases: ["sohel", "সোহেল"], bakiBalance: 620, updatedAt: makeTime(85) },
      { id: "hw-p-3", shopId, name: "Nawabpur Fasteners", nameBn: "নবাবপুর ফাস্টেনার্স", phone: "8801911000444", kind: "supplier", aliases: ["nawabpur"], bakiBalance: 0, updatedAt: now },
    ];
    const balances: StockBalance[] = [
      { key: `${shopId}::hw-i-1::hw-loc-1`, shopId, itemId: "hw-i-1", locationId: "hw-loc-1", onHandBaseQty: 48, updatedAt: makeTime(18) },
      { key: `${shopId}::hw-i-1::hw-loc-5`, shopId, itemId: "hw-i-1", locationId: "hw-loc-5", onHandBaseQty: 200, updatedAt: now },
      { key: `${shopId}::hw-i-2::hw-loc-2`, shopId, itemId: "hw-i-2", locationId: "hw-loc-2", onHandBaseQty: 120, updatedAt: now },
      { key: `${shopId}::hw-i-3::hw-loc-4`, shopId, itemId: "hw-i-3", locationId: "hw-loc-4", onHandBaseQty: 260, updatedAt: makeTime(42) },
      { key: `${shopId}::hw-i-4::hw-loc-2`, shopId, itemId: "hw-i-4", locationId: "hw-loc-2", onHandBaseQty: 11, updatedAt: makeTime(50) },
      { key: `${shopId}::hw-i-5::hw-loc-3`, shopId, itemId: "hw-i-5", locationId: "hw-loc-3", onHandBaseQty: 4, updatedAt: makeTime(12) },
      { key: `${shopId}::hw-i-6::hw-loc-3`, shopId, itemId: "hw-i-6", locationId: "hw-loc-3", onHandBaseQty: 9, updatedAt: now },
    ];
    const events: InventoryEvent[] = [
      {
        eventId: "ev-hw-1",
        shopId,
        idempotencyKey: "ev-hw-1",
        eventType: "sale",
        itemId: "hw-i-5",
        itemNameSnapshot: "লাল পিভিসি টেপ",
        fromLocationId: "hw-loc-3",
        locationNameSnapshot: "নীল ড্রয়ার র‍্যাক",
        txQty: 3,
        txUom: "pcs",
        lockedFactor: 1,
        baseQtyDelta: -3,
        unitPrice: 25,
        unitCostSnapshot: 16,
        cashAmount: 75,
        actorName: "মালিক",
        actorRole: "owner",
        sourceChannel: "voice",
        rawTranscript: "৩টা লাল পিভিসি টেপ বিক্রি করলাম ৭৫ টাকা",
        confidence: 0.96,
        confidenceBand: "high",
        synced: true,
        createdAt: makeTime(12),
      },
      {
        eventId: "ev-hw-2",
        shopId,
        idempotencyKey: "ev-hw-2",
        eventType: "baki_sale",
        itemId: "hw-i-3",
        itemNameSnapshot: "বিআরবি ১.৫ মিমি তার (লাল)",
        fromLocationId: "hw-loc-4",
        locationNameSnapshot: "পাইপ ও তারের কোনা",
        txQty: 10,
        txUom: "goj",
        lockedFactor: 3,
        baseQtyDelta: -30,
        unitPrice: 14,
        unitCostSnapshot: 11,
        bakiDelta: 420,
        partyId: "hw-p-1",
        partyNameSnapshot: "মিজান মিস্ত্রি",
        actorName: "রাকিব (কর্মচারী)",
        actorRole: "staff",
        sourceChannel: "voice",
        rawTranscript: "মিজান মিস্ত্রিকে ১০ গজ বিআরবি লাল তার বাকি দিলাম",
        confidence: 0.93,
        confidenceBand: "high",
        synced: true,
        createdAt: makeTime(35),
      },
    ];
    return { shop, locations, items, aliases, parties, balances, events };
  }

  if (preset === "pharmacy") {
    const shopId = "shop-demo-pharmacy";
    const shop: Shop = {
      id: shopId,
      name: "Sheba Medicine Corner",
      nameBn: "সেবা মেডিসিন কর্নার",
      presetType: "pharmacy",
      currency: "BDT",
      language: "bn",
      ownerPin: "1234",
      isDemo: true,
      createdAt: now,
    };
    const locations: LocationNode[] = [
      { id: "ph-loc-1", shopId, parentId: null, name: "Counter Strip Tray", nameBn: "কাউন্টার ট্রে", informalAlias: "counter tray", zoneType: "shelf", createdAt: now },
      { id: "ph-loc-2", shopId, parentId: null, name: "Drawer N (Fever / Pain)", nameBn: "ড্রয়ার এন (জ্বর-ব্যথা)", informalAlias: "drawer n", zoneType: "drawer", createdAt: now },
      { id: "ph-loc-3", shopId, parentId: null, name: "Drawer S (Gastric)", nameBn: "ড্রয়ার এস (গ্যাস্ট্রিক)", informalAlias: "drawer s", zoneType: "drawer", createdAt: now },
      { id: "ph-loc-4", shopId, parentId: null, name: "Cold Fridge", nameBn: "কোল্ড ফ্রিজ", informalAlias: "fridge", zoneType: "fridge", createdAt: now },
    ];
    const items: Item[] = [
      { id: "ph-i-1", shopId, canonicalName: "Napa 500mg", canonicalNameBn: "নাপা ৫০০ মি.গ্রা.", category: "Fever", baseUom: "strip", reorderPoint: 15, sellPrice: 12, buyCost: 9.8, conversions: [{ fromUom: "box", factorToBase: 51 }], facets: { genericName: "Paracetamol", strength: "500mg", batchNo: "NP-2608", expiryDate: "2028-04", supplierName: "Beximco Pharma" }, createdAt: now },
      { id: "ph-i-2", shopId, canonicalName: "Napa Extend 665mg", canonicalNameBn: "নাপা এক্সটেন্ড ৬৬৫", category: "Fever", baseUom: "strip", reorderPoint: 8, sellPrice: 20, buyCost: 16.5, conversions: [{ fromUom: "box", factorToBase: 20 }], facets: { genericName: "Paracetamol ER", strength: "665mg", batchNo: "NE-2610", expiryDate: "2027-11", supplierName: "Beximco Pharma" }, createdAt: now },
      { id: "ph-i-3", shopId, canonicalName: "Seclo 20mg", canonicalNameBn: "সেকলো ২০ মি.গ্রা.", category: "Gastric", baseUom: "strip", reorderPoint: 12, sellPrice: 60, buyCost: 50, conversions: [{ fromUom: "box", factorToBase: 12 }], facets: { genericName: "Omeprazole", strength: "20mg", batchNo: "SC-2605", expiryDate: "2027-09", supplierName: "Square Pharma" }, createdAt: now },
      { id: "ph-i-4", shopId, canonicalName: "Seclo 40mg", canonicalNameBn: "সেকলো ৪০ মি.গ্রা.", category: "Gastric", baseUom: "strip", reorderPoint: 6, sellPrice: 90, buyCost: 76, conversions: [{ fromUom: "box", factorToBase: 10 }], facets: { genericName: "Omeprazole", strength: "40mg", batchNo: "SC-2607", expiryDate: "2027-03", supplierName: "Square Pharma" }, createdAt: now },
      { id: "ph-i-5", shopId, canonicalName: "Orsaline-N", canonicalNameBn: "ওরস্যালাইন-এন", category: "Saline", baseUom: "pcs", reorderPoint: 20, sellPrice: 7, buyCost: 5.5, conversions: [{ fromUom: "box", factorToBase: 25 }], facets: { genericName: "ORS", batchNo: "OR-2611", expiryDate: "2028-02", supplierName: "SMC" }, createdAt: now },
    ];
    const aliases: ItemAlias[] = [
      { id: "ph-a-1", shopId, itemId: "ph-i-1", aliasText: "napa 500", script: "en", learnedFromCorrection: false, createdAt: now },
      { id: "ph-a-2", shopId, itemId: "ph-i-1", aliasText: "paracetamol", script: "en", learnedFromCorrection: false, createdAt: now },
      { id: "ph-a-3", shopId, itemId: "ph-i-2", aliasText: "napa extend", script: "en", learnedFromCorrection: false, createdAt: now },
      { id: "ph-a-4", shopId, itemId: "ph-i-3", aliasText: "seclo 20", script: "en", learnedFromCorrection: false, createdAt: now },
      { id: "ph-a-4b", shopId, itemId: "ph-i-3", aliasText: "সেকলো", script: "bn", learnedFromCorrection: false, createdAt: now },
      { id: "ph-a-5", shopId, itemId: "ph-i-4", aliasText: "seclo 40", script: "en", learnedFromCorrection: false, createdAt: now },
      { id: "ph-a-5b", shopId, itemId: "ph-i-4", aliasText: "সেকলো", script: "bn", learnedFromCorrection: false, createdAt: now },
      { id: "ph-a-6", shopId, itemId: "ph-i-5", aliasText: "saline", script: "banglish", learnedFromCorrection: false, createdAt: now },
    ];
    const parties: Party[] = [
      { id: "ph-p-1", shopId, name: "Kamal Uncle", nameBn: "কামাল চাচা", phone: "8801711000555", kind: "customer", aliases: ["kamal", "কামাল"], bakiBalance: 340, updatedAt: makeTime(25) },
      { id: "ph-p-2", shopId, name: "Square MR (Tariq)", nameBn: "স্কয়ার এমআর (তারেক)", phone: "8801711000666", kind: "supplier", aliases: ["square", "tariq"], bakiBalance: 0, updatedAt: now },
    ];
    const balances: StockBalance[] = [
      { key: `${shopId}::ph-i-1::ph-loc-1`, shopId, itemId: "ph-i-1", locationId: "ph-loc-1", onHandBaseQty: 34, updatedAt: makeTime(8) },
      { key: `${shopId}::ph-i-2::ph-loc-2`, shopId, itemId: "ph-i-2", locationId: "ph-loc-2", onHandBaseQty: 5, updatedAt: now },
      { key: `${shopId}::ph-i-3::ph-loc-3`, shopId, itemId: "ph-i-3", locationId: "ph-loc-3", onHandBaseQty: 19, updatedAt: makeTime(16) },
      { key: `${shopId}::ph-i-4::ph-loc-3`, shopId, itemId: "ph-i-4", locationId: "ph-loc-3", onHandBaseQty: 4, updatedAt: now },
      { key: `${shopId}::ph-i-5::ph-loc-1`, shopId, itemId: "ph-i-5", locationId: "ph-loc-1", onHandBaseQty: 45, updatedAt: now },
    ];
    const events: InventoryEvent[] = [
      {
        eventId: "ev-ph-1",
        shopId,
        idempotencyKey: "ev-ph-1",
        eventType: "sale",
        itemId: "ph-i-1",
        itemNameSnapshot: "নাপা ৫০০ মি.গ্রা.",
        fromLocationId: "ph-loc-1",
        locationNameSnapshot: "কাউন্টার ট্রে",
        txQty: 2,
        txUom: "strip",
        lockedFactor: 1,
        baseQtyDelta: -2,
        unitPrice: 12,
        unitCostSnapshot: 9.8,
        cashAmount: 24,
        actorName: "মালিক",
        actorRole: "owner",
        sourceChannel: "voice",
        rawTranscript: "২ পাতা নাপা ৫০০ বিক্রি ২৪ টাকা",
        confidence: 0.97,
        confidenceBand: "high",
        synced: true,
        createdAt: makeTime(8),
      },
    ];
    return { shop, locations, items, aliases, parties, balances, events };
  }

  // Default: Mudir Dokan (Rahim General Store)
  const shopId = "shop-demo-mudir";
  const shop: Shop = {
    id: shopId,
    name: "Rahim General Store",
    nameBn: "রহিম জেনারেল স্টোর",
    presetType: "mudir_dokan",
    currency: "BDT",
    language: "bn",
    ownerPin: "1234",
    isDemo: true,
    createdAt: now,
  };
  const locations: LocationNode[] = [
    { id: "md-loc-1", shopId, parentId: null, name: "Front Rack", nameBn: "সামনের র‍্যাক", informalAlias: "shamner rack, soap shelf", zoneType: "rack", createdAt: now },
    { id: "md-loc-2", shopId, parentId: null, name: "Oil & Sack Corner", nameBn: "তেল ও চালের কোনা", informalAlias: "chal tel kona, rice sacks", zoneType: "zone", createdAt: now },
    { id: "md-loc-3", shopId, parentId: null, name: "Under Counter", nameBn: "কাউন্টারের নিচে", informalAlias: "counter niche, egg tray", zoneType: "drawer", createdAt: now },
    { id: "md-loc-4", shopId, parentId: null, name: "Front Fridge", nameBn: "সামনের ফ্রিজ", informalAlias: "fridge, cold drinks", zoneType: "fridge", createdAt: now },
    { id: "md-loc-5", shopId, parentId: null, name: "Back Godown", nameBn: "পেছনের গুদাম", informalAlias: "pichoner godown, reserve", zoneType: "godown", createdAt: now },
  ];
  const items: Item[] = [
    { id: "md-i-1", shopId, canonicalName: "Lux Soap (100g)", canonicalNameBn: "লাক্স সাবান (১০০ গ্রাম)", category: "Toiletries", baseUom: "pcs", reorderPoint: 10, sellPrice: 60, buyCost: 52, conversions: [{ fromUom: "dozen", factorToBase: 12 }, { fromUom: "carton", factorToBase: 72 }], facets: { supplierName: "Unilever Distributor" }, createdAt: now },
    { id: "md-i-2", shopId, canonicalName: "Miniket Rice (Loose)", canonicalNameBn: "মিনিকেট চাল (খোলা)", category: "Staples", baseUom: "kg", reorderPoint: 15, sellPrice: 76, buyCost: 68, conversions: [{ fromUom: "sack", factorToBase: 50 }, { fromUom: "mon", factorToBase: 40 }], facets: { supplierName: "Karwan Bazar Rice Arat" }, createdAt: now },
    { id: "md-i-3", shopId, canonicalName: "Rupchanda Soybean Oil 1L", canonicalNameBn: "রূপচাঁদা সয়াবিন ১ লিটার", category: "Oil", baseUom: "pcs", reorderPoint: 8, sellPrice: 175, buyCost: 163, conversions: [{ fromUom: "carton", factorToBase: 12 }], facets: { supplierName: "BEOL Dealer" }, createdAt: now },
    { id: "md-i-4", shopId, canonicalName: "Rupchanda Soybean Oil 2L", canonicalNameBn: "রূপচাঁদা সয়াবিন ২ লিটার", category: "Oil", baseUom: "pcs", reorderPoint: 6, sellPrice: 345, buyCost: 325, conversions: [{ fromUom: "carton", factorToBase: 6 }], facets: { supplierName: "BEOL Dealer" }, createdAt: now },
    { id: "md-i-5", shopId, canonicalName: "Loose Sugar (Chini)", canonicalNameBn: "খোলা চিনি", category: "Staples", baseUom: "kg", reorderPoint: 10, sellPrice: 130, buyCost: 118, conversions: [{ fromUom: "sack", factorToBase: 50 }], facets: { supplierName: "Moulvibazar Wholesale" }, createdAt: now },
    { id: "md-i-6", shopId, canonicalName: "Farm Eggs (Dim)", canonicalNameBn: "ফার্মের ডিম", category: "Dairy & Eggs", baseUom: "pcs", reorderPoint: 24, sellPrice: 12.5, buyCost: 11, conversions: [{ fromUom: "hali", factorToBase: 4 }, { fromUom: "dozen", factorToBase: 12 }], facets: { supplierName: "Tejgaon Egg Depot" }, createdAt: now },
    { id: "md-i-7", shopId, canonicalName: "Pran Mango Juice (250ml)", canonicalNameBn: "প্রাণ ম্যাঙ্গো জুস", category: "Drinks", baseUom: "pcs", reorderPoint: 12, sellPrice: 30, buyCost: 24, conversions: [{ fromUom: "carton", factorToBase: 24 }], facets: { supplierName: "PRAN SR" }, createdAt: now },
    { id: "md-i-8", shopId, canonicalName: "Aarong Liquid Milk 500ml", canonicalNameBn: "আড়ং দুধ ৫০০ মি.লি.", category: "Dairy & Eggs", baseUom: "pcs", reorderPoint: 8, sellPrice: 55, buyCost: 48, conversions: [], facets: { supplierName: "Aarong Dairy" }, createdAt: now },
  ];
  const aliases: ItemAlias[] = [
    { id: "md-a-1", shopId, itemId: "md-i-1", aliasText: "lux", script: "en", learnedFromCorrection: false, createdAt: now },
    { id: "md-a-2", shopId, itemId: "md-i-1", aliasText: "saban", script: "banglish", learnedFromCorrection: false, createdAt: now },
    { id: "md-a-3", shopId, itemId: "md-i-1", aliasText: "লাক্স", script: "bn", learnedFromCorrection: false, createdAt: now },
    { id: "md-a-4", shopId, itemId: "md-i-2", aliasText: "miniket", script: "banglish", learnedFromCorrection: false, createdAt: now },
    { id: "md-a-5", shopId, itemId: "md-i-2", aliasText: "chal", script: "banglish", learnedFromCorrection: false, createdAt: now },
    { id: "md-a-6", shopId, itemId: "md-i-2", aliasText: "মিনিকেট", script: "bn", learnedFromCorrection: false, createdAt: now },
    { id: "md-a-7", shopId, itemId: "md-i-3", aliasText: "rupchanda 1 liter", script: "banglish", learnedFromCorrection: false, createdAt: now },
    { id: "md-a-8", shopId, itemId: "md-i-3", aliasText: "রূপচাঁদা তেল", script: "bn", learnedFromCorrection: false, createdAt: now },
    { id: "md-a-9", shopId, itemId: "md-i-4", aliasText: "rupchanda 2 liter", script: "banglish", learnedFromCorrection: false, createdAt: now },
    { id: "md-a-9b", shopId, itemId: "md-i-4", aliasText: "রূপচাঁদা তেল", script: "bn", learnedFromCorrection: false, createdAt: now },
    { id: "md-a-10", shopId, itemId: "md-i-5", aliasText: "chini", script: "banglish", learnedFromCorrection: false, createdAt: now },
    { id: "md-a-11", shopId, itemId: "md-i-5", aliasText: "sugar", script: "en", learnedFromCorrection: false, createdAt: now },
    { id: "md-a-12", shopId, itemId: "md-i-6", aliasText: "dim", script: "banglish", learnedFromCorrection: false, createdAt: now },
    { id: "md-a-13", shopId, itemId: "md-i-6", aliasText: "egg", script: "en", learnedFromCorrection: false, createdAt: now },
    { id: "md-a-14", shopId, itemId: "md-i-7", aliasText: "pran juice", script: "banglish", learnedFromCorrection: false, createdAt: now },
    { id: "md-a-15", shopId, itemId: "md-i-7", aliasText: "জুস", script: "bn", learnedFromCorrection: false, createdAt: now },
    { id: "md-a-16", shopId, itemId: "md-i-8", aliasText: "aarong dudh", script: "banglish", learnedFromCorrection: false, createdAt: now },
    { id: "md-a-17", shopId, itemId: "md-i-8", aliasText: "দুধ", script: "bn", learnedFromCorrection: false, createdAt: now },
  ];
  const parties: Party[] = [
    { id: "md-p-1", shopId, name: "Rahim Bhai", nameBn: "রহিম ভাই", phone: "8801711000111", kind: "customer", aliases: ["rahim", "রহিম"], bakiBalance: 1240, updatedAt: makeTime(22) },
    { id: "md-p-2", shopId, name: "Karim Chacha", nameBn: "করিম চাচা", phone: "8801811000222", kind: "customer", aliases: ["karim", "করিম"], bakiBalance: 860, updatedAt: makeTime(64) },
    { id: "md-p-3", shopId, name: "Nazma Apa", nameBn: "নাজমা আপা", phone: "8801911000333", kind: "customer", aliases: ["nazma", "নাজমা"], bakiBalance: 450, updatedAt: makeTime(110) },
    { id: "md-p-4", shopId, name: "BEOL Oil Dealer", nameBn: "বিইওএল তেল ডিলার", phone: "8801711000999", kind: "supplier", aliases: ["rupchanda dealer"], bakiBalance: 0, updatedAt: now },
    { id: "md-p-5", shopId, name: "Unilever SR", nameBn: "ইউনিলিভার এসআর", phone: "8801711000888", kind: "supplier", aliases: ["unilever"], bakiBalance: 0, updatedAt: now },
  ];
  const balances: StockBalance[] = [
    { key: `${shopId}::md-i-1::md-loc-1`, shopId, itemId: "md-i-1", locationId: "md-loc-1", onHandBaseQty: 18, updatedAt: makeTime(7) },
    { key: `${shopId}::md-i-1::md-loc-5`, shopId, itemId: "md-i-1", locationId: "md-loc-5", onHandBaseQty: 48, updatedAt: now },
    { key: `${shopId}::md-i-2::md-loc-2`, shopId, itemId: "md-i-2", locationId: "md-loc-2", onHandBaseQty: 32, updatedAt: makeTime(22) },
    { key: `${shopId}::md-i-2::md-loc-5`, shopId, itemId: "md-i-2", locationId: "md-loc-5", onHandBaseQty: 100, updatedAt: now },
    { key: `${shopId}::md-i-3::md-loc-2`, shopId, itemId: "md-i-3", locationId: "md-loc-2", onHandBaseQty: 5, updatedAt: makeTime(40) },
    { key: `${shopId}::md-i-4::md-loc-2`, shopId, itemId: "md-i-4", locationId: "md-loc-2", onHandBaseQty: 9, updatedAt: now },
    { key: `${shopId}::md-i-5::md-loc-2`, shopId, itemId: "md-i-5", locationId: "md-loc-2", onHandBaseQty: 7, updatedAt: makeTime(55) },
    { key: `${shopId}::md-i-6::md-loc-3`, shopId, itemId: "md-i-6", locationId: "md-loc-3", onHandBaseQty: 44, updatedAt: makeTime(30) },
    { key: `${shopId}::md-i-7::md-loc-4`, shopId, itemId: "md-i-7", locationId: "md-loc-4", onHandBaseQty: 14, updatedAt: makeTime(15) },
    { key: `${shopId}::md-i-7::md-loc-5`, shopId, itemId: "md-i-7", locationId: "md-loc-5", onHandBaseQty: 48, updatedAt: makeTime(15) },
    { key: `${shopId}::md-i-8::md-loc-4`, shopId, itemId: "md-i-8", locationId: "md-loc-4", onHandBaseQty: 4, updatedAt: makeTime(18) },
  ];
  const events: InventoryEvent[] = [
    {
      eventId: "ev-md-1",
      shopId,
      idempotencyKey: "ev-md-1",
      eventType: "sale",
      itemId: "md-i-1",
      itemNameSnapshot: "লাক্স সাবান (১০০ গ্রাম)",
      fromLocationId: "md-loc-1",
      locationNameSnapshot: "সামনের র‍্যাক",
      txQty: 2,
      txUom: "pcs",
      lockedFactor: 1,
      baseQtyDelta: -2,
      unitPrice: 60,
      unitCostSnapshot: 52,
      cashAmount: 120,
      actorName: "মালিক",
      actorRole: "owner",
      sourceChannel: "voice",
      rawTranscript: "২টা লাক্স সাবান বিক্রি ১২০ টাকা",
      confidence: 0.96,
      confidenceBand: "high",
      synced: true,
      createdAt: makeTime(7),
    },
    {
      eventId: "ev-md-2",
      shopId,
      idempotencyKey: "ev-md-2",
      eventType: "transfer",
      itemId: "md-i-7",
      itemNameSnapshot: "প্রাণ ম্যাঙ্গো জুস",
      fromLocationId: "md-loc-5",
      toLocationId: "md-loc-4",
      locationNameSnapshot: "পেছনের গুদাম → সামনের ফ্রিজ",
      txQty: 1,
      txUom: "carton",
      lockedFactor: 24,
      baseQtyDelta: 24,
      actorName: "সজীব (কর্মচারী)",
      actorRole: "staff",
      sourceChannel: "voice",
      rawTranscript: "গুদাম থেকে ১ কার্টন প্রাণ জুস সামনের ফ্রিজে আনলাম",
      confidence: 0.94,
      confidenceBand: "high",
      synced: true,
      createdAt: makeTime(15),
    },
    {
      eventId: "ev-md-3",
      shopId,
      idempotencyKey: "ev-md-3",
      eventType: "baki_sale",
      itemId: "md-i-2",
      itemNameSnapshot: "মিনিকেট চাল (খোলা)",
      fromLocationId: "md-loc-2",
      locationNameSnapshot: "তেল ও চালের কোনা",
      txQty: 5,
      txUom: "kg",
      lockedFactor: 1,
      baseQtyDelta: -5,
      unitPrice: 76,
      unitCostSnapshot: 68,
      bakiDelta: 380,
      partyId: "md-p-1",
      partyNameSnapshot: "রহিম ভাই",
      actorName: "মালিক",
      actorRole: "owner",
      sourceChannel: "voice",
      rawTranscript: "রহিম ভাইকে ৫ কেজি মিনিকেট চাল বাকি দিলাম",
      confidence: 0.95,
      confidenceBand: "high",
      synced: true,
      createdAt: makeTime(22),
    },
  ];
  return { shop, locations, items, aliases, parties, balances, events };
}
