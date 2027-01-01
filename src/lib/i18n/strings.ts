import type { Lang } from "../types";

export const BRAND = {
  bn: process.env.NEXT_PUBLIC_BRAND_NAME_BN || "আমার দোকান",
  en: process.env.NEXT_PUBLIC_BRAND_NAME_EN || "Amar Dokan",
};

const BN_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];

export function toBnDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);
}

export function formatNumber(n: number, lang: Lang): string {
  const rounded = Number.isInteger(n) ? n.toString() : Number(n.toFixed(2)).toString();
  const formatted = Number(rounded).toLocaleString("en-IN");
  return lang === "bn" ? toBnDigits(formatted) : formatted;
}

export function formatBdt(amount: number, lang: Lang): string {
  const rounded = Math.round(amount);
  const formatted = rounded.toLocaleString("en-IN");
  return lang === "bn" ? `৳${toBnDigits(formatted)}` : `৳${formatted}`;
}

const UOM_BN: Record<string, string> = {
  pcs: "টা",
  pc: "টা",
  set: "সেট",
  pair: "জোড়া",
  can: "ক্যান",
  drum: "ড্রাম",
  kg: "কেজি",
  g: "গ্রাম",
  L: "লিটার",
  l: "লিটার",
  ml: "মি.লি.",
  ft: "ফুট",
  strip: "পাতা",
  box: "বক্স",
  carton: "কার্টন",
  dozen: "ডজন",
  packet: "প্যাকেট",
  bottle: "বোতল",
  sack: "বস্তা",
};

export function formatQty(qty: number, uom: string, lang: Lang): string {
  const num = formatNumber(qty, lang);
  if (lang === "bn") {
    return `${num} ${UOM_BN[uom] ?? uom}`;
  }
  return `${num} ${uom}`;
}

export function formatTimeAgo(iso: string, lang: Lang): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 15) return lang === "bn" ? "এইমাত্র" : "Just now";
  if (diffSec < 60) return lang === "bn" ? `${toBnDigits(diffSec)} সেকেন্ড আগে` : `${diffSec}s ago`;
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return lang === "bn" ? `${toBnDigits(mins)} মি. আগে` : `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return lang === "bn" ? `${toBnDigits(hrs)} ঘণ্টা আগে` : `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return lang === "bn" ? `${toBnDigits(days)} দিন আগে` : `${days}d ago`;
}

export const COPY = {
  nav: {
    counter: { bn: "কাউন্টার", en: "Counter" },
    map: { bn: "স্টক তালিকা", en: "Inventory" },
    khata: { bn: "বাকি ও খাতা", en: "Khata" },
    vault: { bn: "মালিক ভল্ট", en: "Owner Vault" },
    showcase: { bn: "পরিচিতি", en: "Overview" },
  },
  status: {
    synced: { bn: "সিংক আছে", en: "Synced" },
    offline: { bn: "অফলাইন কিউ", en: "Offline queue" },
    pending: { bn: "বাকি সিংক", en: "Pending sync" },
    staffMode: { bn: "কর্মচারী মোড", en: "Staff mode" },
    ownerMode: { bn: "মালিক মোড", en: "Owner mode" },
  },
  voice: {
    holdToSpeak: { bn: "চেপে ধরে বলুন", en: "Hold to speak" },
    tapToSpeak: { bn: "ট্যাপ করে বলুন", en: "Tap to speak" },
    listening: { bn: "শুনছি... কথা শেষে ছাড়ুন", en: "Listening... release when done" },
    listeningTap: { bn: "শুনছি... শেষ হলে থামান", en: "Listening... tap to stop" },
    processing: { bn: "হিসাব মিলিয়ে দেখছি...", en: "Matching shop catalog..." },
    noisyWarn: { bn: "চারপাশে শব্দ বেশি — ফোন কাছে এনে বলুন", en: "Loud background noise — speak closer" },
    typeFallback: { bn: "বা কথা লিখে/উদাহরণ ট্যাপ করে টেস্ট করুন", en: "Or type Bangla/English or tap an example" },
    undo: { bn: "বাতিল করুন", en: "Undo" },
    confirm: { bn: "ঠিক আছে", en: "Confirm" },
    edit: { bn: "বদলান", en: "Edit" },
    discard: { bn: "বাদ দিন", en: "Discard" },
    walkTour: { bn: "দোকান চেনান", en: "Walk & Talk" },
    photo: { bn: "ছবি / চালান", en: "Photo / Memo" },
    speakPlaceholder: {
      bn: "যেমন: ২টা লাক্স বিক্রি...",
      en: "e.g., Sold 2 Lux...",
    },
  },
  map: {
    title: { bn: "মালের তালিকা ও অবস্থান", en: "Inventory & Locations" },
    allZones: { bn: "সব তাক", en: "All shelves" },
    addPhotoAnchor: { bn: "তাকের ছবি দিন", en: "Add shelf photo" },
    changePhotoAnchor: { bn: "ছবি বদলান", en: "Change photo" },
    lowStock: { bn: "কম আছে", en: "Low" },
    outOfStock: { bn: "শেষ", en: "Out" },
    inStock: { bn: "পর্যাপ্ত", en: "Healthy" },
    searchPlaceholder: { bn: "মাল, ডাকনাম বা তাক খুঁজুন...", en: "Search item, Banglish alias, or shelf..." },
  },
  khata: {
    bakiTab: { bn: "বাকি খাতা", en: "Baki book" },
    reorderTab: { bn: "মাল অর্ডার", en: "Reorder" },
    spotCheckTab: { bn: "ব্লাইন্ড চেক", en: "Blind check" },
    remindWhatsapp: { bn: "হোয়াটসঅ্যাপে তাগাদা", en: "WhatsApp reminder" },
    orderWhatsapp: { bn: "সাপ্লায়ারকে অর্ডার", en: "Send WhatsApp order" },
  },
  vault: {
    lockedTitle: { bn: "মালিকের পিন দিন", en: "Enter Owner PIN" },
    lockedSubtitle: {
      bn: "কেনা দাম, লাভ, কর্মচারীর হিসাব ও ব্যাকআপ শুধুমাত্র মালিকের জন্য সুরক্ষিত।",
      en: "Buy costs, profit, staff audit logs, and backups stay hidden behind your PIN.",
    },
    privatePromise: {
      bn: "এটি আপনার একান্ত ব্যক্তিগত খাতা — কোনো সরকারি বা তৃতীয় পক্ষের সাথে তথ্য শেয়ার হয় না।",
      en: "Strictly your private shop khata — zero third-party or tax-agency sharing. Export or wipe anytime.",
    },
  },
} as const;

export function t(pair: { bn: string; en: string }, lang: Lang): string {
  return pair[lang];
}
