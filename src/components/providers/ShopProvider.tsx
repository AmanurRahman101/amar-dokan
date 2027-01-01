"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import {
  commitActionLine,
  createFreshShop,
  createManualItem,
  db,
  deleteItemById,
  ensureInitialShop,
  generateUuidV7,
  importInventoryFromCsv,
  learnItemAlias,
  loadShopSnapshot,
  markEventsSynced,
  resolvePendingDraft,
  saveLocationAnchorPhoto,
  savePendingDraft,
  seedDemoShop,
  undoInventoryEvent,
  updateItemDetails,
  updateShopSettings,
  wipeShopData,
} from "@/lib/db/dexie";
import type { DemoPresetId } from "@/lib/db/presets";
import { formatBdt, formatNumber, formatQty } from "@/lib/i18n/strings";
import { parseLocalUtterance } from "@/lib/ai/localParser";
import { buildCompactCatalogContext, searchTopKCatalog } from "@/lib/search/catalogSearch";
import {
  playAttentionTone,
  playCommitChime,
  playUndoTone,
  speakReply,
  type RecordedClip,
} from "@/lib/audio/voiceEngine";

const IS_STATIC_EXPORT = process.env.NEXT_PUBLIC_STATIC_EXPORT === "true";
const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "";
const BASE_PATH = IS_STATIC_EXPORT ? process.env.NEXT_PUBLIC_BASE_PATH || "" : "";
const BROWSER_GEMINI_KEY_STORAGE = "amar_dokan_browser_gemini_key";

export function getBrowserGeminiKey(): string {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem(BROWSER_GEMINI_KEY_STORAGE) || "";
}

export function setBrowserGeminiKey(key: string): void {
  if (typeof window === "undefined") return;
  const trimmed = key.trim();
  if (trimmed) {
    window.localStorage.setItem(BROWSER_GEMINI_KEY_STORAGE, trimmed);
  } else {
    window.localStorage.removeItem(BROWSER_GEMINI_KEY_STORAGE);
  }
}

async function callBrowserGeminiVoice(params: {
  apiKey: string;
  audioBase64?: string;
  mimeType?: string;
  transcriptText?: string;
  catalogContext: string;
  audioSeconds?: number;
}): Promise<ParsedVoiceResponse | null> {
  const started = Date.now();
  const model = "gemini-3.1-flash-lite";
  const parts: Array<Record<string, unknown>> = [
    { text: `SHOP CATALOG CONTEXT:\n${params.catalogContext}` },
  ];
  if (params.audioBase64 && params.mimeType) {
    parts.push({ inlineData: { mimeType: params.mimeType, data: params.audioBase64 } });
    parts.push({ text: "Transcribe and parse this Bangladeshi shopkeeper voice clip into JSON." });
  } else if (params.transcriptText) {
    parts.push({ text: `UTTERANCE: ${params.transcriptText}` });
  } else {
    return null;
  }

  const sys = `You are Amar Dokan, a Bangladeshi shop assistant managing a spatial inventory map and baki khata.
Understand Bangla, Banglish, regional dialects, and English. Normalize BD units (paoa=0.25, adha=0.5, der=1.5, arai=2.5, hali=4, dojon=12, mon=40kg).
Only use itemId/locationId from SHOP CATALOG CONTEXT. If ambiguous (e.g., 1L vs 2L), set confidenceBand="low" with candidateOptions.
Return JSON: {"transcript":"","intent":"setup_add|sale|baki_sale|baki_pay|restock|transfer|return_in|damage|override|query|undo|unknown","confidence":0.9,"confidenceBand":"high|medium|low","replyBn":"","replyEn":"","lines":[{"id":"l1","eventType":"sale","itemId":"","itemName":"","locationId":"","locationName":"","qty":1,"uom":"pcs","unitPrice":0,"partyName":"","bakiAmount":0}]}`;

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(params.apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: sys }] },
        contents: [{ role: "user", parts }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: "application/json",
          thinkingConfig: { thinkingBudget: 0 },
        },
      }),
    }
  );
  if (!res.ok) return null;
  const json = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
  };
  const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) return null;
  const parsed = JSON.parse(text) as Omit<ParsedVoiceResponse, "telemetry">;
  const inTok = json.usageMetadata?.promptTokenCount ?? 800;
  const outTok = json.usageMetadata?.candidatesTokenCount ?? 60;
  const audTok = Math.round((params.audioSeconds ?? 0) * 32);
  const usd = (audTok * 0.5 + Math.max(0, inTok - audTok) * 0.25 + outTok * 1.5) / 1_000_000;
  return {
    ...parsed,
    lines: Array.isArray(parsed.lines) ? parsed.lines : [],
    telemetry: {
      provider: "gemini-3.1-flash-lite",
      inputTokens: inTok,
      outputTokens: outTok,
      audioSeconds: params.audioSeconds,
      estimatedBdt: Number((usd * 125.34).toFixed(4)),
      latencyMs: Date.now() - started,
    },
  };
}
import type {
  ActorRole,
  DraftActionLine,
  InventoryEvent,
  Item,
  ItemAlias,
  Lang,
  LocationNode,
  ParsedVoiceResponse,
  Party,
  PendingDraft,
  Shop,
  ShopArchetypeId,
  StockBalance,
  TokenTelemetry,
} from "@/lib/types";

