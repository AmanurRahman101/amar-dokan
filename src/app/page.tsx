"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRightLeft,
  BookOpen,
  CheckCircle2,
  Mic,
  RotateCcw,
} from "lucide-react";
import { useShop } from "@/components/providers/ShopProvider";
import { LivingVoiceDock } from "@/components/voice/LivingVoiceDock";
import {
  PendingDraftsStack,
  SpatialQueryBanner,
  StickyUndoBanner,
} from "@/components/voice/GuardrailCards";
import { InventoryTable } from "@/components/map/InventoryTable";
import { assetUrl } from "@/lib/assets";
import { formatBdt, formatNumber, formatQty, formatTimeAgo } from "@/lib/i18n/strings";

const EVENT_LABELS: Record<string, { bn: string; en: string }> = {
  sale: { bn: "বিক্রি", en: "Sale" },
  baki_sale: { bn: "বাকি", en: "Baki" },
  baki_pay: { bn: "জমা", en: "Paid" },
  setup_add: { bn: "যোগ", en: "Added" },
  restock: { bn: "স্টক", en: "Restock" },
  transfer: { bn: "সরানো", en: "Moved" },
  return_in: { bn: "ফেরত", en: "Return" },
  damage: { bn: "নষ্ট", en: "Damage" },
  override: { bn: "সংশোধন", en: "Edited" },
  spot_check: { bn: "চেক", en: "Check" },
  undo: { bn: "বাতিল", en: "Undo" },
};

