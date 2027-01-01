"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  Cpu,
  Download,
  Lock,
  Settings,
  ShieldCheck,
  Trash2,
  Unlock,
  Upload,
  UserCheck,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  getBrowserGeminiKey,
  setBrowserGeminiKey,
  useShop,
} from "@/components/providers/ShopProvider";
import { exportShopInventoryCsv, exportShopSnapshotJson } from "@/lib/db/dexie";
import { COPY, formatBdt, formatTimeAgo, t } from "@/lib/i18n/strings";

function triggerDownload(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function VaultPage() {
  const {
    lang,
    shop,
    events,
    items,
    balances,
    ownerUnlocked,
    unlockOwner,
    lockOwner,
    setStaffMode,
    ttsEnabled,
    setTtsEnabled,
    pendingSyncCount,
    lastTelemetry,
    runtimeHealth,
    refreshRuntimeHealth,
    saveShopProfile,
    importCsvText,
    wipeActiveShop,
  } = useShop();

  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState(false);
  const [confirmWipe, setConfirmWipe] = useState(false);
  const [editShopName, setEditShopName] = useState(shop?.nameBn ?? "");
  const [editOwnerPin, setEditOwnerPin] = useState(shop?.ownerPin ?? "1234");
  const [settingsSaved, setSettingsSaved] = useState(false);
  const [browserApiKey, setBrowserApiKey] = useState(() => getBrowserGeminiKey());
  const [apiKeySaved, setApiKeySaved] = useState(false);
  const [csvImportMsg, setCsvImportMsg] = useState<string | null>(null);
  const csvFileRef = React.useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setEditShopName(shop?.nameBn ?? "");
    setEditOwnerPin(shop?.ownerPin ?? "1234");
    setConfirmWipe(false);
  }, [shop?.id, shop?.nameBn, shop?.ownerPin]);

  const metrics = useMemo(() => {
    let grossRevenue = 0;
    let estProfit = 0;
    let inventoryValueAtCost = 0;

    for (const ev of events) {
      if (ev.isReversed) continue;
      if (ev.eventType === "sale" || ev.eventType === "baki_sale") {
        const rev = (ev.cashAmount ?? 0) + (ev.bakiDelta ?? 0);
        const cogs = (ev.unitCostSnapshot ?? 0) * Math.abs(ev.baseQtyDelta);
        grossRevenue += rev;
        estProfit += Math.max(0, rev - cogs);
      }
    }

    for (const b of balances) {
      const it = items.find((i) => i.id === b.itemId);
      if (it && b.onHandBaseQty > 0) {
        inventoryValueAtCost += b.onHandBaseQty * (it.buyCost || 0);
      }
    }

    const anomalies = events.filter(
      (e) =>
        e.eventType === "undo" ||
        e.eventType === "override" ||
        e.eventType === "damage" ||
        (e.eventType === "spot_check" && e.baseQtyDelta !== 0)
    );

    return { grossRevenue, estProfit, inventoryValueAtCost, anomalies };
  }, [balances, events, items]);

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = unlockOwner(pinInput.trim());
    if (!ok) {
      setPinError(true);
    } else {
      setPinError(false);
      setPinInput("");
    }
  };

  if (!ownerUnlocked) {
    return (
      <div className="p-4 sm:p-6 max-w-md mx-auto mt-8">
        <div className="rounded-2xl bg-surface border border-border-subtle p-6 space-y-5">
          <div className="space-y-2 text-center">
            <span className="h-12 w-12 rounded-2xl bg-voice-soft text-voice flex items-center justify-center mx-auto">
              <Lock className="h-6 w-6" strokeWidth={1.75} />
            </span>
            <h1 className="font-display text-2xl font-semibold text-ink-primary">{t(COPY.vault.lockedTitle, lang)}</h1>
            <p className="text-sm text-ink-muted">{t(COPY.vault.lockedSubtitle, lang)}</p>
          </div>

          <form onSubmit={handleUnlock} className="space-y-3">
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value);
                setPinError(false);
              }}
              placeholder={lang === "bn" ? "৪ সংখ্যার পিন (ডেমো: 1234)" : "4-digit PIN (demo: 1234)"}
              className={`w-full h-12 px-4 rounded-xl bg-elevated border text-center text-base font-bold tabular-nums placeholder:tracking-normal placeholder:font-normal placeholder:text-sm ${
                pinInput.length > 0 ? "tracking-[0.35em] text-lg" : ""
              } ${
                pinError ? "border-danger bg-danger-soft text-danger-ink" : "border-border-strong"
              }`}
            />
            {pinError && (
              <p className="text-xs font-semibold text-danger text-center">
                {lang === "bn" ? "পিন মেলেনি — ডেমো পিন 1234" : "Incorrect PIN — default demo PIN is 1234"}
              </p>
            )}
            <button
              type="submit"
              className="w-full h-12 rounded-xl bg-voice hover:bg-voice-hover text-ink-on-accent text-base font-semibold flex items-center justify-center gap-2 interactive-surface"
            >
              <Unlock className="h-4 w-4" strokeWidth={2} />
              {lang === "bn" ? "মালিক ভল্ট খুলুন" : "Unlock Owner Vault"}
            </button>
          </form>

          <p className="text-xs text-ink-muted text-center leading-relaxed pt-2 border-t border-border-subtle">
            {t(COPY.vault.privatePromise, lang)}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      <input
        ref={csvFileRef}
        type="file"
        accept=".csv,text/csv"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          const count = await importCsvText(await file.text());
          setCsvImportMsg(
            lang === "bn" ? `${count}টি মাল CSV থেকে যোগ হয়েছে।` : `Imported ${count} items from CSV.`
          );
        }}
        className="hidden"
      />
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink-primary">{t(COPY.nav.vault, lang)}</h1>
          <p className="text-sm text-ink-muted">
            {lang === "bn"
              ? "কেনা দাম, আনুমানিক লাভ, কর্মচারীর অডিট ও সম্পূর্ণ ডেটা নিয়ন্ত্রণ"
              : "Costs, estimated margins, staff anomaly log, and full private data ownership"}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setTtsEnabled(!ttsEnabled)}
            className="px-3 py-2 rounded-xl bg-rail text-ink-primary text-xs font-semibold flex items-center gap-1.5 hover:bg-border-subtle interactive-surface"
          >
            {ttsEnabled ? <Volume2 className="h-4 w-4 text-voice" strokeWidth={1.75} /> : <VolumeX className="h-4 w-4 text-ink-muted" strokeWidth={1.75} />}
            {ttsEnabled ? (lang === "bn" ? "ভয়েস উত্তর চালু" : "Voice reply on") : (lang === "bn" ? "ভয়েস বন্ধ" : "Voice muted")}
          </button>
          <button
            type="button"
            onClick={() => setStaffMode()}
            className="px-3 py-2 rounded-xl bg-rail text-ink-primary text-xs font-semibold flex items-center gap-1.5 hover:bg-border-subtle interactive-surface"
          >
            <UserCheck className="h-4 w-4" strokeWidth={1.75} />
            {lang === "bn" ? "কর্মচারী মোড" : "Staff mode"}
          </button>
          <button
            type="button"
            onClick={lockOwner}
            className="px-3.5 py-2 rounded-xl bg-earth hover:bg-earth-hover text-ink-on-accent text-xs font-semibold flex items-center gap-1.5 interactive-surface"
          >
            <Lock className="h-3.5 w-3.5" strokeWidth={2} />
            {lang === "bn" ? "লক" : "Lock"}
          </button>
        </div>
      </div>

      {/* Private Khata Promise */}
      <div className="rounded-2xl bg-voice-soft border border-voice-border px-4 py-3 flex items-center gap-3">
        <ShieldCheck className="h-5 w-5 text-voice shrink-0" strokeWidth={2} />
        <p className="text-xs sm:text-sm font-medium text-ink-primary">{t(COPY.vault.privatePromise, lang)}</p>
      </div>

      {/* Financial Snapshot (Hidden from Staff) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-2xl bg-surface border border-border-subtle p-4 space-y-1">
          <p className="text-xs text-ink-muted">{lang === "bn" ? "মোট লগড বিক্রি" : "Logged sales"}</p>
          <p className="text-2xl font-bold text-ink-primary tabular-nums">{formatBdt(metrics.grossRevenue, lang)}</p>
        </div>
        <div className="rounded-2xl bg-surface border border-border-subtle p-4 space-y-1">
          <p className="text-xs text-ink-muted">{lang === "bn" ? "আনুমানিক লাভ (মার্জিন)" : "Estimated profit"}</p>
          <p className="text-2xl font-bold text-voice tabular-nums">{formatBdt(metrics.estProfit, lang)}</p>
        </div>
        <div className="rounded-2xl bg-surface border border-border-subtle p-4 space-y-1">
          <p className="text-xs text-ink-muted">{lang === "bn" ? "দোকানের বর্তমান মালের মূল্য" : "Stock value (at cost)"}</p>
          <p className="text-2xl font-bold text-ink-primary tabular-nums">
            {formatBdt(metrics.inventoryValueAtCost, lang)}
          </p>
        </div>
      </div>

      {/* Staff Accountability & Anomaly Audit Feed */}
      <section className="rounded-2xl bg-surface border border-border-subtle overflow-hidden">
        <div className="px-4 py-3 border-b border-border-subtle flex items-center justify-between">
          <h2 className="text-sm font-bold text-ink-primary flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-warn" strokeWidth={2} />
            {lang === "bn"
              ? "অসঙ্গতি ও সংশোধন অডিট (বাতিল / স্পট-চেক / নষ্ট)"
              : "Staff accountability & anomaly log (Undos / Spot-checks / Overrides)"}
          </h2>
          <span className="text-xs font-semibold text-ink-muted tabular-nums">{metrics.anomalies.length}</span>
        </div>

        <div className="divide-y divide-border-subtle">
          {metrics.anomalies.length === 0 ? (
            <p className="p-5 text-sm text-ink-muted">
              {lang === "bn" ? "কোনো বাতিল, নষ্ট বা স্টক গরমিল পাওয়া যায়নি।" : "No voids, overrides, or spot-check mismatches detected."}
            </p>
          ) : (
            metrics.anomalies.slice(0, 10).map((ev) => (
              <div key={ev.eventId} className="px-4 py-3 flex items-center justify-between gap-3 text-sm">
                <div className="min-w-0">
                  <p className="font-semibold text-ink-primary truncate">
                    {ev.itemNameSnapshot || ev.eventType}{" "}
                    <span className="text-xs font-normal text-ink-muted">({ev.eventType})</span>
                  </p>
                  <p className="text-xs text-ink-muted">
                    {ev.actorName} · {formatTimeAgo(ev.createdAt, lang)}
                    {ev.rawTranscript ? ` · “${ev.rawTranscript}”` : ""}
                  </p>
                </div>
                <span
                  className={`font-bold tabular-nums shrink-0 ${
                    ev.baseQtyDelta < 0 ? "text-danger" : "text-warn"
                  }`}
                >
                  {ev.baseQtyDelta > 0 ? `+${ev.baseQtyDelta}` : ev.baseQtyDelta} {ev.txUom}
                </span>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Shop Profile & Security Settings */}
      <section className="rounded-2xl bg-surface border border-border-subtle p-4 space-y-3">
        <h2 className="text-sm font-bold text-ink-primary flex items-center gap-2">
          <Settings className="h-4 w-4 text-voice" strokeWidth={1.75} />
          {lang === "bn" ? "দোকানের নাম ও মালিক পিন" : "Shop profile & Owner PIN"}
        </h2>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const cleanPin = editOwnerPin.replace(/\D/g, "").slice(0, 6);
            await saveShopProfile({
              nameBn: editShopName.trim() || shop?.nameBn,
              name: editShopName.trim() || shop?.name,
              ownerPin: cleanPin.length >= 4 ? cleanPin : shop?.ownerPin || "1234",
            });
            setSettingsSaved(true);
            window.setTimeout(() => setSettingsSaved(false), 2500);
          }}
          className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
        >
          <div className="sm:col-span-6">
            <label className="block text-xs font-medium text-ink-muted mb-1">
              {lang === "bn" ? "দোকানের নাম" : "Shop name"}
            </label>
            <input
              type="text"
              value={editShopName}
              onChange={(e) => setEditShopName(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-elevated border border-border-subtle text-sm font-semibold"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="block text-xs font-medium text-ink-muted mb-1">
              {lang === "bn" ? "মালিক পিন (৪-৬ সংখ্যা)" : "Owner PIN (4–6 digits)"}
            </label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={editOwnerPin}
              onChange={(e) => setEditOwnerPin(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-elevated border border-border-subtle text-sm font-bold tabular-nums"
            />
          </div>
          <div className="sm:col-span-3">
            <button
              type="submit"
              className="w-full h-10 px-4 rounded-xl bg-voice hover:bg-voice-hover text-ink-on-accent text-xs font-semibold inline-flex items-center justify-center gap-1.5 interactive-surface"
            >
              <Check className="h-3.5 w-3.5" strokeWidth={2.2} />
              {settingsSaved
                ? lang === "bn"
                  ? "সেভ হয়েছে"
                  : "Saved"
                : lang === "bn"
                ? "আপডেট করুন"
                : "Update"}
            </button>
          </div>
        </form>
      </section>

      {/* AI Cost & Runtime Engine Status */}
      <section className="rounded-2xl bg-surface border border-border-subtle p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Cpu className="h-5 w-5 text-voice" strokeWidth={1.75} />
            <div className="text-xs space-y-0.5">
              <p className="font-bold text-ink-primary">
                {lang === "bn" ? "ভয়েস ইঞ্জিন ও সিংক স্ট্যাটাস" : "Voice engine & sync status"}
              </p>
              <p className="text-ink-muted tabular-nums">
                {runtimeHealth
                  ? `${runtimeHealth.voiceProvider} · Sarvam: ${runtimeHealth.sarvamRescueEnabled ? "ON" : "OFF"} · Cloud Sync: ${runtimeHealth.supabaseSyncEnabled ? "Supabase" : "Local IndexedDB"}`
                  : lang === "bn"
                  ? "লোকাল অফলাইন ইঞ্জিন সক্রিয়"
                  : "Local offline engine active"}
                {lastTelemetry
                  ? ` · Last turn: ${lastTelemetry.inputTokens}/${lastTelemetry.outputTokens} tok (~৳${lastTelemetry.estimatedBdt}, ${lastTelemetry.latencyMs}ms)`
                  : ""}
              </p>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full bg-rail text-xs font-semibold text-ink-secondary tabular-nums">
            {lang === "bn" ? `বাকি সিংক: ${pendingSyncCount}` : `Pending sync: ${pendingSyncCount}`}
          </span>
        </div>

        {/* Optional browser-local Gemini key for live Gemini Live 1 + Helium on static GitHub Pages */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setBrowserGeminiKey(browserApiKey);
            refreshRuntimeHealth();
            setApiKeySaved(true);
            window.setTimeout(() => setApiKeySaved(false), 2500);
          }}
          className="pt-3 border-t border-border-subtle flex flex-wrap items-center gap-2"
        >
          <input
            type="password"
            value={browserApiKey}
            onChange={(e) => setBrowserApiKey(e.target.value)}
            placeholder={
              lang === "bn"
                ? "ঐচ্ছিক: লাইভ ভয়েস (gemini-live-1 + gemini-3.5-flash-lite) Gemini API Key (শুধু এই ফোনে)"
                : "Optional: Gemini API key for live voice (gemini-live-1 + gemini-3.5-flash-lite, browser-local)"
            }
            className="flex-1 min-w-[220px] h-9 px-3 rounded-xl bg-elevated border border-border-subtle text-xs"
          />
          <button
            type="submit"
            className="h-9 px-3.5 rounded-xl bg-rail hover:bg-voice hover:text-ink-on-accent text-ink-primary text-xs font-semibold interactive-surface"
          >
            {apiKeySaved
              ? lang === "bn"
                ? "কী সেভ হয়েছে"
                : "Key saved"
              : lang === "bn"
              ? "কী সেভ করুন"
              : "Save key"}
          </button>
        </form>
      </section>

      {/* 1-Tap Import, Export & Full Wipe Controls */}
      <section className="rounded-2xl bg-surface border border-border-subtle p-4 space-y-3">
        {csvImportMsg && (
          <p className="text-xs font-semibold text-ok">{csvImportMsg}</p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => csvFileRef.current?.click()}
            className="px-3.5 py-2 rounded-xl bg-rail text-ink-primary hover:bg-border-subtle text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 interactive-surface"
          >
            <Upload className="h-4 w-4" strokeWidth={1.75} />
            {lang === "bn" ? "CSV ইমপোর্ট" : "Import CSV"}
          </button>
          <button
            type="button"
            onClick={async () => {
              if (!shop) return;
              const json = await exportShopSnapshotJson(shop.id);
              triggerDownload(`${shop.id}-backup.json`, json, "application/json");
            }}
            className="px-3.5 py-2 rounded-xl bg-rail text-ink-primary hover:bg-border-subtle text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 interactive-surface"
          >
            <Download className="h-4 w-4" strokeWidth={1.75} />
            {lang === "bn" ? "JSON ব্যাকআপ" : "JSON backup"}
          </button>
          <button
            type="button"
            onClick={async () => {
              if (!shop) return;
              const csv = await exportShopInventoryCsv(shop.id);
              triggerDownload(`${shop.id}-inventory.csv`, csv, "text/csv;charset=utf-8");
            }}
            className="px-3.5 py-2 rounded-xl bg-rail text-ink-primary hover:bg-border-subtle text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 interactive-surface"
          >
            <Download className="h-4 w-4" strokeWidth={1.75} />
            {lang === "bn" ? "CSV ডাউনলোড" : "Export CSV"}
          </button>
        </div>

        {confirmWipe ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                await wipeActiveShop();
                setConfirmWipe(false);
              }}
              className="px-4 py-2 rounded-xl bg-danger text-ink-on-accent text-xs font-bold"
            >
              {lang === "bn" ? "হ্যাঁ, সব মুছে ফেলুন" : "Yes, wipe permanently"}
            </button>
            <button
              type="button"
              onClick={() => setConfirmWipe(false)}
              className="px-3 py-2 rounded-xl bg-rail text-xs font-semibold"
            >
              {lang === "bn" ? "থাক" : "Cancel"}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmWipe(true)}
            className="px-3.5 py-2 rounded-xl bg-danger-soft text-danger-ink hover:bg-danger hover:text-ink-on-accent text-xs font-semibold inline-flex items-center gap-1.5 interactive-surface"
          >
            <Trash2 className="h-4 w-4" strokeWidth={1.75} />
            {lang === "bn" ? "সব তথ্য মুছুন" : "Wipe shop"}
          </button>
        )}
        </div>
      </section>
    </div>
  );
}
