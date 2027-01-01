"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  HelpCircle,
  MapPin,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useShop } from "@/components/providers/ShopProvider";
import { COPY, formatBdt, formatQty, t } from "@/lib/i18n/strings";
import type { DraftActionLine, PendingDraft } from "@/lib/types";

export function StickyUndoBanner() {
  const { undoBanner, dismissUndoBanner, undoEventById, lang } = useShop();
  if (!undoBanner) return null;

  return (
    <div
      key={undoBanner.key}
      role="status"
      aria-live="polite"
      className="relative overflow-hidden rounded-2xl bg-earth text-ink-on-accent px-4 py-3 shadow-[var(--shadow-float)]"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <CheckCircle2 className="h-5 w-5 text-voice-border shrink-0 mt-0.5" strokeWidth={2} />
          <p className="text-sm font-medium leading-snug line-clamp-2">
            {lang === "bn" ? undoBanner.labelBn : undoBanner.labelEn}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => undoEventById(undoBanner.eventId)}
            className="px-3.5 py-1.5 rounded-full bg-danger hover:opacity-95 text-ink-on-accent text-xs font-bold flex items-center gap-1.5 interactive-surface"
          >
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={2} />
            {t(COPY.voice.undo, lang)}
          </button>
          <button
            type="button"
            onClick={dismissUndoBanner}
            aria-label="Dismiss"
            className="p-1 text-ink-on-accent/70 hover:text-ink-on-accent"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>
      </div>

      {/* Smooth 10s scaleX drain bar */}
      <div className="absolute left-0 right-0 bottom-0 h-1 bg-white/15">
        <div className="h-full w-full bg-voice-border undo-drain-bar" />
      </div>
    </div>
  );
}

