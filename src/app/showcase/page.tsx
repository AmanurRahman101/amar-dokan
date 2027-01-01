"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Camera,
  Check,
  ChevronDown,
  CloudOff,
  Download,
  Lock,
  MapPin,
  Mic,
  RotateCcw,
  ShieldCheck,
  Store,
  WifiOff,
} from "lucide-react";
import { useShop } from "@/components/providers/ShopProvider";
import { assetUrl } from "@/lib/assets";
import { BRAND, formatBdt, formatQty } from "@/lib/i18n/strings";
import { SHOP_ARCHETYPES } from "@/lib/db/presets";

const FAQS = [
  {
    qBn: "দোকানের বাইরে গাড়ি বা জেনারেটরের শব্দে কি ভয়েস কাজ করবে?",
    qEn: "Will voice work with noisy street traffic and generators?",
    aBn: "হ্যাঁ। এটি অটো-ওপেন মাইক নয় — চেপে ধরে বা ট্যাপ করে বলার (Push-to-Talk) নিয়মে চলে। শব্দ বেশি হলে নিজেই সতর্ক করে এবং অনিশ্চিত হলে আগে কনফার্ম কার্ড দেখায়, কখনো চুপচাপ ভুল স্টক লেখে না।",
    aEn: "Yes. It uses explicit Push-to-Talk rather than an always-on mic, flags loud ambient noise automatically, and asks for a 1-tap confirmation instead of writing uncertain counts.",
  },
  {
    qBn: "সিলেটি, চাটগাঁইয়া, নোয়াখালী বা বাংলিশ বললে কি বুঝবে?",
    qEn: "Does it understand Banglish and regional Bangladesh dialects?",
    aBn: "আপনার দোকানের প্রতিটি মালের ডাকনাম ও আঞ্চলিক শব্দ আলাদা করে শেখা থাকে। একবার কোনো শব্দ সংশোধন করলে সেটি স্থায়ীভাবে আপনার দোকানের অভিধানে যুক্ত হয়ে যায়।",
    aEn: "Every item stores shop-specific Banglish and dialect aliases. Whenever you correct a match once, that spoken phrase is saved permanently for your shop.",
  },
  {
    qBn: "লোডশেডিং বা মোবাইল ডেটা না থাকলে কী হবে?",
    qEn: "What happens during load shedding or weak 3G/4G?",
    aBn: "সব স্টক ও লেনদেন প্রথমেই আপনার ফোনের ভেতরে (IndexedDB) সেভ হয়। নেটওয়ার্ক ফিরলে ডুপ্লিকেট ছাড়াই ব্যাকগ্রাউন্ডে সিংক হয়ে যায়।",
    aEn: "Every stock update and table view works offline-first directly in local storage and syncs safely with idempotency keys as soon as connectivity returns.",
  },
  {
    qBn: "কম দামি ২ জিবি র‍্যামের অ্যান্ড্রয়েড ফোনে কি চলবে?",
    qEn: "Does it run smoothly on budget 2–4 GB RAM Android phones?",
    aBn: "হ্যাঁ। হালকা ওয়েব অ্যাপ হিসেবে তৈরি, কোনো ভারী মডেল ফোনে লোড হয় না, আর ভয়েস ক্লিপ অপাস ফরম্যাটে মাত্র ২.৫ কেবি/সেকেন্ড ডেটা খরচ করে।",
    aEn: "Yes. Heavy AI runs in the cloud using ultra-compact 20 kbps Opus audio (~2.5 KB/sec), so the interface stays fast even on entry-level phones.",
  },
  {
    qBn: "আমার হিসাব কি ট্যাক্স বা তৃতীয় কোনো পক্ষ দেখতে পারবে?",
    qEn: "Is my private khata shared with tax authorities or third parties?",
    aBn: "কখনোই না। এটি আপনার একান্ত ব্যক্তিগত দোকান খাতা। কেনা দাম ও লাভ ৪ সংখ্যার মালিক পিনে লুকানো থাকে, এবং যেকোনো সময় ১ ট্যাপে সম্পূর্ণ ডেটা ব্যাকআপ বা মুছে ফেলতে পারবেন।",
    aEn: "Never. It is strictly your private shop ledger. Buy costs and margins stay locked behind your Owner PIN, and you can export JSON/CSV or wipe everything in one tap.",
  },
  {
    qBn: "কর্মচারী যদি ভুল বা ইচ্ছাকৃত স্টক বদলায়, কীভাবে ধরব?",
    qEn: "How does it protect against staff mistakes or shrinkage?",
    aBn: "প্রতিটি লেনদেন স্থায়ী লগে থাকে — কিছুই গোপনে মুছা যায় না। এছাড়া ব্লাইন্ড স্পট-চেক মোডে কর্মচারী সিস্টেমের সংখ্যা না দেখেই তাকে গুনে হিসাব দেবে, গরমিল হলে শুধু মালিক ভল্টে দেখাবে।",
    aEn: "The ledger is strictly append-only (undos write reversal rows), staff actions log who spoke when, and Blind Spot-Check hides expected quantities while alerting the Owner Vault on mismatches.",
  },
];

