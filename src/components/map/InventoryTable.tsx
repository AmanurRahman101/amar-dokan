"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowRightLeft,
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
  Trash2,
  Wrench,
  X,
} from "lucide-react";
import { useShop } from "@/components/providers/ShopProvider";
import { compressImageToWebP } from "@/lib/image/compressImage";
import { COPY, formatBdt, formatNumber, formatQty, formatTimeAgo, t } from "@/lib/i18n/strings";
import type { Item, LocationNode } from "@/lib/types";

interface InventoryTableProps {
  lowOnlyExternal?: boolean;
  onClearLowOnly?: () => void;
}

export function InventoryTable({ lowOnlyExternal = false, onClearLowOnly }: InventoryTableProps) {
  const {
    shop,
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
    setExactStock,
    createItemManual,
    saveItemEdits,
    deleteItem,
  } = useShop();

  const [selectedLocId, setSelectedLocId] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [visibleLimit, setVisibleLimit] = useState<number>(25);

  const [addingItem, setAddingItem] = useState(false);
  const [addingZone, setAddingZone] = useState(false);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);

  const isWorkshop = shop?.presetType === "auto_parts" || shop?.presetType === "hardware";

  // Add Item inline fields
  const [newName, setNewName] = useState("");
  const [newQty, setNewQty] = useState("10");
  const [newUom, setNewUom] = useState("pcs");
  const [newPrice, setNewPrice] = useState("");
  const [newLocId, setNewLocId] = useState("");
  const [newSpec, setNewSpec] = useState("");
  const [newModels, setNewModels] = useState("");
  const [newGrade, setNewGrade] = useState("");

  // Add Shelf inline fields
  const [newZoneName, setNewZoneName] = useState("");

  const anchorInputRef = useRef<HTMLInputElement | null>(null);
  const photoTargetLocRef = useRef<string | null>(null);

  // Reset filters smoothly when switching shops
  useEffect(() => {
    setSelectedLocId("all");
    setSearchQuery("");
    setSelectedItemId(null);
    setAddingItem(false);
    setAddingZone(false);
    setNewLocId("");
  }, [shop?.id]);

  const showOwnerCosts = actorRole === "owner" && ownerUnlocked;

  const activeLocation = useMemo(
    () => (selectedLocId === "all" ? null : locations.find((l) => l.id === selectedLocId) ?? null),
    [locations, selectedLocId]
  );

  const rows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const locMap = new Map(locations.map((l) => [l.id, l]));

    return items
      .map((item) => {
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
      })
      .filter(({ item, spots, itemAliases, isLow, isOut }) => {
        if (selectedLocId !== "all" && !spots.some((s) => s.locationId === selectedLocId)) {
          return false;
        }
        if (lowOnlyExternal && !isLow && !isOut) return false;
        if (!q) return true;
        return (
          item.canonicalName.toLowerCase().includes(q) ||
          item.canonicalNameBn.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          (item.facets.spec?.toLowerCase().includes(q) ?? false) ||
          (item.facets.grade?.toLowerCase().includes(q) ?? false) ||
          (item.facets.genericName?.toLowerCase().includes(q) ?? false) ||
          (item.facets.compatibleModels?.some((m) => m.toLowerCase().includes(q)) ?? false) ||
          itemAliases.some((a) => a.aliasText.toLowerCase().includes(q)) ||
          spots.some((s) => s.nameBn.toLowerCase().includes(q) || s.nameEn.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        if (a.item.id === highlightedItemId) return -1;
        if (b.item.id === highlightedItemId) return 1;
        return a.totalQty - a.item.reorderPoint - (b.totalQty - b.item.reorderPoint);
      });
  }, [aliases, balances, highlightedItemId, items, locations, lowOnlyExternal, searchQuery, selectedLocId]);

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

  const handleCreateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const targetLoc = newLocId || (selectedLocId !== "all" ? selectedLocId : locations[0]?.id ?? "");
    const price = Number(newPrice) || 0;
    const compatibleModels = newModels
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    await createItemManual({
      nameBn: newName.trim(),
      nameEn: newName.trim(),
      baseUom: newUom,
      sellPrice: price,
      buyCost: Math.round(price * 0.8),
      reorderPoint: 3,
      locationId: targetLoc,
      initialQty: Number(newQty) || 0,
      facets: {
        ...(newSpec.trim() ? { spec: newSpec.trim() } : {}),
        ...(newGrade.trim() ? { grade: newGrade.trim() } : {}),
        ...(compatibleModels.length > 0 ? { compatibleModels } : {}),
      },
    });
    setNewName("");
    setNewPrice("");
    setNewQty("10");
    setNewSpec("");
    setNewModels("");
    setNewGrade("");
    setAddingItem(false);
  };

  const handleCreateZone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newZoneName.trim()) return;
    await addLocation(newZoneName.trim(), newZoneName.trim(), "rack");
    setNewZoneName("");
    setAddingZone(false);
  };

  const visibleRows = rows.slice(0, visibleLimit);

  return (
    <section
      aria-label="Inventory Table"
      className="rounded-2xl bg-surface border border-border-subtle shadow-[var(--shadow-card)] overflow-hidden"
    >
      <input
        ref={anchorInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleAnchorFile}
        className="hidden"
      />

      {/* Single Calm Toolbar Row: Search + Shelf Dropdown + Add Button */}
      <div className="p-3 sm:px-5 sm:py-3.5 border-b border-border-subtle flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[150px]">
          <Search
            className="h-4 w-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2"
            strokeWidth={1.75}
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              shop?.presetType === "auto_parts"
                ? lang === "bn"
                  ? "পার্টস, গাড়ি বা কোড খুঁজুন..."
                  : "Search part, car model, or OEM code..."
                : lang === "bn"
                ? "মাল বা তাক খুঁজুন..."
                : "Search item or shelf..."
            }
            className="w-full h-10 pl-9 pr-8 rounded-xl bg-elevated border border-border-subtle text-sm placeholder:text-ink-muted focus:border-voice"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink-primary"
            >
              <X className="h-3.5 w-3.5" strokeWidth={2} />
            </button>
          )}
        </div>

        <div className="h-10 px-2.5 sm:px-3 rounded-xl bg-elevated border border-border-subtle focus-within:border-voice flex items-center gap-1.5 shrink-0">
          <MapPin className="h-3.5 w-3.5 text-voice shrink-0" strokeWidth={1.75} />
          <select
            aria-label={lang === "bn" ? "তাক বেছে নিন" : "Filter by shelf"}
            value={selectedLocId}
            onChange={(e) => setSelectedLocId(e.target.value)}
            className="bg-transparent text-xs sm:text-sm font-medium text-ink-primary focus:outline-none py-1 pr-1 max-w-[130px] sm:max-w-none"
          >
            <option value="all">
              {t(COPY.map.allZones, lang)} ({formatNumber(items.length, lang)})
            </option>
            {locations.map((loc) => (
              <option key={loc.id} value={loc.id}>
                {lang === "bn" ? loc.nameBn : loc.name}
              </option>
            ))}
          </select>
        </div>

        {lowOnlyExternal && onClearLowOnly && (
          <button
            type="button"
            onClick={onClearLowOnly}
            className="h-10 px-3 rounded-xl bg-warn-soft border border-warn-border text-warn-ink text-xs font-semibold inline-flex items-center gap-1 shrink-0"
          >
            <span>{lang === "bn" ? "কম স্টক" : "Low only"}</span>
            <X className="h-3.5 w-3.5" strokeWidth={2.2} />
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            setAddingItem((v) => !v);
            setAddingZone(false);
            if (!newLocId && locations[0]) setNewLocId(locations[0].id);
          }}
          className="h-10 px-3.5 sm:px-4 rounded-xl bg-voice hover:bg-voice-hover text-ink-on-accent text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 shrink-0 interactive-surface"
        >
          <Plus className="h-4 w-4" strokeWidth={2.2} />
          <span>{lang === "bn" ? "যোগ" : "Add"}</span>
        </button>
      </div>

      {/* Active Shelf Photo Anchor Strip (only appears when 1 shelf is selected) */}
      {activeLocation && (
        <div className="px-4 sm:px-5 py-2.5 bg-elevated border-b border-border-subtle flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {activeLocation.anchorPhotoUrl && (
              <img
                src={activeLocation.anchorPhotoUrl}
                alt={activeLocation.nameBn}
                className="h-9 w-11 rounded-lg object-cover border border-border-subtle shrink-0"
              />
            )}
            <p className="text-xs font-medium text-ink-secondary truncate">
              <span className="font-bold text-ink-primary">
                {lang === "bn" ? activeLocation.nameBn : activeLocation.name}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              photoTargetLocRef.current = activeLocation.id;
              anchorInputRef.current?.click();
            }}
            className="shrink-0 text-xs font-semibold text-voice hover:underline inline-flex items-center gap-1"
          >
            <Camera className="h-3.5 w-3.5" strokeWidth={1.75} />
            {activeLocation.anchorPhotoUrl ? t(COPY.map.changePhotoAnchor, lang) : t(COPY.map.addPhotoAnchor, lang)}
          </button>
        </div>
      )}

      {/* Clean Inline Add Item Form (hidden until "+ যোগ" is clicked) */}
      {addingItem && (
        <form
          onSubmit={handleCreateItem}
          className="p-4 sm:px-5 bg-elevated border-b border-border-subtle space-y-3"
        >
          <div className="grid grid-cols-12 gap-2.5">
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={
                shop?.presetType === "auto_parts"
                  ? lang === "bn"
                    ? "পার্টসের নাম (যেমন: একজিও ব্রেক প্যাড)"
                    : "Part name (e.g., Axio Brake Pad)"
                  : lang === "bn"
                  ? "মালের নাম (যেমন: চিনি / স্ক্রু)"
                  : "Item name (e.g., Sugar / Screw)"
              }
              className="col-span-12 sm:col-span-4 h-10 px-3 rounded-xl bg-surface border border-border-subtle text-sm"
            />
            <select
              value={newLocId || locations[0]?.id || ""}
              onChange={(e) => setNewLocId(e.target.value)}
              className="col-span-6 sm:col-span-3 h-10 px-2.5 rounded-xl bg-surface border border-border-subtle text-sm"
            >
              {locations.map((l) => (
                <option key={l.id} value={l.id}>
                  {lang === "bn" ? l.nameBn : l.name}
                </option>
              ))}
            </select>
            <div className="col-span-6 sm:col-span-3 flex gap-1">
              <input
                type="number"
                min={0}
                step="any"
                value={newQty}
                onChange={(e) => setNewQty(e.target.value)}
                placeholder={lang === "bn" ? "সংখ্যা" : "Qty"}
                className="w-full h-10 px-2.5 rounded-xl bg-surface border border-border-subtle text-sm font-bold tabular-nums"
              />
              <select
                value={newUom}
                onChange={(e) => setNewUom(e.target.value)}
                className="h-10 px-2 rounded-xl bg-surface border border-border-subtle text-xs"
              >
                <option value="pcs">pcs</option>
                <option value="set">set</option>
                <option value="pair">pair</option>
                <option value="can">can</option>
                <option value="kg">kg</option>
                <option value="L">L</option>
                <option value="strip">strip</option>
                <option value="ft">ft</option>
              </select>
            </div>
            <input
              type="number"
              min={0}
              step="any"
              value={newPrice}
              onChange={(e) => setNewPrice(e.target.value)}
              placeholder={lang === "bn" ? "দর ৳" : "Price ৳"}
              className="col-span-12 sm:col-span-2 h-10 px-3 rounded-xl bg-surface border border-border-subtle text-sm font-bold tabular-nums"
            />
          </div>

          {/* Optional Workshop Spec Line (auto-shown for car parts / hardware shops) */}
          {isWorkshop && (
            <div className="grid grid-cols-12 gap-2">
              <input
                type="text"
                value={newModels}
                onChange={(e) => setNewModels(e.target.value)}
                placeholder={lang === "bn" ? "গাড়ির মডেল (ঐচ্ছিক: Axio, Noah)" : "Car models (optional: Axio, Noah)"}
                className="col-span-12 sm:col-span-5 h-9 px-3 rounded-xl bg-surface border border-border-subtle text-xs"
              />
              <input
                type="text"
                value={newSpec}
                onChange={(e) => setNewSpec(e.target.value)}
                placeholder={lang === "bn" ? "পার্ট কোড (যেমন: 90915-YZZE1)" : "OEM / Part code (e.g., 90915-YZZE1)"}
                className="col-span-6 sm:col-span-4 h-9 px-3 rounded-xl bg-surface border border-border-subtle text-xs"
              />
              <input
                type="text"
                value={newGrade}
                onChange={(e) => setNewGrade(e.target.value)}
                placeholder={lang === "bn" ? "মান (জেনুইন / রিকন্ডিশন)" : "Grade (OEM / Recond)"}
                className="col-span-6 sm:col-span-3 h-9 px-3 rounded-xl bg-surface border border-border-subtle text-xs"
              />
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setAddingZone(true);
                setAddingItem(false);
              }}
              className="text-xs font-semibold text-voice hover:underline"
            >
              {lang === "bn" ? "+ নতুন তাক / বিন তৈরি করুন" : "+ Add a new rack / bin"}
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAddingItem(false)}
                className="h-9 px-3.5 rounded-xl bg-rail text-ink-secondary text-xs font-semibold"
              >
                {lang === "bn" ? "বাতিল" : "Cancel"}
              </button>
              <button
                type="submit"
                className="h-9 px-4 rounded-xl bg-voice text-ink-on-accent text-xs font-semibold inline-flex items-center gap-1"
              >
                <Check className="h-3.5 w-3.5" strokeWidth={2.2} />
                {lang === "bn" ? "সেভ করুন" : "Save"}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Clean Inline Add Shelf Form */}
      {addingZone && (
        <form
          onSubmit={handleCreateZone}
          className="p-4 sm:px-5 bg-elevated border-b border-border-subtle flex flex-wrap items-center gap-2"
        >
          <input
            type="text"
            required
            value={newZoneName}
            onChange={(e) => setNewZoneName(e.target.value)}
            placeholder={
              lang === "bn"
                ? "নতুন তাক বা বিনের নাম (যেমন: লোহার র‍্যাক ২ / ড্রয়ার ৪)"
                : "New rack or bin name (e.g., Steel Rack 2 / Bin 4)"
            }
            className="flex-1 min-w-[200px] h-10 px-3 rounded-xl bg-surface border border-border-subtle text-sm"
          />
          <button
            type="button"
            onClick={() => setAddingZone(false)}
            className="h-10 px-3 rounded-xl bg-rail text-ink-secondary text-xs font-semibold"
          >
            {lang === "bn" ? "বাতিল" : "Cancel"}
          </button>
          <button
            type="submit"
            className="h-10 px-4 rounded-xl bg-voice text-ink-on-accent text-xs font-semibold"
          >
            {lang === "bn" ? "তাক যোগ করুন" : "Save spot"}
          </button>
        </form>
      )}

      {/* MINIMAL, ULTRA-DISTINCT 3-COLUMN TABLE: NAME | PRICE | QUANTITY (Always visible on mobile & desktop!) */}
      {visibleRows.length === 0 ? (
        <div className="p-10 text-center space-y-2">
          <Package className="h-7 w-7 text-ink-muted mx-auto" strokeWidth={1.5} />
          <p className="text-sm font-semibold text-ink-primary">
            {lang === "bn" ? "কোনো মাল পাওয়া যায়নি" : "No matching items"}
          </p>
          <p className="text-xs text-ink-muted">
            {lang === "bn"
              ? "উপরে “বলুন” চেপে কথা বলুন অথবা “+ যোগ” চাপুন।"
              : "Tap “Speak” above or press “+ Add”."}
          </p>
        </div>
      ) : (
        <table className="w-full table-fixed sm:table-auto border-collapse text-left">
          <thead>
            <tr className="border-b border-border-subtle text-[11px] sm:text-xs text-ink-muted bg-elevated/70">
              <th className="py-2.5 pl-3.5 sm:pl-5 pr-2 font-semibold">
                {lang === "bn" ? "নাম" : "Name"}
              </th>
              <th className="w-[74px] sm:w-[110px] py-2.5 px-2 sm:px-3 text-right font-semibold">
                {lang === "bn" ? "দর" : "Price"}
              </th>
              <th className="w-[118px] sm:w-[158px] py-2.5 pl-1 pr-3.5 sm:pr-5 text-right font-semibold">
                {lang === "bn" ? "স্টক" : "Qty"}
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-border-subtle">
            {visibleRows.map(({ item, totalQty, activeLocQty, spots, isOut, isLow }) => {
              const qtyShown = selectedLocId === "all" ? totalQty : activeLocQty;
              const highlighted = highlightedItemId === item.id;
              const primarySpot = spots[0]
                ? lang === "bn"
                  ? spots[0].nameBn
                  : spots[0].nameEn
                : lang === "bn"
                ? "তাক নেই"
                : "No spot";
              const extraSpotsCount = spots.length > 1 ? spots.length - 1 : 0;

              return (
                <tr
                  key={item.id}
                  className={`group hover:bg-elevated/85 interactive-surface ${
                    highlighted ? "bg-voice-soft map-highlight-pulse" : ""
                  }`}
                >
                  {/* COL 1 — DISTINCT NAME (+ ultra-minimal 1 short spot cue) */}
                  <td className="py-3 pl-3.5 sm:pl-5 pr-2 align-middle">
                    <button
                      type="button"
                      onClick={() => setSelectedItemId(item.id)}
                      className="text-left block w-full min-w-0"
                    >
                      <p className="text-[14px] sm:text-[15px] font-semibold text-ink-primary group-hover:text-voice transition-colors truncate leading-snug">
                        {lang === "bn" ? item.canonicalNameBn : item.canonicalName}
                      </p>
                      <p className="text-[11px] sm:text-xs text-ink-muted truncate mt-0.5 leading-tight">
                        {primarySpot}
                        {extraSpotsCount > 0 ? ` +${formatNumber(extraSpotsCount, lang)}` : ""}
                      </p>
                    </button>
                  </td>

                  {/* COL 2 — DISTINCT PRICE (always visible, crisp cerulean numeric lane) */}
                  <td className="py-3 px-2 sm:px-3 text-right align-middle whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setSelectedItemId(item.id)}
                      className="text-[13px] sm:text-[15px] font-bold text-voice tabular-nums hover:underline"
                    >
                      {item.sellPrice > 0 ? formatBdt(item.sellPrice, lang) : "—"}
                    </button>
                  </td>

                  {/* COL 3 — DISTINCT QUANTITY BADGE + QUIET STEPPERS */}
                  <td className="py-3 pl-1 pr-3.5 sm:pr-5 text-right align-middle whitespace-nowrap">
                    <div className="inline-flex items-center justify-end gap-1 sm:gap-1.5">
                      <button
                        type="button"
                        onClick={() => quickAdjustStock(item, -1, selectedLocId)}
                        aria-label={`Sell 1 ${item.canonicalName}`}
                        className="h-6 w-6 sm:h-7 sm:w-7 rounded-full border border-border-subtle hover:border-danger hover:bg-danger-soft hover:text-danger text-ink-muted flex items-center justify-center shrink-0 interactive-surface"
                      >
                        <Minus className="h-3 w-3 sm:h-3.5 sm:w-3.5" strokeWidth={2.2} />
                      </button>

                      <button
                        type="button"
                        onClick={() => setSelectedItemId(item.id)}
                        className={`min-w-[52px] sm:min-w-[64px] text-center px-2 py-1 rounded-lg text-xs sm:text-[13px] font-bold tabular-nums border ${
                          isOut
                            ? "bg-danger-soft border-danger-border text-danger-ink"
                            : isLow
                            ? "bg-warn-soft border-warn-border text-warn-ink"
                            : "bg-rail/80 border-border-subtle text-ink-primary"
                        }`}
                      >
                        {formatQty(qtyShown, item.baseUom, lang)}
                      </button>

                      <button
                        type="button"
                        onClick={() => quickAdjustStock(item, 1, selectedLocId)}
                        aria-label={`Add 1 ${item.canonicalName}`}
                        className="h-6 w-6 sm:h-7 sm:w-7 rounded-full border border-border-subtle hover:border-ok hover:bg-ok-soft hover:text-ok text-ink-muted flex items-center justify-center shrink-0 interactive-surface"
                      >
                        <Plus className="h-3 w-3 sm:h-3.5 sm:w-3.5" strokeWidth={2.2} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      {rows.length > visibleLimit && (
        <div className="px-5 py-3 bg-elevated border-t border-border-subtle flex items-center justify-between text-xs">
          <span className="text-ink-muted tabular-nums">
            {formatNumber(visibleRows.length, lang)} / {formatNumber(rows.length, lang)}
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

      {/* Clean Slide-Over Item Detail & Edit Drawer */}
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
          onSetExactStock={(locId, qty) => setExactStock(selectedItemData.item, locId, qty)}
          onAddAlias={(phrase) => addAliasManual(selectedItemData.item.id, phrase)}
          onTransfer={(fromLocId, toLocId, qty) =>
            commitQuickTransfer(selectedItemData.item.id, fromLocId, toLocId, qty, selectedItemData.item.baseUom)
          }
          onDelete={async () => {
            await deleteItem(selectedItemData.item.id);
            setSelectedItemId(null);
          }}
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
    patch: Partial<
      Pick<Item, "canonicalName" | "canonicalNameBn" | "sellPrice" | "buyCost" | "reorderPoint" | "facets">
    >
  ) => Promise<void>;
  onSetExactStock: (locationId: string, exactQty: number) => Promise<void>;
  onAddAlias: (phrase: string) => Promise<void>;
  onTransfer: (fromLocId: string, toLocId: string, qty: number) => Promise<void>;
  onDelete: () => Promise<void>;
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
  onSetExactStock,
  onAddAlias,
  onTransfer,
  onDelete,
  onClose,
}: ItemDetailDrawerProps) {
  const [editing, setEditing] = useState(false);
  const [editNameBn, setEditNameBn] = useState(item.canonicalNameBn);
  const [editSellPrice, setEditSellPrice] = useState(String(item.sellPrice));
  const [editBuyCost, setEditBuyCost] = useState(String(item.buyCost));
  const [editReorder, setEditReorder] = useState(String(item.reorderPoint));
  const [editSpec, setEditSpec] = useState(item.facets.spec ?? "");
  const [editGrade, setEditGrade] = useState(item.facets.grade ?? "");
  const [editModels, setEditModels] = useState(item.facets.compatibleModels?.join(", ") ?? "");

  const [newAliasText, setNewAliasText] = useState("");
  const [transferQty, setTransferQty] = useState("1");
  const [overrideLocId, setOverrideLocId] = useState<string | null>(null);
  const [overrideQty, setOverrideQty] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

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
  const hasPartMeta = Boolean(
    item.facets.spec || item.facets.grade || (item.facets.compatibleModels?.length ?? 0) > 0
  );

  const drawerMarkup = (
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
            <h3 className="font-display text-xl font-semibold text-ink-primary truncate">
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

        {editing ? (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const parsedModels = editModels
                .split(",")
                .map((m) => m.trim())
                .filter(Boolean);
              await onSaveEdits({
                canonicalNameBn: editNameBn.trim() || item.canonicalNameBn,
                sellPrice: Number(editSellPrice) || 0,
                buyCost: showCost ? Number(editBuyCost) || 0 : item.buyCost,
                reorderPoint: Number(editReorder) || 0,
                facets: {
                  ...item.facets,
                  spec: editSpec.trim() || undefined,
                  grade: editGrade.trim() || undefined,
                  compatibleModels: parsedModels.length > 0 ? parsedModels : undefined,
                },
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
              <div>
                <label className="block text-xs font-medium text-ink-muted mb-1">
                  {lang === "bn" ? "পার্ট কোড / স্পেক" : "Part code / Spec"}
                </label>
                <input
                  type="text"
                  value={editSpec}
                  onChange={(e) => setEditSpec(e.target.value)}
                  placeholder="90915-YZZE1"
                  className="w-full h-9 px-3 rounded-lg bg-surface border border-border-subtle text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-muted mb-1">
                  {lang === "bn" ? "মান / কন্ডিশন" : "Grade / Condition"}
                </label>
                <input
                  type="text"
                  value={editGrade}
                  onChange={(e) => setEditGrade(e.target.value)}
                  placeholder="OEM / Recond"
                  className="w-full h-9 px-3 rounded-lg bg-surface border border-border-subtle text-xs"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-medium text-ink-muted mb-1">
                  {lang === "bn" ? "কোন গাড়িতে লাগে (কমা দিয়ে)" : "Compatible vehicles (comma-separated)"}
                </label>
                <input
                  type="text"
                  value={editModels}
                  onChange={(e) => setEditModels(e.target.value)}
                  placeholder="Toyota Axio, Fielder, Allion"
                  className="w-full h-9 px-3 rounded-lg bg-surface border border-border-subtle text-xs"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(false)} className="px-3 py-1.5 rounded-lg bg-rail text-xs font-semibold">
                {lang === "bn" ? "বাতিল" : "Cancel"}
              </button>
              <button type="submit" className="px-3.5 py-1.5 rounded-lg bg-voice text-ink-on-accent text-xs font-semibold">
                {lang === "bn" ? "সেভ করুন" : "Save"}
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-xl bg-elevated border border-border-subtle p-3">
                <p className="text-xs text-ink-muted">{lang === "bn" ? "মোট স্টক" : "Total stock"}</p>
                <p className="text-base font-bold tabular-nums mt-0.5">{formatQty(totalQty, item.baseUom, lang)}</p>
              </div>
              <div className="rounded-xl bg-elevated border border-border-subtle p-3">
                <p className="text-xs text-ink-muted">{lang === "bn" ? "বিক্রি দর" : "Sell price"}</p>
                <p className="text-base font-bold text-voice tabular-nums mt-0.5">{formatBdt(item.sellPrice, lang)}</p>
              </div>
              <div className="rounded-xl bg-elevated border border-border-subtle p-3">
                <p className="text-xs text-ink-muted">{lang === "bn" ? "কেনা দর" : "Buy cost"}</p>
                <p className="text-base font-bold tabular-nums mt-0.5">
                  {showCost ? formatBdt(item.buyCost, lang) : "PIN"}
                </p>
              </div>
            </div>

            {hasPartMeta && (
              <div className="rounded-xl bg-elevated border border-border-subtle p-3 space-y-1.5 text-xs">
                <p className="font-bold text-ink-primary flex items-center gap-1.5">
                  <Wrench className="h-3.5 w-3.5 text-voice" strokeWidth={1.9} />
                  {lang === "bn" ? "পার্টস ও গাড়ির তথ্য" : "Part & fitment details"}
                </p>
                {item.facets.spec && (
                  <p className="text-ink-secondary">
                    <span className="text-ink-muted">{lang === "bn" ? "কোড/স্পেক: " : "Code/Spec: "}</span>
                    <strong className="font-semibold text-ink-primary tabular-nums">{item.facets.spec}</strong>
                  </p>
                )}
                {item.facets.grade && (
                  <p className="text-ink-secondary">
                    <span className="text-ink-muted">{lang === "bn" ? "মান: " : "Grade: "}</span>
                    <strong className="font-semibold text-ink-primary">{item.facets.grade}</strong>
                  </p>
                )}
                {item.facets.compatibleModels && item.facets.compatibleModels.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {item.facets.compatibleModels.map((model) => (
                      <span
                        key={model}
                        className="px-2 py-0.5 rounded-md bg-surface border border-border-subtle text-[11px] font-medium text-ink-secondary"
                      >
                        {model}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        <div className="space-y-2">
          <p className="text-sm font-bold text-ink-primary">
            {lang === "bn" ? "দোকানের যেসব জায়গায় আছে" : "Physical spots"}
          </p>
          <div className="space-y-2">
            {spots.map((s) => (
              <div
                key={s.locationId}
                className="rounded-xl bg-elevated border border-border-subtle p-3 space-y-2"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <MapPin className="h-4 w-4 text-voice shrink-0" strokeWidth={2} />
                    <p className="text-sm font-semibold truncate">
                      {lang === "bn" ? s.location?.nameBn : s.location?.name}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-sm font-bold tabular-nums">
                      {formatQty(s.qty, item.baseUom, lang)}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (overrideLocId === s.locationId) {
                          setOverrideLocId(null);
                        } else {
                          setOverrideLocId(s.locationId);
                          setOverrideQty(String(s.qty));
                        }
                      }}
                      className="text-[11px] font-semibold text-voice hover:underline"
                    >
                      {lang === "bn" ? "সংশোধন" : "Set"}
                    </button>
                  </div>
                </div>

                {overrideLocId === s.locationId && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const val = Number(overrideQty);
                      if (Number.isNaN(val) || val < 0) return;
                      await onSetExactStock(s.locationId, val);
                      setOverrideLocId(null);
                    }}
                    className="flex items-center gap-2 pt-1"
                  >
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={overrideQty}
                      onChange={(e) => setOverrideQty(e.target.value)}
                      className="flex-1 h-8 px-2.5 rounded-lg bg-surface border border-border-strong text-sm font-bold tabular-nums"
                    />
                    <button
                      type="submit"
                      className="h-8 px-3 rounded-lg bg-voice text-ink-on-accent text-xs font-semibold"
                    >
                      {lang === "bn" ? "সেভ" : "Save"}
                    </button>
                  </form>
                )}
              </div>
            ))}
          </div>

          {locations.length > 1 && primarySpotId && (
            <div className="rounded-xl bg-rail p-3 space-y-2">
              <p className="text-xs font-semibold text-ink-secondary flex items-center gap-1.5">
                <ArrowRightLeft className="h-3.5 w-3.5 text-voice" strokeWidth={2} />
                {lang === "bn" ? "অন্য জায়গায় সরান" : "Move between spots"}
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
                  className="h-9 px-3 rounded-lg bg-voice text-ink-on-accent text-xs font-semibold"
                >
                  {lang === "bn" ? "সরান" : "Move"}
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="space-y-2">
          <p className="text-sm font-bold text-ink-primary flex items-center gap-1.5">
            <Tag className="h-4 w-4 text-voice" strokeWidth={1.75} />
            {lang === "bn" ? "ভয়েস ডাকনাম" : "Voice aliases"}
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
              placeholder={lang === "bn" ? "নতুন ডাকনাম যোগ করুন..." : "Add spoken nickname..."}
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

        <div className="space-y-2">
          <p className="text-sm font-bold text-ink-primary">
            {lang === "bn" ? "সাম্প্রতিক ইতিহাস" : "Recent history"}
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
                  <span className={`font-bold tabular-nums shrink-0 ${ev.baseQtyDelta < 0 ? "text-danger" : "text-ok"}`}>
                    {ev.baseQtyDelta > 0 ? `+${formatNumber(ev.baseQtyDelta, lang)}` : formatNumber(ev.baseQtyDelta, lang)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Clean 2-Tap Delete Item Footer */}
        <div className="pt-2 border-t border-border-subtle flex items-center justify-end gap-2">
          {confirmDelete ? (
            <>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="px-3 py-1.5 rounded-lg bg-rail text-xs font-semibold text-ink-secondary"
              >
                {lang === "bn" ? "থাক" : "Cancel"}
              </button>
              <button
                type="button"
                onClick={onDelete}
                className="px-3.5 py-1.5 rounded-lg bg-danger text-ink-on-accent text-xs font-bold"
              >
                {lang === "bn" ? "হ্যাঁ, মুছুন" : "Yes, delete"}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-ink-muted hover:text-danger hover:bg-danger-soft inline-flex items-center gap-1.5 interactive-surface"
            >
              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.8} />
              {lang === "bn" ? "তালিকা থেকে মুছুন" : "Remove item"}
            </button>
          )}
        </div>
      </div>
    </div>
  );

  if (typeof document === "undefined") return drawerMarkup;
  return createPortal(drawerMarkup, document.body);
}