export function SpatialQueryBanner() {
  const { activeQueryResult, clearQueryResult, lang } = useShop();
  if (!activeQueryResult) return null;

  const qr = activeQueryResult.queryResult;

  return (
    <div className="rounded-2xl bg-voice-soft border border-voice-border p-4 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-base font-bold text-ink-primary">
            {lang === "bn" ? activeQueryResult.replyBn : activeQueryResult.replyEn}
          </p>
          {activeQueryResult.transcript && (
            <p className="text-xs text-ink-muted">“{activeQueryResult.transcript}”</p>
          )}
        </div>
        <button
          type="button"
          onClick={clearQueryResult}
          aria-label="Dismiss answer"
          className="p-1 rounded-lg text-ink-muted hover:text-ink-primary"
        >
          <X className="h-4 w-4" strokeWidth={1.75} />
        </button>
      </div>

      {qr && qr.spots.length > 0 && (
        <div className="grid grid-cols-1 gap-2">
          {qr.spots.map((s) => (
            <div
              key={s.locationId}
              className="rounded-xl bg-surface border border-border-subtle p-3 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <MapPin className="h-4 w-4 text-voice shrink-0" strokeWidth={2} />
                <div className="min-w-0">
                  <p className="text-sm font-semibold truncate">{s.locationName}</p>
                  <p className="text-xs text-ink-muted tabular-nums">
                    {formatQty(s.qty, qr.uom ?? "pcs", lang)}
                  </p>
                </div>
              </div>
              {s.anchorPhotoUrl ? (
                <img
                  src={s.anchorPhotoUrl}
                  alt={s.locationName}
                  className="h-11 w-14 rounded-lg object-cover border border-border-subtle shrink-0"
                />
              ) : (
                <Link
                  href="/map"
                  className="text-xs font-semibold text-voice hover:underline shrink-0"
                >
                  {lang === "bn" ? "ম্যাপে দেখুন" : "View map"}
                </Link>
              )}
            </div>
          ))}
        </div>
      )}

      {qr?.lowStockItems && qr.lowStockItems.length > 0 && (
        <div className="space-y-1.5">
          {qr.lowStockItems.slice(0, 5).map((it) => (
            <div
              key={it.itemId}
              className="rounded-xl bg-surface border border-warn-border px-3 py-2 flex items-center justify-between text-sm"
            >
              <span className="font-medium truncate">
                {it.name} <span className="text-xs text-ink-muted">({it.locationName})</span>
              </span>
              <span className="font-bold text-warn tabular-nums shrink-0">
                {formatQty(it.qty, it.uom, lang)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function DraftReviewCard({ draft }: { draft: PendingDraft }) {
  const { lang, approveDraft, discardDraft, chooseClarifyOption } = useShop();
  const [lines, setLines] = useState<DraftActionLine[]>(draft.lines);

  const isClarify = draft.kind === "clarify" && lines.some((l) => (l.candidateOptions?.length ?? 0) > 0);
  const isPhotoDraft = draft.sourceChannel === "image";

  const updateLine = (idx: number, patch: Partial<DraftActionLine>) => {
    setLines((prev) => prev.map((l, i) => (i === idx ? { ...l, ...patch } : l)));
  };

  return (
    <div className="rounded-2xl bg-surface border border-warn-border p-4 space-y-3.5 shadow-[var(--shadow-card)]">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          {isClarify ? (
            <HelpCircle className="h-5 w-5 text-warn shrink-0 mt-0.5" strokeWidth={2} />
          ) : (
            <AlertCircle className="h-5 w-5 text-warn shrink-0 mt-0.5" strokeWidth={2} />
          )}
          <div className="min-w-0">
            <p className="text-[15px] font-bold text-ink-primary">
              {lang === "bn" ? draft.spokenPromptBn : draft.spokenPromptEn}
            </p>
            <p className="text-xs text-ink-muted truncate">“{draft.rawTranscript}”</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => discardDraft(draft.id)}
          aria-label="Discard draft"
          className="p-1.5 rounded-lg text-ink-muted hover:text-danger hover:bg-danger-soft interactive-surface"
        >
          <Trash2 className="h-4 w-4" strokeWidth={1.75} />
        </button>
      </div>

      {/* Optional Thumbnail for Challan/Part Photo */}
      {isPhotoDraft && draft.imagePreviewUrl && (
        <div className="flex items-center gap-3 rounded-xl bg-rail p-2.5">
          <img
            src={draft.imagePreviewUrl}
            alt="Uploaded draft"
            className="h-16 w-20 rounded-lg object-cover border border-border-subtle shrink-0"
          />
          <p className="text-xs text-ink-secondary leading-relaxed">
            {lang === "bn"
              ? "হলুদ রঙের সংখ্যা বা নামগুলো একবার দেখে নিশ্চিত করুন — অটো-সেভ করা হয়নি।"
              : "Check amber-highlighted fields before saving — OCR never auto-commits silently."}
          </p>
        </div>
      )}

      {/* Low-Confidence 2-Option Clarify Chips */}
      {isClarify ? (
        <div className="space-y-2">
          {lines.map((line, lIdx) =>
            line.candidateOptions ? (
              <div key={line.id} className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {line.candidateOptions.map((opt) => (
                  <button
                    key={opt.itemId}
                    type="button"
                    onClick={() => chooseClarifyOption(draft, lIdx, opt.itemId)}
                    className="text-left p-3 rounded-xl bg-elevated border border-border-strong hover:border-voice hover:bg-voice-soft interactive-surface space-y-0.5"
                  >
                    <p className="text-sm font-bold text-ink-primary">{opt.label}</p>
                    <p className="text-xs text-ink-muted tabular-nums">
                      {opt.locationName} · {opt.qty} · {formatBdt(opt.sellPrice, lang)}
                    </p>
                  </button>
                ))}
              </div>
            ) : null
          )}
          <p className="text-xs text-ink-muted flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-voice" strokeWidth={1.75} />
            {lang === "bn"
              ? "একবার বাছাই করলে এই নামটি আপনার দোকানের জন্য স্থায়ীভাবে মনে থাকবে।"
              : "Picking once automatically saves this spoken alias for your shop."}
          </p>
        </div>
      ) : (
        /* Medium-Confidence / Challan OCR Editable Confirm Rows */
        <div className="space-y-2">
          {lines.map((line, idx) => {
            const qtyUncertain = line.uncertainFields?.includes("qty");
            const priceUncertain = line.uncertainFields?.includes("price");
            const itemUncertain = line.uncertainFields?.includes("item");
            return (
              <div
                key={line.id}
                className="rounded-xl bg-elevated border border-border-subtle p-3 grid grid-cols-12 gap-2 items-center"
              >
                <div className="col-span-12 sm:col-span-5">
                  <input
                    type="text"
                    value={line.itemName}
                    onChange={(e) => updateLine(idx, { itemName: e.target.value })}
                    className={`w-full px-2.5 py-1.5 rounded-lg text-sm font-semibold border ${
                      itemUncertain
                        ? "bg-warn-soft border-warn-border text-warn-ink"
                        : "bg-surface border-border-subtle text-ink-primary"
                    }`}
                  />
                  <p className="text-[11px] text-ink-muted mt-1 px-1">
                    {line.locationName}
                    {line.partyName ? ` · ${line.partyName}` : ""}
                  </p>
                </div>

                <div className="col-span-5 sm:col-span-3">
                  <label className="block text-[11px] text-ink-muted mb-0.5">
                    {lang === "bn" ? "পরিমাণ" : "Qty"} ({line.uom})
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={line.qty}
                    onChange={(e) => updateLine(idx, { qty: Number(e.target.value) || 0 })}
                    className={`w-full px-2.5 py-1.5 rounded-lg text-sm font-bold tabular-nums border ${
                      qtyUncertain
                        ? "bg-warn-soft border-warn-border text-warn-ink"
                        : "bg-surface border-border-subtle text-ink-primary"
                    }`}
                  />
                </div>

                <div className="col-span-7 sm:col-span-4">
                  <label className="block text-[11px] text-ink-muted mb-0.5">
                    {line.eventType === "restock"
                      ? lang === "bn"
                        ? "কেনা দর (৳)"
                        : "Buy cost (৳)"
                      : lang === "bn"
                      ? "দর (৳)"
                      : "Price (৳)"}
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={line.eventType === "restock" ? line.buyCost ?? line.unitPrice ?? 0 : line.unitPrice ?? 0}
                    onChange={(e) => {
                      const val = Number(e.target.value) || 0;
                      updateLine(
                        idx,
                        line.eventType === "restock" ? { buyCost: val } : { unitPrice: val }
                      );
                    }}
                    className={`w-full px-2.5 py-1.5 rounded-lg text-sm font-bold tabular-nums border ${
                      priceUncertain
                        ? "bg-warn-soft border-warn-border text-warn-ink"
                        : "bg-surface border-border-subtle text-ink-primary"
                    }`}
                  />
                </div>
              </div>
            );
          })}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => discardDraft(draft.id)}
              className="px-4 py-2 rounded-xl bg-rail text-ink-secondary text-sm font-semibold hover:bg-border-subtle interactive-surface"
            >
              {t(COPY.voice.discard, lang)}
            </button>
            <button
              type="button"
              onClick={() => approveDraft(draft, lines)}
              className="px-4 py-2 rounded-xl bg-voice hover:bg-voice-hover text-ink-on-accent text-sm font-semibold flex items-center gap-1.5 interactive-surface"
            >
              <Check className="h-4 w-4" strokeWidth={2.2} />
              {t(COPY.voice.confirm, lang)}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function PendingDraftsStack() {
  const { drafts } = useShop();
  if (drafts.length === 0) return null;

  return (
    <div className="space-y-3">
      {drafts.map((d) => (
        <DraftReviewCard key={d.id} draft={d} />
      ))}
    </div>
  );
}
