"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronDown, RotateCcw } from "lucide-react";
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

export default function CounterPage() {
  const { lang, items, balances, parties, events, undoEventById } = useShop();
  const [lowOnly, setLowOnly] = useState(false);
  const [showLog, setShowLog] = useState(false);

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

  return (
    <div>
      {/* Calm Cerulean Sky Hero — ONE headline + ONE floating Voice Bar, generous air */}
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
              "linear-gradient(180deg, rgba(13, 74, 125, 0.50) 0%, rgba(18, 102, 166, 0.28) 62%, rgba(243, 247, 250, 0.92) 92%, var(--bg-canvas) 100%)",
          }}
        />

        <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 pt-8 pb-11 sm:pt-10 sm:pb-12 text-center space-y-5">
          <h1 className="font-display text-2xl sm:text-4xl font-semibold text-ink-on-accent leading-tight drop-shadow-[0_2px_12px_rgba(10,45,80,0.35)]">
            {lang === "bn"
              ? "কথা বলুন, দোকানের হিসাব থাকুক নিশ্চিন্তে।"
              : "Speak once. Keep your shop clear."}
          </h1>

          <LivingVoiceDock />
        </div>
      </section>

      {/* Single Calm Centered Workspace (Zero 2-column clutter!) */}
      <div className="relative z-10 -mt-3 max-w-4xl mx-auto px-4 sm:px-6 space-y-4">
        {/* Conditional Guardrails (only appear when active) */}
        <StickyUndoBanner />
        <SpatialQueryBanner />
        <PendingDraftsStack />

        {/* Quiet 1-Line Summary Strip (replaces 3 heavy cards + 7 filter pills + activity wall) */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs sm:text-sm text-ink-secondary tabular-nums">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span>
              {lang === "bn" ? "আজ বিক্রি" : "Sales"}{" "}
              <strong className="text-ink-primary">{formatBdt(stats.todaySales, lang)}</strong>
            </span>
            <Link href="/khata" className="hover:text-voice transition-colors">
              {lang === "bn" ? "বাকি" : "Baki"}{" "}
              <strong className="text-ink-primary">{formatBdt(stats.totalBaki, lang)}</strong>
            </Link>
            <button
              type="button"
              onClick={() => setLowOnly((v) => !v)}
              className={`font-semibold transition-colors ${
                lowOnly
                  ? "text-warn underline"
                  : stats.lowCount > 0
                  ? "text-warn-ink hover:underline"
                  : "text-ink-muted"
              }`}
            >
              {lang === "bn"
                ? `কম স্টক ${formatNumber(stats.lowCount, lang)}টি`
                : `${stats.lowCount} low stock`}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowLog((v) => !v)}
            aria-expanded={showLog}
            className="text-xs font-semibold text-ink-muted hover:text-ink-primary inline-flex items-center gap-1"
          >
            <span>
              {lang === "bn"
                ? `সাম্প্রতিক (${formatNumber(events.length, lang)})`
                : `Recent (${events.length})`}
            </span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform duration-150 ${showLog ? "rotate-180" : ""}`}
              strokeWidth={2}
            />
          </button>
        </div>

        {/* Collapsible Recent Activity Drawer (tucked cleanly away by default!) */}
        {showLog && events.length > 0 && (
          <div className="rounded-2xl bg-surface border border-border-subtle divide-y divide-border-subtle overflow-hidden">
            {events.slice(0, 6).map((ev) => {
              const canUndo = !ev.isReversed && ev.eventType !== "undo";
              return (
                <div
                  key={ev.eventId}
                  className={`px-4 py-2.5 flex items-center justify-between gap-3 text-sm ${
                    ev.isReversed ? "opacity-50" : ""
                  }`}
                >
                  <div className="min-w-0">
                    <p className={`font-medium truncate ${ev.isReversed ? "line-through" : ""}`}>
                      {ev.itemNameSnapshot || ev.partyNameSnapshot}
                    </p>
                    <p className="text-xs text-ink-muted truncate">
                      {ev.locationNameSnapshot || ev.partyNameSnapshot} · {formatTimeAgo(ev.createdAt, lang)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0 tabular-nums">
                    {ev.baseQtyDelta !== 0 && (
                      <span className={`text-xs font-bold ${ev.baseQtyDelta < 0 ? "text-danger" : "text-ok"}`}>
                        {ev.baseQtyDelta > 0 ? "+" : ""}
                        {formatQty(ev.baseQtyDelta, ev.txUom, lang)}
                      </span>
                    )}
                    {canUndo && (
                      <button
                        type="button"
                        onClick={() => undoEventById(ev.eventId)}
                        aria-label={lang === "bn" ? "বাতিল" : "Undo"}
                        className="p-1 text-ink-muted hover:text-danger"
                      >
                        <RotateCcw className="h-3.5 w-3.5" strokeWidth={2} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* THE Single Focal Table */}
        <InventoryTable lowOnlyExternal={lowOnly} onClearLowOnly={() => setLowOnly(false)} />
      </div>
    </div>
  );
}