export default function CounterPage() {
  const { lang, shop, items, balances, parties, events, undoEventById } = useShop();
  const [mobilePanel, setMobilePanel] = useState<"inventory" | "activity">("inventory");

  const stats = useMemo(() => {
    let lowCount = 0;
    for (const item of items) {
      const total = balances
        .filter((b) => b.itemId === item.id)
        .reduce((s, b) => s + b.onHandBaseQty, 0);
      if (total <= item.reorderPoint) lowCount++;
    }
    const totalBaki = parties
      .filter((p) => p.kind === "customer")
      .reduce((s, p) => s + p.bakiBalance, 0);

    const todaySales = events
      .filter((e) => !e.isReversed && (e.eventType === "sale" || e.eventType === "baki_sale"))
      .reduce((s, e) => s + (e.cashAmount ?? 0) + (e.bakiDelta ?? 0), 0);

    return { lowCount, totalBaki, todaySales };
  }, [balances, events, items, parties]);

  const activityFeed = (
    <section aria-label="Recent shop activity" className="space-y-2">
      <div className="flex items-center justify-between px-0.5">
        <h2 className="text-sm font-bold text-ink-primary">
          {lang === "bn" ? "আজকের লেনদেন" : "Today's ledger"}
        </h2>
        <span className="text-xs text-ink-muted tabular-nums">
          {formatNumber(events.length, lang)} {lang === "bn" ? "এন্ট্রি" : "entries"}
        </span>
      </div>

      <div className="rounded-2xl bg-surface border border-border-subtle shadow-[var(--shadow-card)] divide-y divide-border-subtle overflow-hidden">
        {events.length === 0 ? (
          <div className="p-6 text-center space-y-1.5">
            <Mic className="h-6 w-6 text-voice mx-auto" strokeWidth={1.75} />
            <p className="text-sm font-semibold">
              {lang === "bn" ? "কথা বললেই এখানে হিসাব উঠবে" : "Speak once to log your first entry"}
            </p>
          </div>
        ) : (
          events.slice(0, 8).map((ev) => {
            const label = EVENT_LABELS[ev.eventType]?.[lang] ?? ev.eventType;
            const isUndo = ev.eventType === "undo";
            const isTransfer = ev.eventType === "transfer";
            const isPositive = ev.eventType === "restock" || ev.eventType === "setup_add" || ev.eventType === "baki_pay";
            const canUndo = !ev.isReversed && !isUndo;

            return (
              <div
                key={ev.eventId}
                className={`px-3.5 py-2.5 flex items-center justify-between gap-2.5 ${
                  ev.isReversed ? "opacity-50" : ""
                }`}
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={`shrink-0 px-1.5 py-0.5 rounded text-[11px] font-semibold ${
                        ev.eventType === "baki_sale"
                          ? "bg-warn-soft text-warn-ink"
                          : isUndo || ev.eventType === "damage"
                          ? "bg-danger-soft text-danger-ink"
                          : isTransfer
                          ? "bg-rail text-ink-secondary"
                          : isPositive
                          ? "bg-ok-soft text-ok"
                          : "bg-voice-soft text-voice"
                      }`}
                    >
                      {label}
                    </span>
                    <p className={`text-sm font-semibold truncate ${ev.isReversed ? "line-through" : ""}`}>
                      {ev.itemNameSnapshot || ev.partyNameSnapshot}
                    </p>
                  </div>

                  <p className="text-[11px] text-ink-muted truncate flex items-center gap-1">
                    {isTransfer && <ArrowRightLeft className="h-3 w-3 shrink-0" strokeWidth={1.75} />}
                    <span>{ev.locationNameSnapshot || ev.partyNameSnapshot}</span>
                    <span>•</span>
                    <span>{formatTimeAgo(ev.createdAt, lang)}</span>
                    {!ev.synced && (
                      <span className="text-warn font-semibold">
                        ({lang === "bn" ? "অফলাইন" : "Queued"})
                      </span>
                    )}
                  </p>
                </div>

                <div className="text-right shrink-0 flex items-center gap-2.5">
                  <div>
                    {ev.baseQtyDelta !== 0 && !isTransfer && (
                      <p
                        className={`text-xs font-bold tabular-nums ${
                          ev.baseQtyDelta < 0 ? "text-danger" : "text-ok"
                        }`}
                      >
                        {ev.baseQtyDelta > 0 ? "+" : ""}
                        {formatQty(ev.baseQtyDelta, ev.txUom, lang)}
                      </p>
                    )}
                    {((ev.cashAmount ?? 0) > 0 || (ev.bakiDelta ?? 0) > 0) && (
                      <p className="text-xs font-semibold text-ink-secondary tabular-nums">
                        {formatBdt(Math.max(ev.cashAmount ?? 0, ev.bakiDelta ?? 0), lang)}
                      </p>
                    )}
                  </div>

                  {canUndo ? (
                    <button
                      type="button"
                      onClick={() => undoEventById(ev.eventId)}
                      aria-label={lang === "bn" ? "বাতিল করুন" : "Undo"}
                      className="p-1.5 rounded-lg text-ink-muted hover:text-danger hover:bg-danger-soft interactive-surface"
                    >
                      <RotateCcw className="h-3.5 w-3.5" strokeWidth={2} />
                    </button>
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5 text-ink-muted shrink-0" strokeWidth={1.75} />
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );

  return (
    <div className="relative">
      {/* Cora-inspired Luminous Morning Sky Crown — airy beauty above, crisp white paper below */}
      <div className="relative overflow-hidden">
        <img
          src={assetUrl("/art/sky-bg.jpg")}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover object-top select-none pointer-events-none"
        />
        {/* Readability scrim: deep serene cerulean top -> soft daylight canvas mist at bottom */}
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(13, 74, 125, 0.56) 0%, rgba(18, 102, 166, 0.32) 58%, rgba(243, 247, 250, 0.92) 90%, var(--bg-canvas) 100%)",
          }}
        />

        <div className="relative z-10 px-4 sm:px-6 pt-5 pb-9 lg:pt-6 lg:pb-10 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-1 max-w-xl">
            <h1 className="font-display text-2xl sm:text-[28px] font-semibold text-ink-on-accent leading-tight drop-shadow-[0_1px_10px_rgba(10,45,80,0.35)]">
              {lang === "bn"
                ? "কথা বলুন, দোকানের হিসাব থাকুক নিশ্চিন্তে।"
                : "Speak once. Keep your whole shop clear."}
            </h1>
            <p className="text-sm text-ink-on-accent/95 drop-shadow-[0_1px_6px_rgba(10,45,80,0.35)]">
              {lang === "bn"
                ? `${shop?.nameBn ?? "আমার দোকান"} · প্রতিটি বিক্রি ও তাকের হিসাব লাইভ আপডেট হচ্ছে`
                : `${shop?.name ?? "Amar Dokan"} · live voice updates across every shelf and baki ledger`}
            </p>
          </div>

          {/* Crisp Floating Pure-White Counter Summary Pills (AAA legibility over sky) */}
          <div className="grid grid-cols-3 gap-2 sm:gap-2.5 lg:w-auto shrink-0">
            <div className="rounded-xl bg-surface/95 backdrop-blur-sm border border-white/80 px-3.5 py-2 shadow-[var(--shadow-card)]">
              <p className="text-[11px] font-medium text-ink-muted">
                {lang === "bn" ? "আজ বিক্রি" : "Today sales"}
              </p>
              <p className="text-sm sm:text-base font-bold text-ink-primary tabular-nums mt-0.5">
                {formatBdt(stats.todaySales, lang)}
              </p>
            </div>

            <Link
              href="/khata"
              className="rounded-xl bg-surface/95 backdrop-blur-sm border border-white/80 hover:border-voice px-3.5 py-2 shadow-[var(--shadow-card)] interactive-surface"
            >
              <p className="text-[11px] font-medium text-ink-muted flex items-center gap-1">
                <BookOpen className="h-3 w-3 text-voice shrink-0" strokeWidth={1.75} />
                {lang === "bn" ? "মোট বাকি" : "Total baki"}
              </p>
              <p className="text-sm sm:text-base font-bold text-ink-primary tabular-nums mt-0.5">
                {formatBdt(stats.totalBaki, lang)}
              </p>
            </Link>

            <Link
              href="/khata"
              className={`rounded-xl backdrop-blur-sm border px-3.5 py-2 shadow-[var(--shadow-card)] interactive-surface ${
                stats.lowCount > 0
                  ? "bg-warn-soft/95 border-warn-border"
                  : "bg-surface/95 border-white/80"
              }`}
            >
              <p className="text-[11px] font-medium text-warn-ink flex items-center gap-1">
                <AlertTriangle className="h-3 w-3 shrink-0" strokeWidth={2} />
                {lang === "bn" ? "কম স্টক" : "Low stock"}
              </p>
              <p className="text-sm sm:text-base font-bold text-ink-primary tabular-nums mt-0.5">
                {formatNumber(stats.lowCount, lang)} {lang === "bn" ? "টি" : "items"}
              </p>
            </Link>
          </div>
        </div>
      </div>

      {/* Main Utility Workspace — crisp floating white cards on calm daylight canvas */}
      <div className="relative z-10 -mt-4 px-4 sm:px-6 pb-6 lg:grid lg:grid-cols-12 lg:gap-6 items-start space-y-4 lg:space-y-0">
        {/* Left Column (4 cols): Living Voice Dock + Guardrails + Today's Ledger */}
        <div className="lg:col-span-4 space-y-3.5">
          <StickyUndoBanner />
          <SpatialQueryBanner />
          <PendingDraftsStack />
          <LivingVoiceDock />

          {/* Desktop shows Activity below Voice Dock */}
          <div className="hidden lg:block">{activityFeed}</div>

          {/* Mobile 2-tab switch directly below mic: Inventory Table vs Activity */}
          <div className="lg:hidden space-y-3">
            <div className="inline-flex rounded-xl bg-rail p-1 gap-1 w-full">
              <button
                type="button"
                onClick={() => setMobilePanel("inventory")}
                className={`flex-1 py-2 rounded-lg text-xs font-semibold interactive-surface ${
                  mobilePanel === "inventory"
                    ? "bg-surface text-ink-primary shadow-xs"
                    : "text-ink-muted"
                }`}
              >
                {lang === "bn"
                  ? `স্টক তালিকা (${formatNumber(items.length, lang)})`
                  : `Inventory (${items.length})`}
              </button>
              <button
                type="button"
                onClick={() => setMobilePanel("activity")}
                className={`flex-1 py-2 rounded-lg text-xs font-semibold interactive-surface ${
                  mobilePanel === "activity"
                    ? "bg-surface text-ink-primary shadow-xs"
                    : "text-ink-muted"
                }`}
              >
                {lang === "bn"
                  ? `আজকের লেনদেন (${formatNumber(events.length, lang)})`
                  : `Activity (${events.length})`}
              </button>
            </div>

            {mobilePanel === "inventory" ? <InventoryTable compact /> : activityFeed}
          </div>
        </div>

        {/* Right Column (8 cols): Scannable Live Inventory Table */}
        <div className="hidden lg:block lg:col-span-8">
          <InventoryTable compact />
        </div>
      </div>
    </div>
  );
}
