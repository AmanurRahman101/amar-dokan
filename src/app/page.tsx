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
  const { lang, items, balances, parties, events, undoEventById } = useShop();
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

      <div className="rounded-2xl bg-surface border border-border-subtle divide-y divide-border-subtle overflow-hidden">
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
                          ev.baseQtyDelta < 0 ? "text-danger" : "text-voice"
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
    <div className="p-4 sm:p-6 lg:grid lg:grid-cols-12 lg:gap-6 items-start space-y-4 lg:space-y-0">
      {/* Left Column (4 cols on Desktop): Compact Metrics + Living Voice Dock + Guardrails + Recent Feed */}
      <div className="lg:col-span-4 space-y-3.5">
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl bg-surface border border-border-subtle px-3 py-2">
            <p className="text-[11px] text-ink-muted">{lang === "bn" ? "আজ বিক্রি" : "Sales"}</p>
            <p className="text-sm font-bold text-ink-primary tabular-nums mt-0.5">
              {formatBdt(stats.todaySales, lang)}
            </p>
          </div>
          <Link
            href="/khata"
            className="rounded-xl bg-surface border border-border-subtle hover:border-border-strong px-3 py-2 interactive-surface"
          >
            <p className="text-[11px] text-ink-muted flex items-center gap-1">
              <BookOpen className="h-3 w-3 text-voice" strokeWidth={1.75} />
              {lang === "bn" ? "মোট বাকি" : "Baki"}
            </p>
            <p className="text-sm font-bold text-ink-primary tabular-nums mt-0.5">
              {formatBdt(stats.totalBaki, lang)}
            </p>
          </Link>
          <Link
            href="/khata"
            className={`rounded-xl border px-3 py-2 interactive-surface ${
              stats.lowCount > 0
                ? "bg-warn-soft border-warn-border"
                : "bg-surface border-border-subtle"
            }`}
          >
            <p className="text-[11px] text-warn-ink flex items-center gap-1">
              <AlertTriangle className="h-3 w-3" strokeWidth={2} />
              {lang === "bn" ? "কম স্টক" : "Low stock"}
            </p>
            <p className="text-sm font-bold text-ink-primary tabular-nums mt-0.5">
              {formatNumber(stats.lowCount, lang)} {lang === "bn" ? "টি" : "items"}
            </p>
          </Link>
        </div>

        <StickyUndoBanner />
        <SpatialQueryBanner />
        <PendingDraftsStack />
        <LivingVoiceDock />

        {/* Desktop always shows Recent Activity below Voice Dock */}
        <div className="hidden lg:block">{activityFeed}</div>

        {/* Mobile clean 2-tab switch directly below mic: Inventory Table vs Activity */}
        <div className="lg:hidden space-y-3">
          <div className="inline-flex rounded-xl bg-rail p-1 gap-1 w-full">
            <button
              type="button"
              onClick={() => setMobilePanel("inventory")}
              className={`flex-1 py-2 rounded-lg text-xs font-semibold interactive-surface ${
                mobilePanel === "inventory" ? "bg-surface text-ink-primary shadow-xs" : "text-ink-muted"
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
                mobilePanel === "activity" ? "bg-surface text-ink-primary shadow-xs" : "text-ink-muted"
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

      {/* Right Column (8 cols on Desktop): Live Scannable Inventory Table */}
      <div className="hidden lg:block lg:col-span-8">
        <InventoryTable compact />
      </div>
    </div>
  );
}
