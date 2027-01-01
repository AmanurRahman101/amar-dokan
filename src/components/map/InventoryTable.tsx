"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRightLeft,
  ArrowUpDown,
  Camera,
  Check,
  MapPin,
  Minus,
  Package,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Tag,
  Upload,
  X,
} from "lucide-react";
import { useShop } from "@/components/providers/ShopProvider";
import { compressImageToWebP } from "@/lib/image/compressImage";
import { COPY, formatBdt, formatNumber, formatQty, formatTimeAgo, t } from "@/lib/i18n/strings";
import type { Item, LocationNode } from "@/lib/types";

type SortMode = "stock_asc" | "name_asc" | "price_desc";

interface InventoryTableProps {
  compact?: boolean;
}

export function InventoryTable({ compact = false }: InventoryTableProps) {
  const {
    lang,
    locations,
    items,
    aliases,
    balances,
    events,
    actorRole,
    ownerUnlocked,
    highlightedItemId,
    addLocation,
    setLocationPhoto,
    addAliasManual,
    commitQuickTransfer,
    quickAdjustStock,
    createItemManual,
    saveItemEdits,
    importCsvText,
  } = useShop();

  const [selectedLocId, setSelectedLocId] = useState<string>("all");
  const [lowOnly, setLowOnly] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortMode, setSortMode] = useState<SortMode>("stock_asc");
  const [visibleLimit, setVisibleLimit] = useState<number>(25);

  const [addingItem, setAddingItem] = useState(false);
  const [addingZone, setAddingZone] = useState(false);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [importNotice, setImportNotice] = useState<string | null>(null);

  // Add Item inline fields
  const [newName, setNewName] = useState("");
  const [newQty, setNewQty] = useState("10");
  const [newUom, setNewUom] = useState("pcs");
  const [newPrice, setNewPrice] = useState("");
  const [newCost, setNewCost] = useState("");
  const [newReorder, setNewReorder] = useState("5");
  const [newLocId, setNewLocId] = useState("");

  // Add Zone inline fields
  const [newZoneName, setNewZoneName] = useState("");
  const [newZoneType, setNewZoneType] = useState<LocationNode["zoneType"]>("rack");

  const anchorInputRef = useRef<HTMLInputElement | null>(null);
  const csvInputRef = useRef<HTMLInputElement | null>(null);
  const photoTargetLocRef = useRef<string | null>(null);

  const showOwnerCosts = actorRole === "owner" && ownerUnlocked;

  const activeLocation = useMemo(
    () => (selectedLocId === "all" ? null : locations.find((l) => l.id === selectedLocId) ?? null),
    [locations, selectedLocId]
  );

  const locCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const loc of locations) {
      const ids = new Set(balances.filter((b) => b.locationId === loc.id && b.onHandBaseQty !== 0).map((b) => b.itemId));
      map.set(loc.id, ids.size);
    }
    return map;
  }, [balances, locations]);

  const rows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const locMap = new Map(locations.map((l) => [l.id, l]));

    const built = items.map((item) => {
      const itemBals = balances.filter((b) => b.itemId === item.id);
      const totalQty = itemBals.reduce((s, b) => s + b.onHandBaseQty, 0);
      const activeLocQty =
        selectedLocId === "all"
          ? totalQty
          : itemBals.find((b) => b.locationId === selectedLocId)?.onHandBaseQty ?? 0;

      const spots = itemBals
        .filter((b) => b.onHandBaseQty !== 0)
        .map((b) => ({
          locationId: b.locationId,
          nameBn: locMap.get(b.locationId)?.nameBn ?? b.locationId,
          nameEn: locMap.get(b.locationId)?.name ?? b.locationId,
          qty: b.onHandBaseQty,
        }))
        .sort((a, b) => b.qty - a.qty);

      const itemAliases = aliases.filter((a) => a.itemId === item.id);
      const isOut = totalQty <= 0;
      const isLow = !isOut && totalQty <= item.reorderPoint;
      return { item, totalQty, activeLocQty, spots, itemAliases, isOut, isLow };
    });

    const filtered = built.filter(({ item, spots, itemAliases, isLow, isOut }) => {
      if (selectedLocId !== "all" && !spots.some((s) => s.locationId === selectedLocId)) {
        return false;
      }
      if (lowOnly && !isLow && !isOut) return false;
      if (!q) return true;
      return (
        item.canonicalName.toLowerCase().includes(q) ||
        item.canonicalNameBn.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        itemAliases.some((a) => a.aliasText.toLowerCase().includes(q)) ||
        spots.some((s) => s.nameBn.toLowerCase().includes(q) || s.nameEn.toLowerCase().includes(q))
      );
    });

    return filtered.sort((a, b) => {
      if (a.item.id === highlightedItemId) return -1;
      if (b.item.id === highlightedItemId) return 1;
      if (sortMode === "name_asc") {
        return (lang === "bn" ? a.item.canonicalNameBn : a.item.canonicalName).localeCompare(
          lang === "bn" ? b.item.canonicalNameBn : b.item.canonicalName
        );
      }
      if (sortMode === "price_desc") {
        return b.item.sellPrice - a.item.sellPrice;
      }
      // stock_asc: lowest margin above reorder first
      return a.totalQty - a.item.reorderPoint - (b.totalQty - b.item.reorderPoint);
    });
  }, [aliases, balances, highlightedItemId, items, lang, locations, lowOnly, searchQuery, selectedLocId, sortMode]);

  const lowTotalCount = useMemo(
    () =>
      items.filter((it) => {
        const tot = balances.filter((b) => b.itemId === it.id).reduce((s, b) => s + b.onHandBaseQty, 0);
        return tot <= it.reorderPoint;
      }).length,
    [balances, items]
  );

  const selectedItemData = useMemo(() => {
    if (!selectedItemId) return null;
    const item = items.find((i) => i.id === selectedItemId);
    if (!item) return null;
    const locMap = new Map(locations.map((l) => [l.id, l]));
    const spots = balances
      .filter((b) => b.itemId === item.id)
      .map((b) => ({
        locationId: b.locationId,
        location: locMap.get(b.locationId),
        qty: b.onHandBaseQty,
      }));
    const itemAliases = aliases.filter((a) => a.itemId === item.id);
    const itemEvents = events.filter((e) => e.itemId === item.id).slice(0, 10);
    return { item, spots, itemAliases, itemEvents };
  }, [aliases, balances, events, items, locations, selectedItemId]);

  const handleAnchorFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    const locId = photoTargetLocRef.current;
    if (!file || !locId) return;
    const compressed = await compressImageToWebP(file, 960, 0.72);
    await setLocationPhoto(locId, compressed.dataUrl);
  };

  const handleCsvFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const text = await file.text();
    const count = await importCsvText(text);
    setImportNotice(
      count > 0
        ? lang === "bn"
          ? `${formatNumber(count, lang)}টি মাল CSV থেকে যোগ হয়েছে।`
          : `Imported ${count} items from CSV.`
        : lang === "bn"
        ? "CSV ফাইল থেকে কোনো মাল পাওয়া যায়নি।"
        : "No valid rows found in CSV."
    );
  };

  const handleCreateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const targetLoc = newLocId || (selectedLocId !== "all" ? selectedLocId : locations[0]?.id ?? "");
    const price = Number(newPrice) || 0;
    const cost = Number(newCost) || Math.round(price * 0.85);
    await createItemManual({
      nameBn: newName.trim(),
      nameEn: newName.trim(),
      baseUom: newUom,
      sellPrice: price,
      buyCost: cost,
      reorderPoint: Number(newReorder) || 5,
      locationId: targetLoc,
      initialQty: Number(newQty) || 0,
    });
    setNewName("");
    setNewPrice("");
    setNewCost("");
    setNewQty("10");
    setAddingItem(false);
  };

  const handleCreateZone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newZoneName.trim()) return;
    await addLocation(newZoneName.trim(), newZoneName.trim(), newZoneType);
    setNewZoneName("");
    setAddingZone(false);
  };

  const visibleRows = rows.slice(0, visibleLimit);

  return (
    <section aria-label="Inventory Table" className="space-y-3">
      <input
        ref={anchorInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleAnchorFile}
        className="hidden"
      />
      <input
        ref={csvInputRef}
        type="file"
        accept=".csv,text/csv"
        onChange={handleCsvFile}
        className="hidden"
      />

      {/* Top Clean Toolbar: Heading + Action Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-baseline gap-2">
          <h2 className="font-display text-xl font-semibold text-ink-primary">
            {lang === "bn" ? "মালের তালিকা ও অবস্থান" : "Inventory & Locations"}
          </h2>
          <span className="text-xs font-semibold text-ink-muted tabular-nums">
            ({formatNumber(rows.length, lang)}/{formatNumber(items.length, lang)})
          </span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {!compact && (
            <button
              type="button"
              onClick={() => csvInputRef.current?.click()}
              className="h-9 px-3 rounded-xl bg-surface border border-border-subtle hover:border-border-strong text-xs font-semibold text-ink-secondary inline-flex items-center gap-1.5 interactive-surface"
            >
              <Upload className="h-3.5 w-3.5" strokeWidth={1.75} />
              {lang === "bn" ? "CSV ইমপোর্ট" : "Import CSV"}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setAddingZone((v) => !v);
              setAddingItem(false);
            }}
            className="h-9 px-3 rounded-xl bg-surface border border-border-subtle hover:border-border-strong text-xs font-semibold text-ink-secondary inline-flex items-center gap-1 interactive-surface"
          >
            <MapPin className="h-3.5 w-3.5 text-voice" strokeWidth={1.75} />
            {lang === "bn" ? "+ তাক" : "+ Shelf"}
          </button>
          <button
            type="button"
            onClick={() => {
              setAddingItem((v) => !v);
              setAddingZone(false);
              if (!newLocId && locations[0]) setNewLocId(locations[0].id);
            }}
            className="h-9 px-3.5 rounded-xl bg-voice hover:bg-voice-hover text-ink-on-accent text-xs font-semibold inline-flex items-center gap-1 interactive-surface"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={2.2} />
            {lang === "bn" ? "নতুন মাল" : "Add item"}
          </button>
        </div>
      </div>

      {importNotice && (
        <div className="rounded-xl bg-voice-soft border border-voice-border px-3.5 py-2 flex items-center justify-between text-xs font-semibold text-voice">
          <span>{importNotice}</span>
          <button type="button" onClick={() => setImportNotice(null)} aria-label="Dismiss">
            <X className="h-3.5 w-3.5" strokeWidth={2} />
          </button>
        </div>
      )}

      {/* Inline Quick Add Item Drawer */}
      {addingItem && (
        <form
          onSubmit={handleCreateItem}
          className="rounded-2xl bg-surface border border-border-strong p-4 grid grid-cols-12 gap-2.5"
        >
          <div className="col-span-12 sm:col-span-5">
            <label className="block text-xs font-medium text-ink-muted mb-1">
              {lang === "bn" ? "মালের নাম" : "Item name"}
            </label>
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={lang === "bn" ? "যেমন: চিনি / ২ ইঞ্চি স্ক্রু" : "e.g., Sugar / 2-inch screw"}
              className="w-full h-10 px-3 rounded-xl bg-elevated border border-border-subtle text-sm"
            />
          </div>
          <div className="col-span-6 sm:col-span-4">
            <label className="block text-xs font-medium text-ink-muted mb-1">
              {lang === "bn" ? "কোন তাকে থাকবে" : "Shelf / spot"}
            </label>
            <select
              value={newLocId || locations[0]?.id || ""}
              onChange={(e) => setNewLocId(e.target.value)}
              className="w-full h-10 px-2.5 rounded-xl bg-elevated border border-border-subtle text-sm"
            >
              {locations.map((l) => (
                <option key={l.id} value={l.id}>
                  {lang === "bn" ? l.nameBn : l.name}
                </option>
              ))}
            </select>
          </div>
          <div className="col-span-6 sm:col-span-3">
            <label className="block text-xs font-medium text-ink-muted mb-1">
              {lang === "bn" ? "পরিমাণ ও একক" : "Opening qty"}
            </label>
            <div className="flex gap-1.5">
              <input
                type="number"
                min={0}
                step="any"
                value={newQty}
                onChange={(e) => setNewQty(e.target.value)}
                className="w-full h-10 px-2.5 rounded-xl bg-elevated border border-border-subtle text-sm font-bold tabular-nums"
              />
              <select
                value={newUom}
                onChange={(e) => setNewUom(e.target.value)}
                className="h-10 px-2 rounded-xl bg-elevated border border-border-subtle text-xs font-medium"
              >
                <option value="pcs">pcs</option>
                <option value="kg">kg</option>
                <option value="L">L</option>
                <option value="strip">strip</option>
                <option value="ft">ft</option>
                <option value="box">box</option>
              </select>
            </div>
          </div>

          <div className="col-span-4 sm:col-span-3">
            <label className="block text-xs font-medium text-ink-muted mb-1">
              {lang === "bn" ? "বিক্রি দর (৳)" : "Sell price (৳)"}
            </label>
            <input
              type="number"
              min={0}
              step="any"
              value={newPrice}
              onChange={(e) => setNewPrice(e.target.value)}
              placeholder="0"
              className="w-full h-10 px-3 rounded-xl bg-elevated border border-border-subtle text-sm font-bold tabular-nums"
            />
          </div>
          <div className="col-span-4 sm:col-span-3">
            <label className="block text-xs font-medium text-ink-muted mb-1">
              {lang === "bn" ? "সর্বনিম্ন স্টক" : "Low alert"}
            </label>
            <input
              type="number"
              min={0}
              value={newReorder}
              onChange={(e) => setNewReorder(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-elevated border border-border-subtle text-sm font-bold tabular-nums"
            />
          </div>
          {showOwnerCosts && (
            <div className="col-span-4 sm:col-span-3">
              <label className="block text-xs font-medium text-ink-muted mb-1">
                {lang === "bn" ? "কেনা দর (৳)" : "Buy cost (৳)"}
              </label>
              <input
                type="number"
                min={0}
                step="any"
                value={newCost}
                onChange={(e) => setNewCost(e.target.value)}
                placeholder="0"
                className="w-full h-10 px-3 rounded-xl bg-elevated border border-border-subtle text-sm font-bold tabular-nums"
              />
            </div>
          )}

          <div className={`col-span-12 ${showOwnerCosts ? "sm:col-span-3" : "sm:col-span-6"} flex items-end justify-end gap-2`}>
            <button
              type="button"
              onClick={() => setAddingItem(false)}
              className="h-10 px-3.5 rounded-xl bg-rail text-ink-secondary text-xs font-semibold"
            >
              {lang === "bn" ? "বাতিল" : "Cancel"}
            </button>
            <button
              type="submit"
              className="h-10 px-4 rounded-xl bg-voice hover:bg-voice-hover text-ink-on-accent text-xs font-semibold inline-flex items-center gap-1"
            >
              <Check className="h-3.5 w-3.5" strokeWidth={2.2} />
              {lang === "bn" ? "সেভ করুন" : "Save"}
            </button>
          </div>
        </form>
      )}

      {/* Inline Quick Add Shelf / Zone */}
      {addingZone && (
        <form
          onSubmit={handleCreateZone}
          className="rounded-2xl bg-surface border border-border-strong p-3.5 flex flex-wrap items-center gap-2"
        >
          <input
            type="text"
            required
            value={newZoneName}
            onChange={(e) => setNewZoneName(e.target.value)}
            placeholder={lang === "bn" ? "নতুন তাক বা জায়গার নাম (যেমন: ডান পাশের লাল ড্রয়ার)" : "Shelf or bin name (e.g., Right Red Drawer)"}
            className="flex-1 min-w-[200px] h-10 px-3 rounded-xl bg-elevated border border-border-subtle text-sm"
          />
          <select
            value={newZoneType}
            onChange={(e) => setNewZoneType(e.target.value as LocationNode["zoneType"])}
            className="h-10 px-3 rounded-xl bg-elevated border border-border-subtle text-sm"
          >
            <option value="rack">{lang === "bn" ? "র‍্যাক" : "Rack"}</option>
            <option value="shelf">{lang === "bn" ? "তাক" : "Shelf"}</option>
            <option value="jar">{lang === "bn" ? "ডিব্বা / বয়াম" : "Jar / Bin"}</option>
            <option value="drawer">{lang === "bn" ? "ড্রয়ার" : "Drawer"}</option>
            <option value="godown">{lang === "bn" ? "গুদাম" : "Godown"}</option>
            <option value="fridge">{lang === "bn" ? "ফ্রিজ" : "Fridge"}</option>
          </select>
          <button
            type="submit"
            className="h-10 px-4 rounded-xl bg-voice text-ink-on-accent text-xs font-semibold hover:bg-voice-hover"
          >
            {lang === "bn" ? "যোগ করুন" : "Add"}
          </button>
        </form>
      )}

      {/* Search + Sort + Compact Shelf Filter Strip */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="h-4 w-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" strokeWidth={1.75} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t(COPY.map.searchPlaceholder, lang)}
              className="w-full h-10 pl-9 pr-3 rounded-xl bg-surface border border-border-subtle text-sm placeholder:text-ink-muted focus:border-voice"
            />
          </div>

          <div className="shrink-0 h-10 px-2.5 rounded-xl bg-surface border border-border-subtle focus-within:border-voice flex items-center gap-1.5">
            <ArrowUpDown className="h-3.5 w-3.5 text-ink-muted shrink-0" strokeWidth={1.75} />
            <select
              aria-label="Sort inventory"
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              className="bg-transparent text-xs font-semibold text-ink-secondary focus:outline-none py-1 pr-1 leading-normal"
            >
              <option value="stock_asc">{lang === "bn" ? "স্টক কম আগে" : "Low stock first"}</option>
              <option value="name_asc">{lang === "bn" ? "নাম অনুযায়ী" : "Name A–Z"}</option>
              <option value="price_desc">{lang === "bn" ? "দর বেশি আগে" : "Highest price"}</option>
            </select>
          </div>
        </div>

        {/* Clean Wrapped Location Filter Chips (zero scrollbars!) */}
        <div className="flex items-center flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedLocId("all")}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold border interactive-surface tabular-nums ${
              selectedLocId === "all"
                ? "bg-voice text-ink-on-accent border-voice"
                : "bg-surface border-border-subtle text-ink-secondary hover:border-border-strong"
            }`}
          >
            {t(COPY.map.allZones, lang)} ({formatNumber(items.length, lang)})
          </button>

          {locations.map((loc) => {
            const active = selectedLocId === loc.id;
            const count = locCounts.get(loc.id) ?? 0;
            return (
              <button
                key={loc.id}
                type="button"
                onClick={() => setSelectedLocId(loc.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border interactive-surface tabular-nums ${
                  active
                    ? "bg-voice text-ink-on-accent border-voice"
                    : "bg-surface border-border-subtle text-ink-secondary hover:border-border-strong"
                }`}
              >
                {lang === "bn" ? loc.nameBn : loc.name} ({formatNumber(count, lang)})
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setLowOnly((v) => !v)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold border inline-flex items-center gap-1 interactive-surface tabular-nums ${
              lowOnly
                ? "bg-warn text-ink-on-accent border-warn"
                : lowTotalCount > 0
                ? "bg-warn-soft border-warn-border text-warn-ink"
                : "bg-surface border-border-subtle text-ink-muted"
            }`}
          >
            <AlertTriangle className="h-3 w-3" strokeWidth={2} />
            {lang === "bn" ? `কম স্টক (${formatNumber(lowTotalCount, lang)})` : `Low (${lowTotalCount})`}
          </button>
        </div>

        {/* Active Shelf Visual Anchor Strip (only appears when filtering by 1 shelf) */}
        {activeLocation && (
          <div className="rounded-xl bg-rail px-3.5 py-2 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {activeLocation.anchorPhotoUrl ? (
                <img
                  src={activeLocation.anchorPhotoUrl}
                  alt={activeLocation.nameBn}
                  className="h-10 w-12 rounded-lg object-cover border border-border-subtle shrink-0"
                />
              ) : (
                <span className="h-9 w-9 rounded-lg bg-surface border border-border-subtle flex items-center justify-center shrink-0">
                  <MapPin className="h-4 w-4 text-voice" strokeWidth={1.75} />
                </span>
              )}
              <div className="min-w-0">
                <p className="text-sm font-bold text-ink-primary truncate">
                  {lang === "bn" ? activeLocation.nameBn : activeLocation.name}
                </p>
                <p className="text-xs text-ink-muted truncate">{activeLocation.informalAlias}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                photoTargetLocRef.current = activeLocation.id;
                anchorInputRef.current?.click();
              }}
              className="shrink-0 px-3 py-1.5 rounded-lg bg-surface border border-border-subtle hover:border-voice text-xs font-semibold text-ink-secondary hover:text-voice inline-flex items-center gap-1.5 interactive-surface"
            >
              <Camera className="h-3.5 w-3.5" strokeWidth={1.75} />
              {activeLocation.anchorPhotoUrl ? t(COPY.map.changePhotoAnchor, lang) : t(COPY.map.addPhotoAnchor, lang)}
            </button>
          </div>
        )}
      </div>

      {/* PRODUCTION INVENTORY TABLE */}
      <div className="rounded-2xl bg-surface border border-border-subtle shadow-[var(--shadow-card)] overflow-hidden">
        {visibleRows.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <Package className="h-8 w-8 text-ink-muted mx-auto" strokeWidth={1.5} />
            <p className="text-sm font-semibold text-ink-primary">
              {lang === "bn" ? "কোনো মাল পাওয়া যায়নি" : "No matching inventory items"}
            </p>
            <p className="text-xs text-ink-muted">
              {lang === "bn"
                ? "মাইক চেপে বলুন অথবা উপরের “নতুন মাল” বাটনে ট্যাপ করুন।"
                : "Speak into the mic or tap “Add item” above."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full table-fixed sm:table-auto border-collapse text-left">
              <thead>
                <tr className="bg-elevated border-b border-border-subtle text-xs font-semibold text-ink-muted">
                  <th className="py-2.5 pl-3 sm:pl-4 pr-2 font-semibold">
                    {lang === "bn" ? "মাল" : "Item"}
                  </th>
                  <th className="hidden sm:table-cell py-2.5 px-2 font-semibold">
                    {lang === "bn" ? "তাক / অবস্থান" : "Shelf / Spot"}
                  </th>
                  <th className="hidden sm:table-cell py-2.5 px-2 text-right font-semibold">
                    {lang === "bn" ? "দর" : "Price"}
                  </th>
                  {showOwnerCosts && !compact && (
                    <th className="hidden md:table-cell py-2.5 px-2 text-right font-semibold">
                      {lang === "bn" ? "কেনা" : "Cost"}
                    </th>
                  )}
                  <th className="w-[132px] sm:w-auto py-2.5 pl-1 pr-3 sm:pl-2 sm:pr-4 text-right font-semibold">
                    {lang === "bn" ? "স্টক" : "Stock"}
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-border-subtle">
                {visibleRows.map(({ item, totalQty, activeLocQty, spots, isOut, isLow }) => {
                  const qtyShown = selectedLocId === "all" ? totalQty : activeLocQty;
                  const highlighted = highlightedItemId === item.id;

                  return (
                    <tr
                      key={item.id}
                      className={`group hover:bg-elevated interactive-surface ${
                        highlighted ? "bg-voice-soft map-highlight-pulse" : ""
                      }`}
                    >
                      {/* Col 1: Item Name (+ mobile inline spot & price so 390px fits with zero scroll) */}
                      <td className="py-2.5 sm:py-3 pl-3 sm:pl-4 pr-2 align-middle">
                        <button
                          type="button"
                          onClick={() => setSelectedItemId(item.id)}
                          className="text-left block w-full min-w-0"
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-[14px] sm:text-[15px] font-bold text-ink-primary group-hover:text-voice transition-colors truncate">
                              {lang === "bn" ? item.canonicalNameBn : item.canonicalName}
                            </span>
                            {item.facets.expiryDate && (
                              <span className="hidden sm:inline px-1.5 py-0.5 rounded bg-rail text-[11px] font-medium text-ink-secondary tabular-nums shrink-0">
                                Exp {item.facets.expiryDate}
                              </span>
                            )}
                          </div>
                          {/* Mobile-only price (never truncated) + shelf summary */}
                          <div className="sm:hidden flex items-center gap-1.5 text-xs text-ink-muted mt-0.5 tabular-nums min-w-0">
                            {item.sellPrice > 0 && (
                              <span className="font-semibold text-ink-secondary shrink-0">
                                {formatBdt(item.sellPrice, lang)}
                              </span>
                            )}
                            <span className="truncate">
                              {item.sellPrice > 0 ? "· " : ""}
                              {spots.length > 0
                                ? spots
                                    .map(
                                      (s) =>
                                        `${lang === "bn" ? s.nameBn : s.nameEn} (${formatNumber(s.qty, lang)})`
                                    )
                                    .join(" · ")
                                : lang === "bn"
                                ? "জায়গা নেই"
                                : "Unassigned"}
                            </span>
                          </div>
                          {/* Subtle category/spec on desktop */}
                          <p className="hidden sm:block text-xs text-ink-muted truncate">
                            {item.facets.spec || item.facets.genericName || item.category}
                          </p>
                        </button>
                      </td>

                      {/* Col 2: Shelf / Spatial Locations (Desktop & Tablet) */}
                      <td className="hidden sm:table-cell py-3 px-2 align-middle">
                        <button
                          type="button"
                          onClick={() => setSelectedItemId(item.id)}
                          className="flex items-center gap-1 flex-wrap text-left"
                        >
                          {spots.length === 0 ? (
                            <span className="text-xs text-ink-muted">—</span>
                          ) : (
                            spots.map((s) => (
                              <span
                                key={s.locationId}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rail text-xs font-medium text-ink-secondary tabular-nums"
                              >
                                <MapPin className="h-3 w-3 text-voice shrink-0" strokeWidth={1.75} />
                                {lang === "bn" ? s.nameBn : s.nameEn}: {formatNumber(s.qty, lang)}
                              </span>
                            ))
                          )}
                        </button>
                      </td>

                      {/* Col 3: Sell Price (Desktop & Tablet) */}
                      <td className="hidden sm:table-cell py-3 px-2 text-right align-middle whitespace-nowrap">
                        <span className="text-sm font-semibold text-ink-secondary tabular-nums">
                          {item.sellPrice > 0 ? formatBdt(item.sellPrice, lang) : "—"}
                        </span>
                      </td>

                      {/* Optional Col 3b: Owner Buy Cost */}
                      {showOwnerCosts && !compact && (
                        <td className="hidden md:table-cell py-3 px-2 text-right align-middle whitespace-nowrap">
                          <span className="text-xs font-medium text-ink-muted tabular-nums">
                            {item.buyCost > 0 ? formatBdt(item.buyCost, lang) : "—"}
                          </span>
                        </td>
                      )}

                      {/* Col 4: Stock Count + Quick - / + Inline Stepper */}
                      <td className="py-2.5 sm:py-3 pl-1 pr-3 sm:pl-2 sm:pr-4 text-right align-middle whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1 sm:gap-1.5">
                          <button
                            type="button"
                            onClick={() => quickAdjustStock(item, -1, selectedLocId)}
                            aria-label={`Sell 1 ${item.canonicalName}`}
                            className="h-7 w-7 rounded-lg bg-rail hover:bg-danger-soft hover:text-danger text-ink-secondary flex items-center justify-center shrink-0 interactive-surface"
                          >
                            <Minus className="h-3.5 w-3.5" strokeWidth={2.2} />
                          </button>

                          <button
                            type="button"
                            onClick={() => setSelectedItemId(item.id)}
                            className={`min-w-[48px] sm:min-w-[54px] text-center px-1.5 py-0.5 rounded-md text-xs sm:text-sm font-bold tabular-nums ${
                              isOut
                                ? "bg-danger-soft text-danger-ink"
                                : isLow
                                ? "bg-warn-soft text-warn-ink"
                                : "text-ink-primary"
                            }`}
                          >
                            {formatQty(qtyShown, item.baseUom, lang)}
                          </button>

                          <button
                            type="button"
                            onClick={() => quickAdjustStock(item, 1, selectedLocId)}
                            aria-label={`Add 1 ${item.canonicalName}`}
                            className="h-7 w-7 rounded-lg bg-rail hover:bg-ok-soft hover:text-ok text-ink-secondary flex items-center justify-center shrink-0 interactive-surface"
                          >
                            <Plus className="h-3.5 w-3.5" strokeWidth={2.2} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer for large 3,000-SKU catalogs */}
        {rows.length > visibleLimit && (
          <div className="px-4 py-2.5 bg-elevated border-t border-border-subtle flex items-center justify-between text-xs">
            <span className="text-ink-muted tabular-nums">
              {lang === "bn"
                ? `${formatNumber(visibleRows.length, lang)} / ${formatNumber(rows.length, lang)} দেখানো হচ্ছে`
                : `Showing ${visibleRows.length} of ${rows.length}`}
            </span>
            <button
              type="button"
              onClick={() => setVisibleLimit((n) => n + 25)}
              className="font-semibold text-voice hover:underline"
            >
              {lang === "bn" ? "আরো দেখুন" : "Show more"}
            </button>
          </div>
        )}
      </div>

      {/* Item Detail & Inline Edit Slide-Over Drawer */}
      {selectedItemData && (
        <ItemDetailDrawer
          item={selectedItemData.item}
          spots={selectedItemData.spots}
          itemAliases={selectedItemData.itemAliases}
          itemEvents={selectedItemData.itemEvents}
          locations={locations}
          lang={lang}
          showCost={showOwnerCosts}
          onSaveEdits={(patch) => saveItemEdits(selectedItemData.item.id, patch)}
          onAddAlias={(phrase) => addAliasManual(selectedItemData.item.id, phrase)}
          onTransfer={(fromLocId, toLocId, qty) =>
            commitQuickTransfer(selectedItemData.item.id, fromLocId, toLocId, qty, selectedItemData.item.baseUom)
          }
          onClose={() => setSelectedItemId(null)}
        />
      )}
    </section>
  );
}

interface ItemDetailDrawerProps {
  item: Item;
  spots: Array<{ locationId: string; location?: LocationNode; qty: number }>;
  itemAliases: Array<{ id: string; aliasText: string; learnedFromCorrection: boolean }>;
  itemEvents: Array<{
    eventId: string;
    eventType: string;
    baseQtyDelta: number;
    txUom: string;
    actorName: string;
    createdAt: string;
    rawTranscript?: string;
  }>;
  locations: LocationNode[];
  lang: "bn" | "en";
  showCost: boolean;
  onSaveEdits: (
    patch: Partial<Pick<Item, "canonicalName" | "canonicalNameBn" | "sellPrice" | "buyCost" | "reorderPoint">>
  ) => Promise<void>;
  onAddAlias: (phrase: string) => Promise<void>;
  onTransfer: (fromLocId: string, toLocId: string, qty: number) => Promise<void>;
  onClose: () => void;
}

function ItemDetailDrawer({
  item,
  spots,
  itemAliases,
  itemEvents,
  locations,
  lang,
  showCost,
  onSaveEdits,
  onAddAlias,
  onTransfer,
  onClose,
}: ItemDetailDrawerProps) {
  const [editing, setEditing] = useState(false);
  const [editNameBn, setEditNameBn] = useState(item.canonicalNameBn);
  const [editSellPrice, setEditSellPrice] = useState(String(item.sellPrice));
  const [editBuyCost, setEditBuyCost] = useState(String(item.buyCost));
  const [editReorder, setEditReorder] = useState(String(item.reorderPoint));
  const [newAliasText, setNewAliasText] = useState("");
  const [transferQty, setTransferQty] = useState("1");

  const primarySpotId = spots[0]?.locationId ?? locations[0]?.id ?? "";
  const [transferToLocId, setTransferToLocId] = useState(
    () => locations.find((l) => l.id !== primarySpotId)?.id ?? ""
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const totalQty = spots.reduce((s, x) => s + x.qty, 0);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={lang === "bn" ? item.canonicalNameBn : item.canonicalName}
      className="fixed inset-0 z-50 bg-ink-primary/35 flex justify-end"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md bg-surface h-full overflow-y-auto p-5 space-y-5 shadow-[var(--shadow-sheet)]">
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-border-subtle">
          <div className="min-w-0">
            <h3 className="text-lg font-bold text-ink-primary truncate">
              {lang === "bn" ? item.canonicalNameBn : item.canonicalName}
            </h3>
            <p className="text-xs text-ink-muted">
              {item.canonicalName} · {item.category}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              aria-label="Edit item"
              className={`p-2 rounded-xl interactive-surface ${
                editing ? "bg-voice text-ink-on-accent" : "bg-rail text-ink-secondary hover:text-ink-primary"
              }`}
            >
              <Pencil className="h-4 w-4" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close item details"
              className="p-2 rounded-xl bg-rail text-ink-secondary hover:text-ink-primary"
            >
              <X className="h-4 w-4" strokeWidth={2} />
            </button>
          </div>
        </div>

        {/* Inline Edit Item Panel */}
        {editing ? (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await onSaveEdits({
                canonicalNameBn: editNameBn.trim() || item.canonicalNameBn,
                sellPrice: Number(editSellPrice) || 0,
                buyCost: showCost ? Number(editBuyCost) || 0 : item.buyCost,
                reorderPoint: Number(editReorder) || 0,
              });
              setEditing(false);
            }}
            className="rounded-xl bg-elevated border border-border-strong p-3.5 space-y-3"
          >
            <div>
              <label className="block text-xs font-medium text-ink-muted mb-1">
                {lang === "bn" ? "নাম" : "Name"}
              </label>
              <input
                type="text"
                value={editNameBn}
                onChange={(e) => setEditNameBn(e.target.value)}
                className="w-full h-9 px-3 rounded-lg bg-surface border border-border-subtle text-sm font-semibold"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-ink-muted mb-1">
                  {lang === "bn" ? "বিক্রি দর (৳)" : "Sell price (৳)"}
                </label>
                <input
                  type="number"
                  step="any"
                  value={editSellPrice}
                  onChange={(e) => setEditSellPrice(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-surface border border-border-subtle text-sm font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-muted mb-1">
                  {lang === "bn" ? "সর্বনিম্ন স্টক" : "Low alert"}
                </label>
                <input
                  type="number"
                  value={editReorder}
                  onChange={(e) => setEditReorder(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-surface border border-border-subtle text-sm font-bold tabular-nums"
                />
              </div>
              {showCost && (
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-ink-muted mb-1">
                    {lang === "bn" ? "কেনা দর (৳)" : "Buy cost (৳)"}
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={editBuyCost}
                    onChange={(e) => setEditBuyCost(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg bg-surface border border-border-subtle text-sm font-bold tabular-nums"
                  />
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="px-3 py-1.5 rounded-lg bg-rail text-xs font-semibold"
              >
                {lang === "bn" ? "বাতিল" : "Cancel"}
              </button>
              <button
                type="submit"
                className="px-3.5 py-1.5 rounded-lg bg-voice text-ink-on-accent text-xs font-semibold"
              >
                {lang === "bn" ? "সেভ করুন" : "Save changes"}
              </button>
            </div>
          </form>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl bg-elevated border border-border-subtle p-3">
              <p className="text-xs text-ink-muted">{lang === "bn" ? "মোট স্টক" : "Total stock"}</p>
              <p className="text-base font-bold tabular-nums mt-0.5">{formatQty(totalQty, item.baseUom, lang)}</p>
            </div>
            <div className="rounded-xl bg-elevated border border-border-subtle p-3">
              <p className="text-xs text-ink-muted">{lang === "bn" ? "বিক্রি দর" : "Sell price"}</p>
              <p className="text-base font-bold tabular-nums mt-0.5">{formatBdt(item.sellPrice, lang)}</p>
            </div>
            <div className="rounded-xl bg-elevated border border-border-subtle p-3">
              <p className="text-xs text-ink-muted">{lang === "bn" ? "কেনা দর" : "Buy cost"}</p>
              <p className="text-base font-bold tabular-nums mt-0.5">
                {showCost ? formatBdt(item.buyCost, lang) : "PIN"}
              </p>
            </div>
          </div>
        )}

        {/* Multi-Spot Breakdown + Transfer */}
        <div className="space-y-2">
          <p className="text-sm font-bold text-ink-primary">
            {lang === "bn" ? "দোকানের যেসব জায়গায় আছে" : "Physical spots in shop"}
          </p>
          <div className="space-y-2">
            {spots.map((s) => (
              <div
                key={s.locationId}
                className="rounded-xl bg-elevated border border-border-subtle p-3 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <MapPin className="h-4 w-4 text-voice shrink-0" strokeWidth={2} />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">
                      {lang === "bn" ? s.location?.nameBn : s.location?.name}
                    </p>
                    <p className="text-xs text-ink-muted truncate">{s.location?.informalAlias}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {s.location?.anchorPhotoUrl && (
                    <img
                      src={s.location.anchorPhotoUrl}
                      alt={s.location.nameBn}
                      className="h-10 w-12 rounded-lg object-cover border border-border-subtle"
                    />
                  )}
                  <span className="text-sm font-bold tabular-nums">{formatQty(s.qty, item.baseUom, lang)}</span>
                </div>
              </div>
            ))}
          </div>

          {locations.length > 1 && primarySpotId && (
            <div className="rounded-xl bg-rail p-3 space-y-2">
              <p className="text-xs font-semibold text-ink-secondary flex items-center gap-1.5">
                <ArrowRightLeft className="h-3.5 w-3.5 text-voice" strokeWidth={2} />
                {lang === "bn" ? "অন্য জায়গায় সরান (বিক্রি ধরবে না)" : "Move between spots"}
              </p>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  value={transferQty}
                  onChange={(e) => setTransferQty(e.target.value)}
                  className="w-20 h-9 px-2.5 rounded-lg bg-surface border border-border-subtle text-sm font-bold tabular-nums"
                />
                <select
                  value={transferToLocId}
                  onChange={(e) => setTransferToLocId(e.target.value)}
                  className="flex-1 h-9 px-2.5 rounded-lg bg-surface border border-border-subtle text-sm"
                >
                  {locations
                    .filter((l) => l.id !== primarySpotId)
                    .map((l) => (
                      <option key={l.id} value={l.id}>
                        {lang === "bn" ? l.nameBn : l.name}
                      </option>
                    ))}
                </select>
                <button
                  type="button"
                  onClick={async () => {
                    const q = Number(transferQty);
                    if (!q || !transferToLocId) return;
                    await onTransfer(primarySpotId, transferToLocId, q);
                    setTransferQty("1");
                  }}
                  className="h-9 px-3 rounded-lg bg-voice text-ink-on-accent text-xs font-semibold hover:bg-voice-hover"
                >
                  {lang === "bn" ? "সরান" : "Move"}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Self-Learning Banglish / Dialect Aliases */}
        <div className="space-y-2">
          <p className="text-sm font-bold text-ink-primary flex items-center gap-1.5">
            <Tag className="h-4 w-4 text-voice" strokeWidth={1.75} />
            {lang === "bn" ? "ভয়েস ডাকনাম ও আঞ্চলিক শব্দ" : "Voice aliases & local slang"}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {itemAliases.map((a) => (
              <span
                key={a.id}
                className={`px-2.5 py-1 rounded-full text-xs font-medium inline-flex items-center gap-1 ${
                  a.learnedFromCorrection ? "bg-voice-soft text-voice" : "bg-rail text-ink-secondary"
                }`}
              >
                {a.learnedFromCorrection && <Sparkles className="h-3 w-3" strokeWidth={2} />}
                {a.aliasText}
              </span>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={newAliasText}
              onChange={(e) => setNewAliasText(e.target.value)}
              placeholder={lang === "bn" ? "যেমন: choto screw / lal tel" : "Add spoken nickname..."}
              className="flex-1 h-9 px-3 rounded-lg bg-elevated border border-border-subtle text-sm"
            />
            <button
              type="button"
              onClick={async () => {
                if (!newAliasText.trim()) return;
                await onAddAlias(newAliasText);
                setNewAliasText("");
              }}
              className="h-9 px-3 rounded-lg bg-rail text-ink-primary text-xs font-semibold hover:bg-voice hover:text-ink-on-accent interactive-surface"
            >
              {lang === "bn" ? "যোগ" : "Add"}
            </button>
          </div>
        </div>

        {/* Recent Append-Only Audit History */}
        <div className="space-y-2">
          <p className="text-sm font-bold text-ink-primary">
            {lang === "bn" ? "সাম্প্রতিক ইতিহাস" : "Recent ledger events"}
          </p>
          <div className="divide-y divide-border-subtle rounded-xl border border-border-subtle overflow-hidden">
            {itemEvents.length === 0 ? (
              <p className="p-4 text-xs text-ink-muted">{lang === "bn" ? "কোনো লেনদেন নেই।" : "No events yet."}</p>
            ) : (
              itemEvents.map((ev) => (
                <div key={ev.eventId} className="px-3 py-2 bg-elevated flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-ink-primary truncate">{ev.rawTranscript || ev.eventType}</p>
                    <p className="text-ink-muted">
                      {ev.actorName} · {formatTimeAgo(ev.createdAt, lang)}
                    </p>
                  </div>
                  <span className={`font-bold tabular-nums shrink-0 ${ev.baseQtyDelta < 0 ? "text-danger" : "text-voice"}`}>
                    {ev.baseQtyDelta > 0 ? `+${formatNumber(ev.baseQtyDelta, lang)}` : formatNumber(ev.baseQtyDelta, lang)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
