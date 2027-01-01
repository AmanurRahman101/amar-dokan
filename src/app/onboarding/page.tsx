"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Mic } from "lucide-react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { useShop } from "@/components/providers/ShopProvider";
import { BRAND } from "@/lib/i18n/strings";
import { SHOP_ARCHETYPES } from "@/lib/db/presets";
import type { ShopArchetypeId } from "@/lib/types";

export default function OnboardingPage() {
  const router = useRouter();
  const { lang, setLang, createNewShop, switchDemoPreset, processUtterance } = useShop();

  const [step, setStep] = useState<1 | 2>(1);
  const [selectedType, setSelectedType] = useState<ShopArchetypeId>("mudir_dokan");
  const [shopName, setShopName] = useState("");
  const [ownerPin, setOwnerPin] = useState("1234");
  const [busy, setBusy] = useState(false);

  const activePreset = SHOP_ARCHETYPES.find((p) => p.id === selectedType) ?? SHOP_ARCHETYPES[0];

  const handleCreateFresh = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await createNewShop({
        name: shopName.trim() || activePreset.nameEn,
        nameBn: shopName.trim() || activePreset.nameBn,
        presetType: selectedType,
        ownerPin: ownerPin.trim() || "1234",
      });
      setStep(2);
    } finally {
      setBusy(false);
    }
  };

  const handleFirstWin = async () => {
    setBusy(true);
    try {
      const firstZone = activePreset.starterZones[0];
      const starterPrompt =
        lang === "bn"
          ? `${firstZone.nameBn}-এ ২০টা স্যাম্পল মাল রাখা আছে`
          : `Put 20 sample item on ${firstZone.nameEn}`;
      await processUtterance({ text: starterPrompt });
      router.push("/");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-dvh bg-canvas px-4 py-6 sm:py-10">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => router.push("/")}
              className="px-3 py-2 rounded-xl bg-surface border border-border-subtle text-sm font-medium text-ink-secondary hover:text-ink-primary inline-flex items-center gap-1.5 interactive-surface"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
              {lang === "bn" ? "ফিরে যান" : "Back"}
            </button>
            <div className="flex items-center gap-2">
              <BrandLogo size={28} />
              <span className="font-display text-base font-semibold text-ink-primary">
                {lang === "bn" ? BRAND.bn : BRAND.en}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setLang(lang === "bn" ? "en" : "bn")}
            className="px-3.5 py-2 rounded-full bg-rail text-xs font-semibold text-ink-primary"
          >
            {lang === "bn" ? "English" : "বাংলা"}
          </button>
        </div>

        {step === 1 ? (
          <div className="space-y-6">
            <div className="space-y-1.5">
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-ink-primary">
                {lang === "bn" ? "৩০ সেকেন্ডে আপনার দোকান সেটআপ করুন" : "Set up your shop in 30 seconds"}
              </h1>
              <p className="text-sm text-ink-muted">
                {lang === "bn"
                  ? "কোনো ফর্ম বা কোড লাগবে না — দোকানের ধরন বেছে নিলেই সঠিক তাক ও একক প্রস্তুত হয়ে যাবে (কোনো ভুয়া স্টক থাকবে না)।"
                  : "Zero SKU forms — pick your shop type to load its shelves & units with clean zero stock."}
              </p>
            </div>

            {/* Instant Demo Shortcut */}
            <div className="rounded-2xl bg-voice-soft border border-voice-border p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <BrandLogo size={28} className="shrink-0" />
                <p className="text-sm font-semibold text-ink-primary">
                  {lang === "bn" ? "আগে তৈরি ডেমো দোকান ঘুরে দেখতে চান?" : "Want to explore a live sample shop first?"}
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {(["mudir_dokan", "auto_parts", "hardware", "pharmacy"] as const).map((demoId) => {
                  const p = SHOP_ARCHETYPES.find((x) => x.id === demoId)!;
                  return (
                    <button
                      key={demoId}
                      type="button"
                      onClick={async () => {
                        await switchDemoPreset(demoId);
                        router.push("/");
                      }}
                      className="px-3 py-1.5 rounded-full bg-surface border border-voice-border text-xs font-semibold text-voice hover:bg-voice hover:text-ink-on-accent interactive-surface"
                    >
                      {lang === "bn" ? p.nameBn : p.nameEn}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 13 BD Shop Archetypes Grid */}
            <form onSubmit={handleCreateFresh} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {SHOP_ARCHETYPES.map((arch) => {
                  const active = selectedType === arch.id;
                  return (
                    <button
                      key={arch.id}
                      type="button"
                      onClick={() => setSelectedType(arch.id)}
                      className={`text-left p-3.5 rounded-2xl border interactive-surface space-y-1 ${
                        active
                          ? "bg-voice-soft border-voice"
                          : "bg-surface border-border-subtle hover:border-border-strong"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-bold text-ink-primary">
                          {lang === "bn" ? arch.nameBn : arch.nameEn}
                        </p>
                        {active && <Check className="h-4 w-4 text-voice shrink-0" strokeWidth={2.5} />}
                      </div>
                      <p className="text-xs text-ink-muted leading-snug">
                        {lang === "bn" ? arch.taglineBn : arch.taglineEn}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Shop Name + Owner PIN */}
              <div className="rounded-2xl bg-surface border border-border-subtle p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-ink-secondary mb-1">
                    {lang === "bn" ? "দোকানের নাম" : "Shop name"}
                  </label>
                  <input
                    type="text"
                    value={shopName}
                    onChange={(e) => setShopName(e.target.value)}
                    placeholder={lang === "bn" ? `যেমন: ${activePreset.nameBn}` : `e.g., My ${activePreset.nameEn}`}
                    className="w-full h-11 px-3.5 rounded-xl bg-elevated border border-border-subtle text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink-secondary mb-1">
                    {lang === "bn" ? "মালিক পিন (৪ সংখ্যা)" : "Owner PIN (4 digits)"}
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={ownerPin}
                    onChange={(e) => setOwnerPin(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl bg-elevated border border-border-subtle text-sm font-bold tabular-nums"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-4">
                <p className="text-xs text-ink-muted">
                  {lang === "bn" ? activePreset.killerPhotoHintBn : activePreset.killerPhotoHintEn}
                </p>
                <button
                  type="submit"
                  disabled={busy}
                  className="shrink-0 px-6 py-3 rounded-xl bg-voice hover:bg-voice-hover text-ink-on-accent text-sm font-semibold inline-flex items-center gap-2 interactive-surface"
                >
                  {lang === "bn" ? "দোকান তৈরি করুন" : "Create shop"}
                  <ArrowRight className="h-4 w-4" strokeWidth={2} />
                </button>
              </div>
            </form>
          </div>
        ) : (
          /* Step 2: 5-Second First Win */
          <div className="rounded-2xl bg-surface border border-border-subtle p-6 sm:p-8 space-y-5 text-center max-w-lg mx-auto">
            <span className="h-14 w-14 rounded-2xl bg-voice text-ink-on-accent flex items-center justify-center mx-auto shadow-[var(--shadow-dock)]">
              <Mic className="h-7 w-7" strokeWidth={2} />
            </span>
            <div className="space-y-2">
              <h2 className="text-xl font-bold text-ink-primary">
                {lang === "bn" ? "আপনার দোকানের তাক তৈরি!" : "Your shop shelves are ready!"}
              </h2>
              <p className="text-sm text-ink-muted leading-relaxed">
                {lang === "bn"
                  ? "এখন থেকেই নতুন কর্মচারীকে চেনানোর মতো বাংলায় বলুন — কোন তাকে কী আছে, আর কতগুলো আছে।"
                  : "Start walking around your shop and talking naturally — tell it what is where and how many."}
              </p>
            </div>

            <div className="flex flex-wrap justify-center gap-1.5">
              {activePreset.starterZones.map((z) => (
                <span key={z.nameEn} className="px-3 py-1 rounded-full bg-rail text-xs font-semibold text-ink-secondary">
                  {lang === "bn" ? z.nameBn : z.nameEn}
                </span>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
              <button
                type="button"
                disabled={busy}
                onClick={handleFirstWin}
                className="w-full sm:w-auto px-5 py-3 rounded-xl bg-voice hover:bg-voice-hover text-ink-on-accent text-sm font-semibold interactive-surface"
              >
                {lang === "bn" ? "প্রথম মাল যোগ করে শুরু করুন" : "Try 1 quick test entry"}
              </button>
              <button
                type="button"
                onClick={() => router.push("/")}
                className="w-full sm:w-auto px-5 py-3 rounded-xl bg-rail text-ink-primary text-sm font-semibold hover:bg-border-subtle interactive-surface"
              >
                {lang === "bn" ? "সরাসরি কাউন্টারে যান" : "Go straight to Counter"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