export default function ShowcasePage() {
  const { lang, setLang, shop, items, balances, parties, events, locations } = useShop();
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const brief = useMemo(() => {
    const locMap = new Map(locations.map((l) => [l.id, l.nameBn]));
    const rows = items.map((item) => {
      const itemBals = balances.filter((b) => b.itemId === item.id);
      const totalQty = itemBals.reduce((s, b) => s + b.onHandBaseQty, 0);
      const topLoc = itemBals.sort((a, b) => b.onHandBaseQty - a.onHandBaseQty)[0];
      return {
        item,
        totalQty,
        spot: topLoc ? locMap.get(topLoc.locationId) ?? "" : "",
      };
    });

    const lowItems = rows.filter((r) => r.totalQty <= r.item.reorderPoint);
    const totalBaki = parties
      .filter((p) => p.kind === "customer")
      .reduce((s, p) => s + p.bakiBalance, 0);
    const todaySales = events
      .filter((e) => !e.isReversed && (e.eventType === "sale" || e.eventType === "baki_sale"))
      .reduce((s, e) => s + (e.cashAmount ?? 0) + (e.bakiDelta ?? 0), 0);

    return { rows: rows.slice(0, 4), lowItems: lowItems.slice(0, 3), totalBaki, todaySales };
  }, [balances, events, items, locations, parties]);

  return (
    <div className="min-h-dvh bg-canvas text-ink-primary">
      {/* =====================================================================
          BAND 1 — LUMINOUS CERULEAN SKY HERO (Cora-inspired atmosphere + pure-white preview)
      ===================================================================== */}
      <section className="relative overflow-hidden">
        <img
          src={assetUrl("/art/sky-bg.jpg")}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover object-top select-none pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(12, 74, 126, 0.48) 0%, rgba(18, 102, 166, 0.22) 52%, rgba(243, 247, 250, 0.85) 88%, var(--bg-canvas) 100%)",
          }}
        />

        {/* Floating Transparent Top Bar */}
        <header className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 pt-5 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2.5 text-ink-on-accent">
            <span className="h-9 w-9 rounded-xl bg-surface text-voice flex items-center justify-center shadow-[var(--shadow-card)]">
              <Store className="h-5 w-5" strokeWidth={1.9} />
            </span>
            <span className="font-display text-lg font-semibold drop-shadow-[0_1px_6px_rgba(10,45,80,0.4)]">
              {lang === "bn" ? BRAND.bn : BRAND.en}
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLang(lang === "bn" ? "en" : "bn")}
              className="px-3.5 py-2 rounded-full sky-glass-pill text-ink-on-accent text-xs font-semibold hover:bg-white/30 interactive-surface"
            >
              {lang === "bn" ? "English" : "বাংলা"}
            </button>
            <Link
              href="/"
              className="px-4 py-2 rounded-full bg-surface text-ink-primary text-xs sm:text-sm font-semibold shadow-[var(--shadow-card)] hover:bg-elevated interactive-surface"
            >
              {lang === "bn" ? "কাউন্টার খুলুন" : "Open Counter"}
            </Link>
          </div>
        </header>

        {/* Centered Editorial Serif Hero */}
        <div className="relative z-10 max-w-3xl mx-auto px-4 sm:px-6 pt-12 pb-10 text-center space-y-4">
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-ink-on-accent leading-[1.15] drop-shadow-[0_2px_16px_rgba(10,45,80,0.35)]">
            {lang === "bn"
              ? "দোকানের হিসাব দিন কথায়। মাথা রাখুন নিশ্চিন্ত।"
              : "Give your shop a voice. Take back your peace."}
          </h1>
          <p className="text-base sm:text-lg text-ink-on-accent/95 max-w-xl mx-auto leading-relaxed drop-shadow-[0_1px_8px_rgba(10,45,80,0.35)]">
            {lang === "bn"
              ? "কোনো বারকোড বা জটিল মেনু নয় — বাংলায় কথা বললেই দোকানের সব তাকের স্টক, বিক্রি ও বাকি খাতা সাজানো থাকবে।"
              : "No barcodes, no dense ERP forms — speak naturally in Bangla or English and keep every shelf, sale, and baki ledger in sync."}
          </p>
          <div className="pt-2 flex items-center justify-center gap-3 flex-wrap">
            <Link
              href="/"
              className="px-6 py-3 rounded-full bg-surface text-ink-primary text-sm font-bold shadow-[var(--shadow-float)] hover:bg-elevated inline-flex items-center gap-2 interactive-surface"
            >
              {lang === "bn" ? "এখনই কাউন্টার চালু করুন" : "Launch live counter"}
              <ArrowRight className="h-4 w-4 text-voice" strokeWidth={2.2} />
            </Link>
            <Link
              href="/onboarding"
              className="px-5 py-3 rounded-full sky-glass-pill text-ink-on-accent text-sm font-semibold hover:bg-white/30 interactive-surface"
            >
              {lang === "bn" ? "৩০ সেকেন্ডে নিজের দোকান" : "30-sec fresh setup"}
            </Link>
          </div>
        </div>

        {/* Frosted Sky-Framed Live Product Table Preview */}
        <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 pb-14">
          <div className="rounded-[26px] p-2.5 sm:p-3 sky-glass-frame shadow-[var(--shadow-sheet)]">
            <div className="rounded-2xl bg-surface border border-border-subtle overflow-hidden">
              {/* Mini Voice Bar inside Preview */}
              <div className="px-4 sm:px-5 py-3.5 bg-elevated border-b border-border-subtle flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="h-9 w-9 rounded-full bg-voice text-ink-on-accent flex items-center justify-center shrink-0">
                    <Mic className="h-4 w-4" strokeWidth={2} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-ink-primary truncate">
                      {lang === "bn"
                        ? "“২টা লাক্স আর রহিম ভাইকে ৩ কেজি মিনিকেট বাকি দিলাম”"
                        : "“Sold 2 Lux and 3 kg Miniket baki to Rahim Bhai”"}
                    </p>
                    <p className="text-xs text-ink-muted">
                      {lang === "bn"
                        ? `${shop?.nameBn ?? "আমার দোকান"} · লাইভ টেবিল প্রিভিউ`
                        : `${shop?.name ?? "Amar Dokan"} · live table preview`}
                    </p>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full bg-ok-soft text-ok text-xs font-semibold">
                  {lang === "bn" ? "অটো আপডেট + ১০ সে. বাতিল" : "Auto-updated + 10s Undo"}
                </span>
              </div>

              {/* Real Live Table Snapshot */}
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-border-subtle text-xs text-ink-muted bg-surface">
                      <th className="py-2.5 px-4 font-semibold">{lang === "bn" ? "মাল" : "Item"}</th>
                      <th className="py-2.5 px-3 font-semibold">{lang === "bn" ? "তাক / অবস্থান" : "Shelf / Spot"}</th>
                      <th className="py-2.5 px-3 text-right font-semibold">{lang === "bn" ? "দর" : "Price"}</th>
                      <th className="py-2.5 px-4 text-right font-semibold">{lang === "bn" ? "স্টক" : "Stock"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle text-sm">
                    {brief.rows.map(({ item, totalQty, spot }) => (
                      <tr key={item.id}>
                        <td className="py-3 px-4 font-bold text-ink-primary">
                          {lang === "bn" ? item.canonicalNameBn : item.canonicalName}
                        </td>
                        <td className="py-3 px-3">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rail text-xs font-medium text-ink-secondary">
                            <MapPin className="h-3 w-3 text-voice" strokeWidth={1.75} />
                            {spot || (lang === "bn" ? "তাক" : "Shelf")}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right font-semibold text-ink-secondary tabular-nums">
                          {formatBdt(item.sellPrice, lang)}
                        </td>
                        <td className="py-3 px-4 text-right font-bold tabular-nums">
                          <span
                            className={
                              totalQty <= item.reorderPoint
                                ? "px-2 py-0.5 rounded-md bg-warn-soft text-warn-ink"
                                : "text-ink-primary"
                            }
                          >
                            {formatQty(totalQty, item.baseUom, lang)}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          BAND 2 — DAYLIGHT CLOUD STRIP: 13 REAL BANGLADESH SHOP ARCHETYPES
      ===================================================================== */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-5">
        <div className="text-center space-y-1.5">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-ink-primary">
            {lang === "bn"
              ? "বাংলাদেশের যেকোনো দোকানের জন্য একটাই সহজ নিয়ম"
              : "One simple system built for every Bangladeshi shop"}
          </h2>
          <p className="text-sm text-ink-muted">
            {lang === "bn"
              ? "মুদির খোলা ওজন, হার্ডওয়্যারের ছোট স্ক্রু, ফার্মেসির মেয়াদ বা পাইকারি গুদাম — সব এক টেবিলে।"
              : "Loose grocery weights, tiny unbarcoded hardware bins, pharmacy expiry lots, and wholesale godowns in one table."}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
          {SHOP_ARCHETYPES.slice(0, 8).map((arch) => (
            <div
              key={arch.id}
              className="rounded-2xl bg-surface border border-border-subtle p-3.5 shadow-[var(--shadow-card)] space-y-1"
            >
              <p className="text-sm font-bold text-ink-primary">
                {lang === "bn" ? arch.nameBn : arch.nameEn}
              </p>
              <p className="text-xs text-ink-muted leading-snug">
                {lang === "bn" ? arch.taglineBn : arch.taglineEn}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* =====================================================================
          BAND 3 — SERENE SKY FEATURE PAIR (2 crisp floating cards over deep azure)
      ===================================================================== */}
      <section
        className="relative py-16 px-4 sm:px-6"
        style={{
          background:
            "linear-gradient(180deg, var(--bg-canvas) 0%, #1C7BC0 14%, #1471B4 82%, #1C81C5 100%)",
        }}
      >
        <div className="max-w-5xl mx-auto space-y-14">
          {/* Feature 1: Smart Voice + Clarify Guardrail */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
            <div className="md:col-span-5 space-y-3 text-ink-on-accent">
              <h2 className="font-display text-2xl sm:text-3xl font-semibold leading-snug">
                {lang === "bn"
                  ? "কথা অস্পষ্ট হলে চুপচাপ ভুল করে না"
                  : "Clarifies ambiguity before touching stock"}
              </h2>
              <p className="text-sm sm:text-base text-ink-on-accent/90 leading-relaxed">
                {lang === "bn"
                  ? "আপনি যদি শুধু “রূপচাঁদা তেল ১টা বিক্রি” বলেন, তখন ১ লিটার নাকি ২ লিটার — ২টা পরিষ্কার অপশন দেখাবে। একবার বেছে নিলেই আপনার দোকানের ডাকনাম মনে রাখবে।"
                  : "Say “Sold 1 Rupchanda oil” and it shows clean 1L vs 2L chips rather than guessing. Clear sales save immediately with a 10-second Undo pill."}
              </p>
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full sky-glass-pill text-xs font-semibold text-ink-on-accent hover:bg-white/30 interactive-surface"
              >
                {lang === "bn" ? "লাইভ টেস্ট করুন" : "Try it live"}
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
              </Link>
            </div>

            <div className="md:col-span-7">
              <div className="rounded-2xl bg-surface border border-white/80 p-5 shadow-[var(--shadow-sheet)] space-y-3.5">
                <p className="text-sm font-bold text-ink-primary">
                  {lang === "bn"
                    ? "রূপচাঁদা সয়াবিন ১ লিটার নাকি ২ লিটার — কোনটা হবে?"
                    : "Rupchanda Oil 1L or 2L — which one?"}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="rounded-xl bg-voice-soft border border-voice-border p-3 space-y-0.5">
                    <p className="text-sm font-bold text-ink-primary">
                      {lang === "bn" ? "রূপচাঁদা সয়াবিন ১ লিটার" : "Rupchanda Oil 1L"}
                    </p>
                    <p className="text-xs text-ink-muted tabular-nums">
                      {lang === "bn" ? "তেল ও চালের কোনা · ৳১৭৫" : "Oil Corner · ৳175"}
                    </p>
                  </div>
                  <div className="rounded-xl bg-elevated border border-border-subtle p-3 space-y-0.5">
                    <p className="text-sm font-bold text-ink-primary">
                      {lang === "bn" ? "রূপচাঁদা সয়াবিন ২ লিটার" : "Rupchanda Oil 2L"}
                    </p>
                    <p className="text-xs text-ink-muted tabular-nums">
                      {lang === "bn" ? "তেল ও চালের কোনা · ৳৩৪৫" : "Oil Corner · ৳345"}
                    </p>
                  </div>
                </div>
                <div className="rounded-xl bg-earth text-ink-on-accent px-3.5 py-2.5 flex items-center justify-between text-xs">
                  <span>{lang === "bn" ? "নিশ্চিত বিক্রি অটো-সেভ হয় — ১০ সে. সুযোগ:" : "Clear sales save fast — 10s safety:"}</span>
                  <span className="px-2.5 py-1 rounded-full bg-danger font-bold inline-flex items-center gap-1">
                    <RotateCcw className="h-3 w-3" strokeWidth={2.2} />
                    {lang === "bn" ? "বাতিল" : "Undo"}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Feature 2: Rare High-ROI Photo Drafts */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
            <div className="md:col-span-7 order-2 md:order-1">
              <div className="rounded-2xl bg-surface border border-white/80 p-5 shadow-[var(--shadow-sheet)] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-sm font-bold text-ink-primary">
                    <Camera className="h-4 w-4 text-voice" strokeWidth={2} />
                    {lang === "bn" ? "চালান খসড়া যাচাই" : "Supplier Challan Draft"}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-warn-soft text-warn-ink text-xs font-semibold">
                    {lang === "bn" ? "হলুদ সংখ্যা যাচাই করুন" : "Verify amber digits"}
                  </span>
                </div>
                <div className="space-y-2 text-xs">
                  <div className="rounded-xl bg-elevated border border-border-subtle px-3 py-2.5 flex items-center justify-between">
                    <span className="font-semibold text-ink-primary">
                      {lang === "bn" ? "লাক্স সাবান (১০০ গ্রাম)" : "Lux Soap (100g)"}
                    </span>
                    <span className="font-bold tabular-nums text-ink-primary">
                      {lang === "bn" ? "১০ টা · ৳৫২" : "10 pcs · ৳52"}
                    </span>
                  </div>
                  <div className="rounded-xl bg-warn-soft border border-warn-border px-3 py-2.5 flex items-center justify-between">
                    <span className="font-semibold text-warn-ink">
                      {lang === "bn" ? "খোলা চিনি (অস্পষ্ট লেখা)" : "Loose Sugar (handwritten)"}
                    </span>
                    <span className="font-bold tabular-nums text-warn-ink">
                      {lang === "bn" ? "১৫ কেজি? · ৳১১৮" : "15 kg? · ৳118"}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="md:col-span-5 order-1 md:order-2 space-y-3 text-ink-on-accent">
              <h2 className="font-display text-2xl sm:text-3xl font-semibold leading-snug">
                {lang === "bn"
                  ? "৯৫% কাজ কথায়, বাকি ৫% দরকারমতো ছবিতে"
                  : "95% voice, occasional photos only when voice isn't enough"}
              </h2>
              <p className="text-sm sm:text-base text-ink-on-accent/90 leading-relaxed">
                {lang === "bn"
                  ? "হাতের লেখা পাইকারি চালান, ওষুধের মেয়াদ বা ছোট অচেনা স্ক্রুর ছবি তুলুন। ছবি ১৫০ কেবির নিচে কম্প্রেস হয়ে খসড়া তৈরি করবে — আপনি দেখে ঠিক আছে চাপলেই সেভ হবে।"
                  : "Snap handwritten supplier memos, medicine expiry boxes, or loose mystery screws. Compressed under 150 KB, always drafted for your 1-tap approval."}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          BAND 4 — SUNLIT GOLDEN BENGAL FIELDS: TODAY'S BRIEF + SECURITY + PRICING
      ===================================================================== */}
      <section className="relative overflow-hidden">
        <img
          src={assetUrl("/art/fields-bg.jpg")}
          alt=""
          aria-hidden="true"
          loading="lazy"
          className="absolute inset-0 w-full h-full object-cover object-top select-none pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(28, 129, 197, 0.35) 0%, rgba(160, 108, 28, 0.18) 38%, rgba(44, 32, 16, 0.72) 82%, var(--earth-deep) 100%)",
          }}
        />

        <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 pt-16 pb-16 space-y-14">
          {/* Today's Live Shop Brief (real live data from active shop!) */}
          <div className="space-y-6">
            <div className="text-center space-y-2">
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-ink-on-accent drop-shadow-[0_2px_12px_rgba(25,18,8,0.45)]">
                {lang === "bn" ? "আজকের দোকান ব্রিফ" : "Today's Shop Brief"}
              </h2>
              <p className="text-sm sm:text-base text-ink-on-accent/95 drop-shadow-[0_1px_6px_rgba(25,18,8,0.45)]">
                {lang === "bn"
                  ? "বিক্রি, বাকি আদায় আর শেষ হয়ে আসা মাল — এক শান্ত কার্ডে।"
                  : "Live sales, baki dues, and low stock gathered in one calm view."}
              </p>
            </div>

            <div className="max-w-xl mx-auto rounded-2xl bg-surface border border-white/85 p-5 shadow-[var(--shadow-sheet)] space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-elevated border border-border-subtle p-3.5">
                  <p className="text-xs text-ink-muted">{lang === "bn" ? "আজকের বিক্রি" : "Today's sales"}</p>
                  <p className="text-xl font-bold text-ink-primary tabular-nums mt-0.5">
                    {formatBdt(brief.todaySales, lang)}
                  </p>
                </div>
                <div className="rounded-xl bg-warn-soft border border-warn-border p-3.5">
                  <p className="text-xs text-warn-ink flex items-center gap-1">
                    <BookOpen className="h-3.5 w-3.5" strokeWidth={1.8} />
                    {lang === "bn" ? "মোট বাকি পাওনা" : "Total baki due"}
                  </p>
                  <p className="text-xl font-bold text-ink-primary tabular-nums mt-0.5">
                    {formatBdt(brief.totalBaki, lang)}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold text-ink-secondary flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5 text-warn" strokeWidth={2} />
                  {lang === "bn" ? "অর্ডার করা দরকার" : "Running low — ready to reorder"}
                </p>
                <div className="divide-y divide-border-subtle rounded-xl border border-border-subtle overflow-hidden">
                  {brief.lowItems.map(({ item, totalQty, spot }) => (
                    <div key={item.id} className="px-3.5 py-2.5 flex items-center justify-between text-sm bg-surface">
                      <span className="font-semibold text-ink-primary">
                        {lang === "bn" ? item.canonicalNameBn : item.canonicalName}{" "}
                        <span className="text-xs font-normal text-ink-muted">({spot})</span>
                      </span>
                      <span className="font-bold text-warn tabular-nums">
                        {formatQty(totalQty, item.baseUom, lang)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end">
                <Link
                  href="/khata"
                  className="text-xs font-bold text-voice hover:underline inline-flex items-center gap-1"
                >
                  {lang === "bn" ? "খাতা ও হোয়াটসঅ্যাপ অর্ডার খুলুন" : "Open Khata & WhatsApp orders"}
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
                </Link>
              </div>
            </div>
          </div>

          {/* Security & Private Khata Card */}
          <div className="max-w-2xl mx-auto rounded-2xl bg-surface/95 backdrop-blur-sm border border-white/80 p-5 sm:p-6 shadow-[var(--shadow-sheet)] space-y-4">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-5 w-5 text-ok shrink-0" strokeWidth={2} />
              <h3 className="font-display text-xl font-semibold text-ink-primary">
                {lang === "bn" ? "আপনার গোপনীয়তা ও নিয়ন্ত্রণ সবার আগে" : "Private khata, built for trust"}
              </h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-ink-secondary">
              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-elevated border border-border-subtle">
                <Lock className="h-4 w-4 text-voice shrink-0 mt-0.5" strokeWidth={1.9} />
                <p>
                  {lang === "bn"
                    ? "কেনা দাম, লাভ ও কর্মচারী অডিট ৪ সংখ্যার মালিক পিনে লুকানো থাকে।"
                    : "Buy costs, profit, and staff audit logs stay locked behind your Owner PIN."}
                </p>
              </div>
              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-elevated border border-border-subtle">
                <WifiOff className="h-4 w-4 text-voice shrink-0 mt-0.5" strokeWidth={1.9} />
                <p>
                  {lang === "bn"
                    ? "লোডশেডিং বা নেট না থাকলেও ফোনে হিসাব চলবে, নেট এলেই সিংক।"
                    : "Works offline during load shedding and syncs cleanly without duplicates."}
                </p>
              </div>
              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-elevated border border-border-subtle">
                <CloudOff className="h-4 w-4 text-voice shrink-0 mt-0.5" strokeWidth={1.9} />
                <p>
                  {lang === "bn"
                    ? "কোনো তৃতীয় পক্ষ বা ট্যাক্স সংস্থার সাথে স্বয়ংক্রিয় ডেটা শেয়ার নেই।"
                    : "Zero automatic sharing with tax agencies or external platforms."}
                </p>
              </div>
              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-elevated border border-border-subtle">
                <Download className="h-4 w-4 text-voice shrink-0 mt-0.5" strokeWidth={1.9} />
                <p>
                  {lang === "bn"
                    ? "যেকোনো সময় ১ ট্যাপে সম্পূর্ণ JSON/CSV ব্যাকআপ বা সব তথ্য মুছে ফেলুন।"
                    : "1-tap full JSON/CSV backup export or complete data wipe anytime."}
                </p>
              </div>
            </div>
          </div>

          {/* Honest Bangladesh Pricing (Twin Floating White Cards + Warm Earth Pill CTAs) */}
          <div className="space-y-6">
            <div className="text-center space-y-1.5">
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-ink-on-accent drop-shadow-[0_2px_12px_rgba(25,18,8,0.45)]">
                {lang === "bn" ? "সহজ ও সাশ্রয়ী প্ল্যান" : "Pick a simple plan"}
              </h2>
              <p className="text-sm text-ink-on-accent/90">
                {lang === "bn"
                  ? "বিকাশ বা নগদে মাসিক পেমেন্ট · কোনো আলাদা মেশিন বা সেটআপ ফি নেই"
                  : "Pay monthly via bKash/Nagad · zero hardware or setup fees"}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl mx-auto">
              {/* Plan 1: Micro Shop */}
              <div className="rounded-2xl bg-surface p-6 shadow-[var(--shadow-sheet)] flex flex-col justify-between space-y-5">
                <div className="space-y-3">
                  <div>
                    <p className="text-sm font-bold text-ink-secondary">
                      {lang === "bn" ? "ছোট দোকান (মাইক্রো)" : "Micro Shop"}
                    </p>
                    <p className="mt-1 flex items-baseline gap-1">
                      <span className="font-display text-3xl font-semibold text-ink-primary tabular-nums">
                        {lang === "bn" ? "৳১৯৯" : "৳199"}
                      </span>
                      <span className="text-xs text-ink-muted">{lang === "bn" ? "/মাস" : "/month"}</span>
                    </p>
                  </div>
                  <ul className="space-y-2 text-xs sm:text-sm text-ink-secondary">
                    {(lang === "bn"
                      ? [
                          "দৈনিক ~৪০টি ভয়েস এন্ট্রি + ১০টি চালান ছবি/মাস",
                          "সম্পূর্ণ তাকভিত্তিক স্টক টেবিল ও অফলাইন মোড",
                          "বাকি খাতা ও ফ্রি হোয়াটসঅ্যাপ তাগাদা",
                          "১ ট্যাপ CSV/JSON ব্যাকআপ",
                        ]
                      : [
                          "~40 voice updates/day + 10 challan photos/mo",
                          "Full shelf-mapped inventory table & offline queue",
                          "Baki khata & free wa.me reminders",
                          "1-tap CSV/JSON backup & export",
                        ]
                    ).map((line) => (
                      <li key={line} className="flex items-start gap-2">
                        <Check className="h-4 w-4 text-ok shrink-0 mt-0.5" strokeWidth={2.2} />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  href="/onboarding"
                  className="w-full py-2.5 rounded-full bg-earth hover:bg-earth-hover text-ink-on-accent text-center text-sm font-semibold interactive-surface"
                >
                  {lang === "bn" ? "ফ্রি শুরু করুন" : "Start free"}
                </Link>
              </div>

              {/* Plan 2: Active Multi-Staff Shop */}
              <div className="rounded-2xl bg-surface p-6 shadow-[var(--shadow-sheet)] ring-2 ring-voice flex flex-col justify-between space-y-5">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-voice">
                        {lang === "bn" ? "সক্রিয় দোকান (অ্যাক্টিভ)" : "Active Shop"}
                      </p>
                      <p className="mt-1 flex items-baseline gap-1">
                        <span className="font-display text-3xl font-semibold text-ink-primary tabular-nums">
                          {lang === "bn" ? "৳৪৯৯" : "৳499"}
                        </span>
                        <span className="text-xs text-ink-muted">{lang === "bn" ? "/মাস" : "/month"}</span>
                      </p>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-voice-soft text-voice text-[11px] font-bold">
                      {lang === "bn" ? "সবচেয়ে জনপ্রিয়" : "Recommended"}
                    </span>
                  </div>
                  <ul className="space-y-2 text-xs sm:text-sm text-ink-secondary">
                    {(lang === "bn"
                      ? [
                          "দৈনিক ~১২০+ ভয়েস এন্ট্রি + ৪০টি ছবি/মাস",
                          "আনলিমিটেড কর্মচারী (কোনো বাড়তি সিট ফি নেই)",
                          "মালিক পিন ভল্ট, লাভ হিসাব ও ব্লাইন্ড স্পট-চেক",
                          "গুদাম-টু-তাক ট্রান্সফার ও আঞ্চলিক ভয়েস ফ্যালব্যাক",
                        ]
                      : [
                          "~120+ voice updates/day + 40 challan/label photos/mo",
                          "Seat-inclusive multi-staff access (no per-staff tax)",
                          "Owner-PIN Vault, margins & blind spot-checks",
                          "Godown-to-shelf transfers & dialect rescue",
                        ]
                    ).map((line) => (
                      <li key={line} className="flex items-start gap-2">
                        <Check className="h-4 w-4 text-voice shrink-0 mt-0.5" strokeWidth={2.2} />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  href="/"
                  className="w-full py-2.5 rounded-full bg-voice hover:bg-voice-hover text-ink-on-accent text-center text-sm font-semibold interactive-surface"
                >
                  {lang === "bn" ? "কাউন্টার চালু করুন" : "Open live counter"}
                </Link>
              </div>
            </div>
          </div>

          {/* FAQ Accordion over Warm Earth Transition */}
          <div className="max-w-2xl mx-auto space-y-4 pt-4">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-ink-on-accent text-center">
              {lang === "bn" ? "সাধারণ কিছু প্রশ্ন" : "Frequently asked questions"}
            </h2>
            <div className="space-y-2">
              {FAQS.map((item, idx) => {
                const open = openFaq === idx;
                return (
                  <div
                    key={item.qEn}
                    className="rounded-xl bg-earth/90 border border-white/15 overflow-hidden"
                  >
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => setOpenFaq(open ? null : idx)}
                      className="w-full px-4 py-3.5 text-left flex items-center justify-between gap-3 text-sm font-semibold text-ink-on-accent hover:bg-white/5 interactive-surface"
                    >
                      <span>{lang === "bn" ? item.qBn : item.qEn}</span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-ink-on-accent/70 transition-transform duration-150 ${
                          open ? "rotate-180" : ""
                        }`}
                        strokeWidth={2}
                      />
                    </button>
                    {open && (
                      <div className="px-4 pb-4 text-xs sm:text-sm text-ink-on-accent/85 leading-relaxed border-t border-white/10 pt-3">
                        {lang === "bn" ? item.aBn : item.aEn}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          BAND 5 — DEEP WARM EARTH FOOTER CARD (Cora closing signature)
      ===================================================================== */}
      <footer className="bg-earth px-4 sm:px-6 py-10">
        <div className="max-w-4xl mx-auto rounded-2xl bg-earth-hover/70 border border-white/12 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-ink-on-accent">
              <Store className="h-5 w-5 text-voice-border" strokeWidth={1.8} />
              <span className="font-display text-lg font-semibold">
                {lang === "bn" ? BRAND.bn : BRAND.en}
              </span>
            </div>
            <p className="font-display text-2xl text-ink-on-accent">
              {lang === "bn"
                ? "খাতা-কলমের ঝামেলা ছাড়ুন, কথায় দোকান চালান।"
                : "Free yourself from messy stock notebooks."}
            </p>
            <p className="text-xs text-ink-on-accent/70">
              {lang === "bn"
                ? "বাংলাদেশের দোকানদারদের জন্য তৈরি অফলাইন-ফার্স্ট ভয়েস ইনভেন্টরি।"
                : "Offline-first voice inventory built for Bangladeshi shopkeepers."}
            </p>
          </div>

          <div className="flex flex-col sm:items-end gap-3 shrink-0">
            <Link
              href="/"
              className="px-5 py-2.5 rounded-full bg-surface text-ink-primary text-sm font-bold hover:bg-elevated inline-flex items-center justify-center gap-1.5 interactive-surface"
            >
              {lang === "bn" ? "কাউন্টার খুলুন" : "Open Counter"}
              <ArrowRight className="h-4 w-4 text-voice" strokeWidth={2.2} />
            </Link>
            <div className="flex items-center gap-4 text-xs text-ink-on-accent/75">
              <Link href="/map" className="hover:text-ink-on-accent">
                {lang === "bn" ? "স্টক তালিকা" : "Inventory"}
              </Link>
              <Link href="/khata" className="hover:text-ink-on-accent">
                {lang === "bn" ? "বাকি ও খাতা" : "Khata"}
              </Link>
              <Link href="/vault" className="hover:text-ink-on-accent">
                {lang === "bn" ? "মালিক ভল্ট" : "Vault"}
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