interface UndoBannerState {
  eventId: string;
  labelBn: string;
  labelEn: string;
  key: number;
}

interface ShopContextValue {
  ready: boolean;
  shop: Shop | null;
  locations: LocationNode[];
  items: Item[];
  aliases: ItemAlias[];
  parties: Party[];
  balances: StockBalance[];
  events: InventoryEvent[];
  drafts: PendingDraft[];
  lang: Lang;
  setLang: (l: Lang) => void;
  actorRole: ActorRole;
  actorName: string;
  setStaffMode: (staffName?: string) => void;
  ownerUnlocked: boolean;
  unlockOwner: (pin: string) => boolean;
  lockOwner: () => void;
  ttsEnabled: boolean;
  setTtsEnabled: (v: boolean) => void;
  online: boolean;
  pendingSyncCount: number;
  isProcessingVoice: boolean;
  undoBanner: UndoBannerState | null;
  dismissUndoBanner: () => void;
  activeQueryResult: ParsedVoiceResponse | null;
  clearQueryResult: () => void;
  highlightedLocationId: string | null;
  highlightedItemId: string | null;
  highlightOnMap: (locationId?: string | null, itemId?: string | null) => void;
  lastTelemetry: TokenTelemetry | null;
  runtimeHealth: {
    voiceProvider: string;
    sarvamRescueEnabled: boolean;
    supabaseSyncEnabled: boolean;
  } | null;
  refresh: () => Promise<void>;
  processUtterance: (input: { clip?: RecordedClip; text?: string }) => Promise<ParsedVoiceResponse | null>;
  processPhoto: (params: {
    base64: string;
    dataUrl: string;
    mimeType: string;
    trigger: "challan_ocr" | "part_match" | "label_read" | "variant_ref" | "rack_anchor";
    targetLocationId?: string;
  }) => Promise<void>;
  approveDraft: (draft: PendingDraft, editedLines?: DraftActionLine[], learnPhrase?: string) => Promise<void>;
  discardDraft: (draftId: string) => Promise<void>;
  chooseClarifyOption: (draft: PendingDraft, lineIndex: number, chosenItemId: string) => Promise<void>;
  undoEventById: (eventId: string) => Promise<void>;
  switchDemoPreset: (preset: DemoPresetId) => Promise<void>;
  createNewShop: (params: { name: string; nameBn: string; presetType: ShopArchetypeId; ownerPin?: string }) => Promise<void>;
  addLocation: (nameBn: string, nameEn: string, zoneType: LocationNode["zoneType"]) => Promise<void>;
  setLocationPhoto: (locationId: string, dataUrl: string) => Promise<void>;
  addAliasManual: (itemId: string, phrase: string) => Promise<void>;
  recordBakiCollection: (party: Party, amount: number) => Promise<void>;
  commitQuickTransfer: (itemId: string, fromLocId: string, toLocId: string, qty: number, uom: string) => Promise<void>;
  commitSpotCheck: (locationId: string, entries: Array<{ itemId: string; itemName: string; countedQty: number; uom: string }>) => Promise<void>;
  quickAdjustStock: (item: Item, delta: 1 | -1, preferredLocationId?: string) => Promise<void>;
  setExactStock: (item: Item, locationId: string, exactQty: number) => Promise<void>;
  createItemManual: (params: {
    nameBn: string;
    nameEn?: string;
    category?: string;
    baseUom: string;
    sellPrice: number;
    buyCost: number;
    reorderPoint: number;
    locationId: string;
    initialQty: number;
    facets?: Item["facets"];
  }) => Promise<void>;
  saveItemEdits: (
    itemId: string,
    patch: Partial<Pick<Item, "canonicalName" | "canonicalNameBn" | "category" | "baseUom" | "sellPrice" | "buyCost" | "reorderPoint" | "facets">>
  ) => Promise<void>;
  deleteItem: (itemId: string) => Promise<void>;
  saveShopProfile: (patch: { name?: string; nameBn?: string; ownerPin?: string }) => Promise<void>;
  importCsvText: (csvText: string) => Promise<number>;
  wipeActiveShop: () => Promise<void>;
}

const ShopContext = createContext<ShopContextValue | null>(null);

