"use client";

import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  ClipboardCheck,
  EyeOff,
  MessageCircle,
  PackageCheck,
  Wallet,
} from "lucide-react";
import { useShop } from "@/components/providers/ShopProvider";
import { StickyUndoBanner } from "@/components/voice/GuardrailCards";
import { COPY, formatBdt, formatQty, t } from "@/lib/i18n/strings";
import type { Party } from "@/lib/types";

type TabId = "baki" | "reorder" | "spotcheck";

export default function KhataPage() {
  const {
    lang,
    shop,
    parties,
    items,
    balances,
    locations,
    recordBakiCollection,
    commitSpotCheck,
  } = useShop();

  const [tab, setTab] = useState<TabId>("baki");
  const [payingPartyId, setPayingPartyId] = useState<string | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [spotLocId, setSpotLocId] = useState<string>(locations[0]?.id ?? "");
  const [blindCounts, setBlindCounts] = useState<Record<string, string>>({});
  const [spotSavedMsg, setSpotSavedMsg] = useState<string | null>(null);

  const customers = useMemo(
    () => parties.filter((p) => p.kind === "customer").sort((a, b) => b.bakiBalance - a.bakiBalance),
    [parties]
  );

  const suppliers = useMemo(() => parties.filter((p) => p.kind === "supplier"), [parties]);

  const totalBaki = useMemo(
    () => customers.reduce((sum, c) => sum + c.bakiBalance, 0),
    [customers]
  );

  const lowStockGroups = useMemo(() => {
    const groups = new Map<
      string,
      {
        supplierName: string;
        supplierPhone?: string;
        entries: Array<{ itemId: string; name: string; qty: number; reorderPoint: number; uom: string }>;
      }
    >();

    for (const item of items) {
      const total = balances
        .filter((b) => b.itemId === item.id)
        .reduce((s, b) => s + b.onHandBaseQty, 0);
      if (total > item.reorderPoint) continue;

      const supName = item.facets.supplierName || (lang === "bn" ? "সাধারণ সাপ্লায়ার" : "General Supplier");
      const matchedSup = suppliers.find(
        (s) => s.name.toLowerCase().includes(supName.toLowerCase()) || supName.toLowerCase().includes(s.name.toLowerCase())
      );

      const cur = groups.get(supName) ?? {
        supplierName: matchedSup?.nameBn || supName,
        supplierPhone: matchedSup?.phone,
        entries: [],
      };
      cur.entries.push({
        itemId: item.id,
        name: lang === "bn" ? item.canonicalNameBn : item.canonicalName,
        qty: total,
        reorderPoint: item.reorderPoint,
        uom: item.baseUom,
      });
      groups.set(supName, cur);
    }

    return Array.from(groups.values());
  }, [balances, items, lang, suppliers]);

  const effectiveSpotLocId =
    locations.some((l) => l.id === spotLocId) ? spotLocId : locations[0]?.id || "";
  const spotCheckItems = useMemo(() => {
    if (!effectiveSpotLocId) return [];
    const itemIdsInLoc = new Set(
      balances.filter((b) => b.locationId === effectiveSpotLocId).map((b) => b.itemId)
    );
    return items.filter((i) => itemIdsInLoc.has(i.id));
  }, [balances, effectiveSpotLocId, items]);

  const buildBakiWaUrl = (party: Party) => {
    const shopLabel = shop?.nameBn || shop?.name || "আমার দোকান";
    const msg =
      lang === "bn"
        ? `আসসালামু আলাইকুম ${party.nameBn || party.name}, ${shopLabel} থেকে বলছি। আপনার বর্তমান বাকি ${formatBdt(party.bakiBalance, "bn")}। সুবিধামতো পরিশোধ করলে খুব ভালো হয়। ধন্যবাদ।`
        : `Hello ${party.name}, polite reminder from ${shop?.name}: your current baki balance is ${formatBdt(party.bakiBalance, "en")}. Thank you.`;
    const digits = (party.phone || "").replace(/\D/g, "");
    return `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`;
  };

  const buildReorderWaUrl = (group: {
    supplierName: string;
    supplierPhone?: string;
    entries: Array<{ name: string; qty: number; reorderPoint: number; uom: string }>;
  }) => {
    const shopLabel = shop?.nameBn || shop?.name || "আমার দোকান";
    const lines = group.entries
      .map((e) => `- ${e.name}: প্রয়োজন ${Math.max(e.reorderPoint * 2 - e.qty, e.reorderPoint)} ${e.uom}`)
      .join("\n");
    const msg = `আসসালামু আলাইকুম ${group.supplierName},\n${shopLabel} থেকে নতুন অর্ডার লিস্ট:\n${lines}\nধন্যবাদ।`;
    const digits = (group.supplierPhone || "").replace(/\D/g, "");
    return `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`;
  };

  const handleSubmitSpotCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    const entries = spotCheckItems
      .filter((it) => blindCounts[it.id] !== undefined && blindCounts[it.id] !== "")
      .map((it) => ({
        itemId: it.id,
        itemName: it.canonicalNameBn,
        countedQty: Number(blindCounts[it.id]) || 0,
        uom: it.baseUom,
      }));
    if (entries.length === 0 || !effectiveSpotLocId) return;
    await commitSpotCheck(effectiveSpotLocId, entries);
    setBlindCounts({});
    setSpotSavedMsg(
      lang === "bn"
        ? `${entries.length}টি মালের ব্লাইন্ড কাউন্ট সেভ হয়েছে — অমিল থাকলে মালিক ভল্টে দেখা যাবে।`
        : `Saved ${entries.length} blind counts — discrepancies are logged in Owner Vault.`
    );
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      <StickyUndoBanner />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink-primary">{t(COPY.nav.khata, lang)}</h1>
          <p className="text-sm text-ink-muted">
            {lang === "bn"
              ? "বাকি আদায়, ফ্রি হোয়াটসঅ্যাপ সাপ্লায়ার অর্ডার ও কর্মচারী ব্লাইন্ড স্পট-চেক"
              : "Baki recovery, free wa.me supplier drafts, and blind-count shelf checks"}
          </p>
        </div>

        {/* Clean 3-Tab Segment Control */}
        <div className="inline-flex rounded-xl bg-rail p-1 gap-1 self-start">
          {(
            [
              { id: "baki" as const, label: t(COPY.khata.bakiTab, lang), icon: Wallet },
              { id: "reorder" as const, label: t(COPY.khata.reorderTab, lang), icon: PackageCheck },
              { id: "spotcheck" as const, label: t(COPY.khata.spotCheckTab, lang), icon: ClipboardCheck },
            ]
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold flex items-center gap-1.5 interactive-surface ${
                tab === id ? "bg-surface text-ink-primary shadow-xs" : "text-ink-muted hover:text-ink-primary"
              }`}
            >
              <Icon className="h-4 w-4" strokeWidth={1.75} />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: BAKI LEDGER */}
      {tab === "baki" && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-warn-soft border border-warn-border p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-warn-ink">
                {lang === "bn" ? "মোট পাওনা বাকি" : "Total receivable baki"}
              </p>
              <p className="text-2xl font-bold text-ink-primary tabular-nums mt-0.5">
                {formatBdt(totalBaki, lang)}
              </p>
            </div>
            <p className="text-xs text-warn-ink max-w-[200px] text-right">
              {lang === "bn"
                ? "হোয়াটসঅ্যাপ তাগাদায় কোনো এপিআই ফি লাগে না (ফ্রি wa.me লিংক)"
                : "WhatsApp reminders open free wa.me drafts (zero Meta API fees)"}
            </p>
          </div>

          <div className="rounded-2xl bg-surface border border-border-subtle divide-y divide-border-subtle overflow-hidden">
            {customers.length === 0 ? (
              <div className="p-8 text-center text-sm text-ink-muted">
                {lang === "bn" ? "এখনো কোনো বাকি কাস্টমার নেই।" : "No baki customers recorded yet."}
              </div>
            ) : (
              customers.map((party) => (
                <div key={party.id} className="p-4 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[15px] font-bold text-ink-primary truncate">
                        {lang === "bn" ? party.nameBn || party.name : party.name}
                      </p>
                      <p className="text-xs text-ink-muted tabular-nums">
                        {party.phone || (lang === "bn" ? "ফোন নম্বর নেই" : "No phone saved")}
                      </p>
                    </div>
                    <p
                      className={`text-lg font-bold tabular-nums ${
                        party.bakiBalance > 0 ? "text-warn" : "text-voice"
                      }`}
                    >
                      {formatBdt(party.bakiBalance, lang)}
                    </p>
                  </div>

                  {party.bakiBalance > 0 && (
                    <div className="flex items-center gap-2 flex-wrap">
                      <a
                        href={buildBakiWaUrl(party)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3.5 py-2 rounded-xl bg-voice-soft border border-voice-border text-voice text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-voice hover:text-ink-on-accent interactive-surface"
                      >
                        <MessageCircle className="h-3.5 w-3.5" strokeWidth={2} />
                        {t(COPY.khata.remindWhatsapp, lang)}
                      </a>

                      {payingPartyId === party.id ? (
                        <form
                          onSubmit={async (e) => {
                            e.preventDefault();
                            const amt = Number(payAmount);
                            if (amt > 0) {
                              await recordBakiCollection(party, amt);
                              setPayingPartyId(null);
                              setPayAmount("");
                            }
                          }}
                          className="flex items-center gap-1.5"
                        >
                          <input
                            type="number"
                            min={1}
                            max={party.bakiBalance}
                            value={payAmount}
                            onChange={(e) => setPayAmount(e.target.value)}
                            placeholder="৳"
                            className="w-24 h-8 px-2.5 rounded-lg bg-elevated border border-border-strong text-sm font-bold tabular-nums"
                          />
                          <button
                            type="submit"
                            className="h-8 px-3 rounded-lg bg-voice text-ink-on-accent text-xs font-semibold"
                          >
                            {lang === "bn" ? "জমা নিন" : "Save"}
                          </button>
                        </form>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setPayingPartyId(party.id);
                            setPayAmount(String(party.bakiBalance));
                          }}
                          className="px-3.5 py-2 rounded-xl bg-rail text-ink-primary text-xs font-semibold hover:bg-border-subtle interactive-surface"
                        >
                          {lang === "bn" ? "বাকি জমা নিন" : "Record payment"}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 2: SUPPLIER REORDER QUEUE */}
      {tab === "reorder" && (
        <div className="space-y-3">
          {lowStockGroups.length === 0 ? (
            <div className="rounded-2xl bg-surface border border-border-subtle p-8 text-center space-y-2">
              <CheckCircle2 className="h-8 w-8 text-voice mx-auto" strokeWidth={1.75} />
              <p className="text-sm font-bold">
                {lang === "bn" ? "সব মালের স্টক পর্যাপ্ত আছে!" : "No low-stock items need reordering right now."}
              </p>
            </div>
          ) : (
            lowStockGroups.map((group) => (
              <div
                key={group.supplierName}
                className="rounded-2xl bg-surface border border-border-subtle p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-ink-primary">{group.supplierName}</h2>
                    <p className="text-xs text-ink-muted tabular-nums">
                      {group.entries.length} {lang === "bn" ? "টি মাল অর্ডার করা দরকার" : "items below reorder point"}
                    </p>
                  </div>
                  <a
                    href={buildReorderWaUrl(group)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3.5 py-2 rounded-xl bg-voice text-ink-on-accent text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-voice-hover interactive-surface"
                  >
                    <MessageCircle className="h-3.5 w-3.5" strokeWidth={2} />
                    {t(COPY.khata.orderWhatsapp, lang)}
                  </a>
                </div>

                <div className="divide-y divide-border-subtle border-t border-border-subtle pt-1">
                  {group.entries.map((entry) => (
                    <div key={entry.itemId} className="py-2 flex items-center justify-between text-sm">
                      <span className="font-medium text-ink-primary">{entry.name}</span>
                      <span className="font-bold text-warn tabular-nums">
                        {formatQty(entry.qty, entry.uom, lang)}{" "}
                        <span className="text-xs font-normal text-ink-muted">
                          ({lang === "bn" ? "সর্বনিম্ন" : "min"} {entry.reorderPoint})
                        </span>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 3: BLIND-COUNT SPOT CHECK (Anti-Theft & Drift Correction) */}
      {tab === "spotcheck" && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-voice-soft border border-voice-border p-4 flex items-start gap-3">
            <EyeOff className="h-5 w-5 text-voice shrink-0 mt-0.5" strokeWidth={2} />
            <div className="space-y-1">
              <p className="text-sm font-bold text-ink-primary">
                {lang === "bn"
                  ? "ব্লাইন্ড স্পট-চেক (কর্মচারী সিস্টেমের সংখ্যা দেখতে পারবে না)"
                  : "Blind Spot-Check (expected counts stay hidden)"}
              </p>
              <p className="text-xs text-ink-secondary leading-relaxed">
                {lang === "bn"
                  ? "তাকে গুনে যা পান তাই লিখুন — সিস্টেমের সাথে গরমিল থাকলে শুধু মালিক ভল্টে অ্যালার্ট দেখাবে।"
                  : "Count the physical shelf honestly — any shrinkage or drift discrepancy alerts only inside the Owner Vault."}
              </p>
            </div>
          </div>

          {spotSavedMsg && (
            <div className="rounded-xl bg-surface border border-voice-border px-4 py-3 text-sm font-semibold text-voice">
              {spotSavedMsg}
            </div>
          )}

          <div className="flex items-center gap-2 flex-wrap">
            {locations.map((loc) => (
              <button
                key={loc.id}
                type="button"
                onClick={() => {
                  setSpotLocId(loc.id);
                  setSpotSavedMsg(null);
                }}
                className={`px-3.5 py-2 rounded-full text-xs font-semibold border interactive-surface ${
                  effectiveSpotLocId === loc.id
                    ? "bg-voice text-ink-on-accent border-voice"
                    : "bg-surface border-border-subtle text-ink-secondary"
                }`}
              >
                {lang === "bn" ? loc.nameBn : loc.name}
              </button>
            ))}
          </div>

          <form
            onSubmit={handleSubmitSpotCheck}
            className="rounded-2xl bg-surface border border-border-subtle divide-y divide-border-subtle overflow-hidden"
          >
            {spotCheckItems.length === 0 ? (
              <div className="p-6 text-center text-sm text-ink-muted">
                {lang === "bn" ? "এই তাকে কোনো মাল পাওয়া যায়নি।" : "No items mapped on this shelf."}
              </div>
            ) : (
              <>
                {spotCheckItems.map((it) => (
                  <div key={it.id} className="px-4 py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-ink-primary">
                        {lang === "bn" ? it.canonicalNameBn : it.canonicalName}
                      </p>
                      <p className="text-xs text-ink-muted">
                        {lang === "bn" ? "আসল সংখ্যা লুকানো আছে" : "Expected qty hidden"} ({it.baseUom})
                      </p>
                    </div>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={blindCounts[it.id] ?? ""}
                      onChange={(e) =>
                        setBlindCounts((prev) => ({ ...prev, [it.id]: e.target.value }))
                      }
                      placeholder="0"
                      className="w-24 h-10 px-3 rounded-xl bg-elevated border border-border-strong text-right text-base font-bold tabular-nums"
                    />
                  </div>
                ))}
                <div className="p-4 flex justify-end bg-elevated">
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-voice hover:bg-voice-hover text-ink-on-accent text-sm font-semibold interactive-surface"
                  >
                    {lang === "bn" ? "ব্লাইন্ড কাউন্ট জমা দিন" : "Submit blind count"}
                  </button>
                </div>
              </>
            )}
          </form>
        </div>
      )}
    </div>
  );
}