export function ShopProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [shop, setShop] = useState<Shop | null>(null);
  const [locations, setLocations] = useState<LocationNode[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [aliases, setAliases] = useState<ItemAlias[]>([]);
  const [parties, setParties] = useState<Party[]>([]);
  const [balances, setBalances] = useState<StockBalance[]>([]);
  const [events, setEvents] = useState<InventoryEvent[]>([]);
  const [drafts, setDrafts] = useState<PendingDraft[]>([]);

  const [lang, setLangState] = useState<Lang>("bn");
  const [actorRole, setActorRole] = useState<ActorRole>("owner");
  const [actorName, setActorName] = useState<string>("মালিক");
  const [ownerUnlocked, setOwnerUnlocked] = useState<boolean>(false);
  const [ttsEnabled, setTtsEnabled] = useState<boolean>(true);
  const [online, setOnline] = useState<boolean>(true);
  const [isProcessingVoice, setIsProcessingVoice] = useState<boolean>(false);
  const [undoBanner, setUndoBanner] = useState<UndoBannerState | null>(null);
  const [activeQueryResult, setActiveQueryResult] = useState<ParsedVoiceResponse | null>(null);
  const [highlightedLocationId, setHighlightedLocationId] = useState<string | null>(null);
  const [highlightedItemId, setHighlightedItemId] = useState<string | null>(null);
  const [lastTelemetry, setLastTelemetry] = useState<TokenTelemetry | null>(null);
  const [runtimeHealth, setRuntimeHealth] = useState<{
    voiceProvider: string;
    sarvamRescueEnabled: boolean;
    supabaseSyncEnabled: boolean;
  } | null>(null);

  const undoTimerRef = useRef<number | null>(null);
  const activeShopIdRef = useRef<string | null>(null);

  const refreshById = useCallback(async (shopId: string) => {
    const snap = await loadShopSnapshot(shopId);
    setShop(snap.shop);
    setLocations(snap.locations);
    setItems(snap.items);
    setAliases(snap.aliases);
    setParties(snap.parties);
    setBalances(snap.balances);
    setEvents(snap.events);
    setDrafts(snap.drafts);
    activeShopIdRef.current = shopId;
  }, []);

  const refresh = useCallback(async () => {
    if (activeShopIdRef.current) {
      await refreshById(activeShopIdRef.current);
    }
  }, [refreshById]);

  useEffect(() => {
    let active = true;
    ensureInitialShop().then(async (initial) => {
      if (!active) return;
      await refreshById(initial.id);
      setLangState(initial.language || "bn");
      setReady(true);
    });

    // Register lightweight PWA service worker respecting GitHub Pages basePath
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register(`${BASE_PATH}/sw.js`).catch(() => undefined);
    }

    // Check backend capabilities (skip /api/health on pure static GitHub Pages to avoid 404s)
    if (!IS_STATIC_EXPORT || API_BASE) {
      fetch(`${API_BASE}/api/health`)
        .then((r) => (r.ok ? r.json() : null))
        .then((h) => {
          if (active && h) setRuntimeHealth(h);
        })
        .catch(() => undefined);
    } else {
      const hasByok = Boolean(getBrowserGeminiKey());
      setRuntimeHealth({
        voiceProvider: hasByok ? "gemini-3.1-flash-lite (browser key)" : "local-browser-pwa",
        sarvamRescueEnabled: false,
        supabaseSyncEnabled: false,
      });
    }

    const syncOnlineState = () => setOnline(navigator.onLine);
    syncOnlineState();
    window.addEventListener("online", syncOnlineState);
    window.addEventListener("offline", syncOnlineState);
    return () => {
      active = false;
      window.removeEventListener("online", syncOnlineState);
      window.removeEventListener("offline", syncOnlineState);
    };
  }, [refreshById]);

  // Flush unsynced offline events whenever connection returns (when backend API exists)
  useEffect(() => {
    if (!online || !shop) return;
    const unsynced = events.filter((e) => !e.synced);
    if (unsynced.length === 0) return;
    if (IS_STATIC_EXPORT && !API_BASE) {
      markEventsSynced(unsynced.map((e) => e.eventId)).then(() => refresh()).catch(() => undefined);
      return;
    }

    fetch(`${API_BASE}/api/sync`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ events: unsynced }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then(async (data: { syncedIds?: string[] } | null) => {
        if (data?.syncedIds?.length) {
          await markEventsSynced(data.syncedIds);
          await refresh();
        }
      })
      .catch(() => undefined);
  }, [online, shop, events, refresh]);

  const setLang = useCallback(
    (next: Lang) => {
      setLangState(next);
      if (shop) {
        db.shops.update(shop.id, { language: next }).catch(() => undefined);
      }
    },
    [shop]
  );

  const showUndo = useCallback((eventId: string, labelBn: string, labelEn: string) => {
    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
    setUndoBanner({ eventId, labelBn, labelEn, key: Date.now() });
    undoTimerRef.current = window.setTimeout(() => {
      setUndoBanner(null);
    }, 10_000);
  }, []);

  const dismissUndoBanner = useCallback(() => {
    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
    setUndoBanner(null);
  }, []);

  const highlightOnMap = useCallback((locationId?: string | null, itemId?: string | null) => {
    setHighlightedLocationId(locationId ?? null);
    setHighlightedItemId(itemId ?? null);
  }, []);

  const setStaffMode = useCallback((staffName = "সজীব (কর্মচারী)") => {
    setActorRole("staff");
    setActorName(staffName);
    setOwnerUnlocked(false);
  }, []);

  const unlockOwner = useCallback(
    (pin: string) => {
      const expected = shop?.ownerPin || "1234";
      if (pin === expected) {
        setActorRole("owner");
        setActorName("মালিক");
        setOwnerUnlocked(true);
        return true;
      }
      return false;
    },
    [shop]
  );

  const lockOwner = useCallback(() => {
    setOwnerUnlocked(false);
  }, []);

  const undoEventById = useCallback(
    async (eventId: string) => {
      const res = await undoInventoryEvent(eventId, actorName, actorRole);
      if (res) {
        playUndoTone();
        dismissUndoBanner();
        await refresh();
        speakReply(lang === "bn" ? "বাতিল করা হয়েছে।" : "Undone.", lang, ttsEnabled);
      }
    },
    [actorName, actorRole, dismissUndoBanner, lang, refresh, ttsEnabled]
  );

  const processUtterance = useCallback(
    async (input: { clip?: RecordedClip; text?: string }): Promise<ParsedVoiceResponse | null> => {
      if (!shop) return null;
      setIsProcessingVoice(true);
      setActiveQueryResult(null);

      try {
        const transcriptText = input.text?.trim() || input.clip?.liveTranscript?.trim() || "";
        let parsed: ParsedVoiceResponse;

        if (online && (!IS_STATIC_EXPORT || API_BASE)) {
          try {
            const res = await fetch(`${API_BASE}/api/voice`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                audioBase64: input.clip?.base64,
                mimeType: input.clip?.mimeType,
                audioSeconds: input.clip?.durationSec,
                transcriptText,
                items,
                aliases,
                locations,
                balances,
                parties,
              }),
            });
            if (!res.ok) throw new Error("Voice API error");
            parsed = (await res.json()) as ParsedVoiceResponse;
          } catch {
            // Graceful fallback to local parser if network hiccups
            parsed = parseLocalUtterance(transcriptText, {
              items,
              aliases,
              locations,
              balances,
              parties,
              audioSeconds: input.clip?.durationSec,
            });
          }
        } else {
          // Pure static PWA (GitHub Pages) or offline mode:
          // Use optional browser-stored Gemini key if configured, otherwise instant local Bangla parser!
          const browserKey = online ? getBrowserGeminiKey() : "";
          let browserAi: ParsedVoiceResponse | null = null;
          if (browserKey && (input.clip?.base64 || transcriptText)) {
            try {
              const topK = searchTopKCatalog(transcriptText, items, aliases, locations, balances, 8);
              const catalogContext = buildCompactCatalogContext(topK, locations, parties);
              browserAi = await callBrowserGeminiVoice({
                apiKey: browserKey,
                audioBase64: input.clip?.base64,
                mimeType: input.clip?.mimeType,
                transcriptText,
                catalogContext,
                audioSeconds: input.clip?.durationSec,
              });
            } catch {
              browserAi = null;
            }
          }
          parsed =
            browserAi ??
            parseLocalUtterance(transcriptText, {
              items,
              aliases,
              locations,
              balances,
              parties,
              audioSeconds: input.clip?.durationSec,
            });
        }

        // Acoustic noise downgrade: noisy audio never auto-commits blindly
        if (input.clip && input.clip.avgNoiseFloor > 0.36 && parsed.confidenceBand === "high" && parsed.lines.length > 0) {
          parsed.confidenceBand = "medium";
          parsed.confidence = Math.min(parsed.confidence, 0.72);
        }

        setLastTelemetry(parsed.telemetry);

        // Route by intent & 3-band confidence guardrail
        if (parsed.intent === "undo") {
          const latest = events.find((e) => !e.isReversed && e.eventType !== "undo");
          if (latest) {
            await undoEventById(latest.eventId);
          }
          return parsed;
        }

        if (parsed.intent === "query") {
          playCommitChime();
          setActiveQueryResult(parsed);
          if (parsed.queryResult?.locationId || parsed.queryResult?.itemId) {
            highlightOnMap(parsed.queryResult.locationId, parsed.queryResult.itemId);
          }
          speakReply(lang === "bn" ? parsed.replyBn : parsed.replyEn, lang, ttsEnabled);
          return parsed;
        }

        if (parsed.lines.length === 0) {
          playAttentionTone();
          setActiveQueryResult(parsed);
          speakReply(lang === "bn" ? parsed.replyBn : parsed.replyEn, lang, ttsEnabled);
          return parsed;
        }

        // High confidence -> Auto-commit + 10s sticky Undo
        if (parsed.confidenceBand === "high") {
          const groupId = generateUuidV7();
          let lastCommitted: InventoryEvent | null = null;
          for (const line of parsed.lines) {
            lastCommitted = await commitActionLine({
              shopId: shop.id,
              line,
              actorName,
              actorRole,
              sourceChannel: input.clip ? "voice" : "tap",
              rawTranscript: parsed.transcript || transcriptText,
              confidence: parsed.confidence,
              confidenceBand: "high",
              groupId,
            });
          }
          await refresh();
          playCommitChime();
          if (lastCommitted) {
            showUndo(lastCommitted.eventId, parsed.replyBn, parsed.replyEn);
            highlightOnMap(lastCommitted.toLocationId ?? lastCommitted.fromLocationId, lastCommitted.itemId);
          }
          speakReply(lang === "bn" ? parsed.replyBn : parsed.replyEn, lang, ttsEnabled);
          return parsed;
        }

        // Medium or Low confidence -> Save to PENDING_DRAFT for 1-tap Confirm or 2-Option Clarify
        const draft: PendingDraft = {
          id: `draft-${generateUuidV7().slice(0, 8)}`,
          shopId: shop.id,
          sourceChannel: input.clip ? "voice" : "tap",
          kind: parsed.confidenceBand === "low" ? "clarify" : "confirm",
          status: "pending",
          rawTranscript: parsed.transcript || transcriptText,
          spokenPromptBn: parsed.replyBn,
          spokenPromptEn: parsed.replyEn,
          confidence: parsed.confidence,
          lines: parsed.lines,
          createdAt: new Date().toISOString(),
        };
        await savePendingDraft(draft);
        await refresh();
        playAttentionTone();
        speakReply(lang === "bn" ? parsed.replyBn : parsed.replyEn, lang, ttsEnabled);
        return parsed;
      } finally {
        setIsProcessingVoice(false);
      }
    },
    [
      actorName,
      actorRole,
      aliases,
      balances,
      events,
      highlightOnMap,
      items,
      lang,
      locations,
      online,
      parties,
      refresh,
      shop,
      showUndo,
      ttsEnabled,
      undoEventById,
    ]
  );

  const processPhoto = useCallback(
    async (params: {
      base64: string;
      dataUrl: string;
      mimeType: string;
      trigger: "challan_ocr" | "part_match" | "label_read" | "variant_ref" | "rack_anchor";
      targetLocationId?: string;
    }) => {
      if (!shop) return;
      if (params.trigger === "rack_anchor" && params.targetLocationId) {
        await saveLocationAnchorPhoto(params.targetLocationId, params.dataUrl);
        playCommitChime();
        await refresh();
        return;
      }

      setIsProcessingVoice(true);
      try {
        let data: {
          kind: "challan_ocr" | "part_match";
          confidence: number;
          spokenPromptBn: string;
          spokenPromptEn: string;
          lines: DraftActionLine[];
        };

        if (online && (!IS_STATIC_EXPORT || API_BASE)) {
          const res = await fetch(`${API_BASE}/api/image`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              imageBase64: params.base64,
              mimeType: params.mimeType,
              trigger: params.trigger,
              items,
              aliases,
              locations,
              balances,
              parties,
            }),
          });
          if (!res.ok) throw new Error("Image analyze failed");
          data = await res.json();
        } else {
          // Static PWA / Offline draft preview (always routes to Draft Review — never silent commit)
          const defaultLoc = locations[0];
          const sampleLines: DraftActionLine[] =
            params.trigger === "part_match"
              ? items.slice(0, 2).map((it, idx) => ({
                  id: `img-part-${idx}`,
                  eventType: "sale",
                  itemId: it.id,
                  itemName: it.canonicalNameBn,
                  locationId: defaultLoc?.id,
                  locationName: defaultLoc?.nameBn ?? "সামনের র‍্যাক",
                  qty: 1,
                  uom: it.baseUom,
                  unitPrice: it.sellPrice,
                  uncertainFields: ["item"],
                }))
              : items.slice(0, 3).map((it, idx) => ({
                  id: `img-ocr-${idx}`,
                  eventType: "restock",
                  itemId: it.id,
                  itemName: it.canonicalNameBn,
                  locationId: locations[locations.length - 1]?.id ?? defaultLoc?.id,
                  locationName: locations[locations.length - 1]?.nameBn ?? defaultLoc?.nameBn ?? "পেছনের গুদাম",
                  qty: idx === 1 ? 15 : 10,
                  uom: it.baseUom,
                  unitPrice: it.sellPrice,
                  buyCost: it.buyCost || Math.round(it.sellPrice * 0.85),
                  uncertainFields: idx === 1 ? ["qty", "price"] : [],
                }));

          data = {
            kind: params.trigger === "part_match" ? "part_match" : "challan_ocr",
            confidence: 0.76,
            spokenPromptBn:
              params.trigger === "part_match"
                ? "ছবির সাথে মিল পাওয়া মাল নিচে দেওয়া হলো — সঠিকটি বাছাই করুন।"
                : "চালান/ছবির খসড়া তৈরি হয়েছে (হলুদ ঘরগুলো একবার মিলিয়ে নিন)।",
            spokenPromptEn:
              params.trigger === "part_match"
                ? "Closest visual matches from your shop — tap the right item."
                : "Photo draft ready — check amber-highlighted digits before committing.",
            lines: sampleLines,
          };
        }

        // Never auto-commit OCR — always route through Pending Draft Review!
        const draft: PendingDraft = {
          id: `draft-img-${generateUuidV7().slice(0, 8)}`,
          shopId: shop.id,
          sourceChannel: "image",
          kind: data.kind,
          status: "pending",
          rawTranscript:
            params.trigger === "challan_ocr"
              ? "চালান / মেমো ছবি"
              : params.trigger === "label_read"
              ? "লেবেল / বক্স ছবি"
              : "মালের ছবি ম্যাচিং",
          spokenPromptBn: data.spokenPromptBn,
          spokenPromptEn: data.spokenPromptEn,
          confidence: data.confidence,
          lines: data.lines,
          imagePreviewUrl: params.dataUrl,
          createdAt: new Date().toISOString(),
        };
        await savePendingDraft(draft);
        await refresh();
        playAttentionTone();
        speakReply(lang === "bn" ? draft.spokenPromptBn : draft.spokenPromptEn, lang, ttsEnabled);
      } finally {
        setIsProcessingVoice(false);
      }
    },
    [aliases, balances, items, lang, locations, online, parties, refresh, shop, ttsEnabled]
  );

  const approveDraft = useCallback(
    async (draft: PendingDraft, editedLines?: DraftActionLine[], learnPhrase?: string) => {
      if (!shop) return;
      const linesToSave = editedLines ?? draft.lines;
      const groupId = generateUuidV7();
      let lastCommitted: InventoryEvent | null = null;
      for (const line of linesToSave) {
        lastCommitted = await commitActionLine({
          shopId: shop.id,
          line,
          actorName,
          actorRole,
          sourceChannel: draft.sourceChannel,
          rawTranscript: draft.rawTranscript,
          confidence: 0.98,
          confidenceBand: "high",
          groupId,
        });
        if (learnPhrase && lastCommitted.itemId) {
          await learnItemAlias(shop.id, lastCommitted.itemId, learnPhrase);
        }
      }
      await resolvePendingDraft(draft.id, "approved");
      await refresh();
      playCommitChime();
      if (lastCommitted) {
        showUndo(
          lastCommitted.eventId,
          `${formatNumber(linesToSave.length, "bn")}টি এন্ট্রি নিশ্চিত হয়েছে।`,
          `Committed ${linesToSave.length} entry(s).`
        );
      }
    },
    [actorName, actorRole, refresh, shop, showUndo]
  );

  const discardDraft = useCallback(
    async (draftId: string) => {
      await resolvePendingDraft(draftId, "discarded");
      playUndoTone();
      await refresh();
    },
    [refresh]
  );

  const chooseClarifyOption = useCallback(
    async (draft: PendingDraft, lineIndex: number, chosenItemId: string) => {
      if (!shop) return;
      const item = items.find((i) => i.id === chosenItemId);
      if (!item) return;

      const updated = draft.lines.map((line, idx) => {
        if (idx !== lineIndex) return line;
        const pickedOpt = line.candidateOptions?.find((o) => o.itemId === chosenItemId);
        return {
          ...line,
          itemId: item.id,
          itemName: item.canonicalNameBn,
          unitPrice: item.sellPrice,
          locationName: pickedOpt?.locationName ?? line.locationName,
          uncertainFields: [],
          candidateOptions: undefined,
        };
      });

      // Self-learning dialect alias: save the spoken phrase to this item permanently!
      await approveDraft(draft, updated, draft.rawTranscript);
    },
    [approveDraft, items, shop]
  );

  const switchDemoPreset = useCallback(
    async (preset: DemoPresetId) => {
      const target = await seedDemoShop(preset);
      setActiveQueryResult(null);
      setHighlightedLocationId(null);
      setHighlightedItemId(null);
      await refreshById(target.id);
    },
    [refreshById]
  );

  const createNewShop = useCallback(
    async (params: { name: string; nameBn: string; presetType: ShopArchetypeId; ownerPin?: string }) => {
      const created = await createFreshShop(params);
      setActiveQueryResult(null);
      setHighlightedLocationId(null);
      setHighlightedItemId(null);
      await refreshById(created.id);
    },
    [refreshById]
  );

  const addLocation = useCallback(
    async (nameBn: string, nameEn: string, zoneType: LocationNode["zoneType"]) => {
      if (!shop) return;
      const loc: LocationNode = {
        id: `${shop.id}-loc-${generateUuidV7().slice(0, 6)}`,
        shopId: shop.id,
        parentId: null,
        name: nameEn.trim() || nameBn.trim(),
        nameBn: nameBn.trim() || nameEn.trim(),
        informalAlias: `${nameBn} ${nameEn}`.toLowerCase().trim(),
        zoneType,
        createdAt: new Date().toISOString(),
      };
      await db.locations.put(loc);
      playCommitChime();
      await refresh();
    },
    [refresh, shop]
  );

  const setLocationPhoto = useCallback(
    async (locationId: string, dataUrl: string) => {
      await saveLocationAnchorPhoto(locationId, dataUrl);
      playCommitChime();
      await refresh();
    },
    [refresh]
  );

  const addAliasManual = useCallback(
    async (itemId: string, phrase: string) => {
      if (!shop) return;
      await learnItemAlias(shop.id, itemId, phrase);
      await refresh();
    },
    [refresh, shop]
  );

  const recordBakiCollection = useCallback(
    async (party: Party, amount: number) => {
      if (!shop || amount <= 0) return;
      const ev = await commitActionLine({
        shopId: shop.id,
        line: {
          id: `baki-pay-${Date.now()}`,
          eventType: "baki_pay",
          itemName: "বাকি জমা",
          locationName: "",
          qty: 1,
          uom: "pcs",
          bakiAmount: amount,
          partyName: party.nameBn || party.name,
        },
        actorName,
        actorRole,
        sourceChannel: "tap",
        rawTranscript: `${party.nameBn ?? party.name} ৳${amount} বাকি জমা দিয়েছেন`,
        confidence: 1,
        confidenceBand: "high",
      });
      await refresh();
      playCommitChime();
      showUndo(
        ev.eventId,
        `${party.nameBn ?? party.name}: ${formatBdt(amount, "bn")} জমা হয়েছে।`,
        `${party.name}: ${formatBdt(amount, "en")} collected.`
      );
    },
    [actorName, actorRole, refresh, shop, showUndo]
  );

  const commitQuickTransfer = useCallback(
    async (itemId: string, fromLocId: string, toLocId: string, qty: number, uom: string) => {
      if (!shop || qty <= 0 || fromLocId === toLocId) return;
      const item = items.find((i) => i.id === itemId);
      const fromLoc = locations.find((l) => l.id === fromLocId);
      const toLoc = locations.find((l) => l.id === toLocId);
      if (!item || !fromLoc || !toLoc) return;

      const ev = await commitActionLine({
        shopId: shop.id,
        line: {
          id: `tr-${Date.now()}`,
          eventType: "transfer",
          itemId: item.id,
          itemName: item.canonicalNameBn,
          locationId: fromLoc.id,
          locationName: fromLoc.nameBn,
          toLocationId: toLoc.id,
          toLocationName: toLoc.nameBn,
          qty,
          uom,
        },
        actorName,
        actorRole,
        sourceChannel: "tap",
        rawTranscript: `${fromLoc.nameBn} → ${toLoc.nameBn}: ${qty} ${uom} ${item.canonicalNameBn}`,
        confidence: 1,
        confidenceBand: "high",
      });
      await refresh();
      playCommitChime();
      showUndo(
        ev.eventId,
        `${formatQty(qty, uom, "bn")} ${item.canonicalNameBn} সরানো হয়েছে।`,
        `Moved ${formatQty(qty, uom, "en")} ${item.canonicalName}.`
      );
    },
    [actorName, actorRole, items, locations, refresh, shop, showUndo]
  );

  const commitSpotCheck = useCallback(
    async (
      locationId: string,
      entries: Array<{ itemId: string; itemName: string; countedQty: number; uom: string }>
    ) => {
      if (!shop) return;
      const loc = locations.find((l) => l.id === locationId);
      const groupId = generateUuidV7();
      for (const entry of entries) {
        await commitActionLine({
          shopId: shop.id,
          line: {
            id: `spot-${entry.itemId}`,
            eventType: "spot_check",
            itemId: entry.itemId,
            itemName: entry.itemName,
            locationId,
            locationName: loc?.nameBn ?? "",
            qty: entry.countedQty,
            uom: entry.uom,
          },
          actorName,
          actorRole,
          sourceChannel: "tap",
          rawTranscript: `ব্লাইন্ড স্পট-চেক (${loc?.nameBn ?? ""}): ${entry.itemName} = ${entry.countedQty}`,
          confidence: 1,
          confidenceBand: "high",
          groupId,
        });
      }
      playCommitChime();
      await refresh();
    },
    [actorName, actorRole, locations, refresh, shop]
  );

  const quickAdjustStock = useCallback(
    async (item: Item, delta: 1 | -1, preferredLocationId?: string) => {
      if (!shop) return;
      const itemBals = balances
        .filter((b) => b.itemId === item.id)
        .sort((a, b) => b.onHandBaseQty - a.onHandBaseQty);
      const locId = preferredLocationId && preferredLocationId !== "all"
        ? preferredLocationId
        : itemBals[0]?.locationId ?? locations[0]?.id ?? "";
      const loc = locations.find((l) => l.id === locId);
      const ev = await commitActionLine({
        shopId: shop.id,
        line: {
          id: `qa-${Date.now()}`,
          eventType: delta < 0 ? "sale" : "restock",
          itemId: item.id,
          itemName: item.canonicalNameBn,
          locationId: locId,
          locationName: loc?.nameBn ?? "",
          qty: 1,
          uom: item.baseUom,
          unitPrice: item.sellPrice,
          buyCost: item.buyCost,
        },
        actorName,
        actorRole,
        sourceChannel: "tap",
        rawTranscript:
          delta < 0
            ? `দ্রুত বিক্রি: ১ ${item.baseUom} ${item.canonicalNameBn}`
            : `দ্রুত যোগ: ১ ${item.baseUom} ${item.canonicalNameBn}`,
        confidence: 1,
        confidenceBand: "high",
      });
      await refresh();
      playCommitChime();
      highlightOnMap(locId, item.id);
      showUndo(
        ev.eventId,
        delta < 0
          ? `${formatQty(1, item.baseUom, "bn")} ${item.canonicalNameBn} বিক্রি`
          : `${formatQty(1, item.baseUom, "bn")} ${item.canonicalNameBn} যোগ হয়েছে`,
        delta < 0
          ? `Sold ${formatQty(1, item.baseUom, "en")} ${item.canonicalName}`
          : `Added ${formatQty(1, item.baseUom, "en")} ${item.canonicalName}`
      );
    },
    [actorName, actorRole, balances, highlightOnMap, locations, refresh, shop, showUndo]
  );

  const setExactStock = useCallback(
    async (item: Item, locationId: string, exactQty: number) => {
      if (!shop || exactQty < 0) return;
      const loc = locations.find((l) => l.id === locationId) ?? locations[0];
      if (!loc) return;
      const ev = await commitActionLine({
        shopId: shop.id,
        line: {
          id: `ov-${Date.now()}`,
          eventType: "override",
          itemId: item.id,
          itemName: item.canonicalNameBn,
          locationId: loc.id,
          locationName: loc.nameBn,
          qty: exactQty,
          uom: item.baseUom,
          unitPrice: item.sellPrice,
          buyCost: item.buyCost,
        },
        actorName,
        actorRole,
        sourceChannel: "tap",
        rawTranscript: `স্টক সংশোধন (${loc.nameBn}): ${item.canonicalNameBn} = ${formatQty(exactQty, item.baseUom, "bn")}`,
        confidence: 1,
        confidenceBand: "high",
      });
      await refresh();
      playCommitChime();
      highlightOnMap(loc.id, item.id);
      showUndo(
        ev.eventId,
        `${item.canonicalNameBn} এখন ${formatQty(exactQty, item.baseUom, "bn")}`,
        `${item.canonicalName} set to ${formatQty(exactQty, item.baseUom, "en")}`
      );
    },
    [actorName, actorRole, highlightOnMap, locations, refresh, shop, showUndo]
  );

  const createItemManual = useCallback(
    async (params: {
      nameBn: string;
      nameEn?: string;
      category?: string;
      baseUom: string;
      sellPrice: number;
      buyCost: number;
      reorderPoint: number;
      locationId: string;
      initialQty: number;
      facets?: Item["facets"];
    }) => {
      if (!shop) return;
      const created = await createManualItem({
        ...params,
        shopId: shop.id,
        actorName,
        actorRole,
      });
      playCommitChime();
      highlightOnMap(params.locationId, created.id);
      await refresh();
    },
    [actorName, actorRole, highlightOnMap, refresh, shop]
  );

  const saveItemEdits = useCallback(
    async (
      itemId: string,
      patch: Partial<Pick<Item, "canonicalName" | "canonicalNameBn" | "category" | "baseUom" | "sellPrice" | "buyCost" | "reorderPoint" | "facets">>
    ) => {
      await updateItemDetails(itemId, patch);
      playCommitChime();
      await refresh();
    },
    [refresh]
  );

  const deleteItem = useCallback(
    async (itemId: string) => {
      if (!shop) return;
      await deleteItemById(shop.id, itemId);
      playUndoTone();
      await refresh();
    },
    [refresh, shop]
  );

  const saveShopProfile = useCallback(
    async (patch: { name?: string; nameBn?: string; ownerPin?: string }) => {
      if (!shop) return;
      await updateShopSettings(shop.id, patch);
      playCommitChime();
      await refresh();
    },
    [refresh, shop]
  );

  const importCsvText = useCallback(
    async (csvText: string) => {
      if (!shop) return 0;
      const count = await importInventoryFromCsv(
        shop.id,
        csvText,
        locations[0]?.id ?? "",
        actorName,
        actorRole
      );
      if (count > 0) {
        playCommitChime();
        await refresh();
      }
      return count;
    },
    [actorName, actorRole, locations, refresh, shop]
  );

  const wipeActiveShop = useCallback(async () => {
    if (!shop) return;
    await wipeShopData(shop.id);
    const fresh = await ensureInitialShop();
    await refreshById(fresh.id);
  }, [refreshById, shop]);

  const pendingSyncCount = events.filter((e) => !e.synced).length;

  return (
    <ShopContext.Provider
      value={{
        ready,
        shop,
        locations,
        items,
        aliases,
        parties,
        balances,
        events,
        drafts,
        lang,
        setLang,
        actorRole,
        actorName,
        setStaffMode,
        ownerUnlocked,
        unlockOwner,
        lockOwner,
        ttsEnabled,
        setTtsEnabled,
        online,
        pendingSyncCount,
        isProcessingVoice,
        undoBanner,
        dismissUndoBanner,
        activeQueryResult,
        clearQueryResult: () => setActiveQueryResult(null),
        highlightedLocationId,
        highlightedItemId,
        highlightOnMap,
        lastTelemetry,
        runtimeHealth,
        refresh,
        processUtterance,
        processPhoto,
        approveDraft,
        discardDraft,
        chooseClarifyOption,
        undoEventById,
        switchDemoPreset,
        createNewShop,
        addLocation,
        setLocationPhoto,
        addAliasManual,
        recordBakiCollection,
        commitQuickTransfer,
        commitSpotCheck,
        quickAdjustStock,
        setExactStock,
        createItemManual,
        saveItemEdits,
        deleteItem,
        saveShopProfile,
        importCsvText,
        wipeActiveShop,
      }}
    >
      {children}
    </ShopContext.Provider>
  );
}

export function useShop() {
  const ctx = useContext(ShopContext);
  if (!ctx) throw new Error("useShop must be used inside ShopProvider");
  return ctx;
}
