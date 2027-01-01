import Dexie, { type Table } from "dexie";
import type {
  ActorRole,
  ConfidenceBand,
  DraftActionLine,
  EventType,
  InventoryEvent,
  Item,
  ItemAlias,
  LocationNode,
  Party,
  PendingDraft,
  Shop,
  ShopArchetypeId,
  SourceChannel,
  StockBalance,
} from "../types";
import { convertToBaseQty } from "../units/bdUnits";
import { buildDemoBundle, SHOP_ARCHETYPES, type DemoPresetId } from "./presets";

export function generateUuidV7(): string {
  const now = Date.now();
  const hexTime = now.toString(16).padStart(12, "0");
  const rand = new Uint8Array(10);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(rand);
  } else {
    for (let i = 0; i < rand.length; i++) rand[i] = Math.floor(Math.random() * 256);
  }
  const h = Array.from(rand, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hexTime.slice(0, 8)}-${hexTime.slice(8, 12)}-7${h.slice(0, 3)}-${((parseInt(h.slice(3, 5), 16) & 0x3f) | 0x80)
    .toString(16)
    .padStart(2, "0")}${h.slice(5, 7)}-${h.slice(7, 19)}`;
}

class AmarDokanDB extends Dexie {
  shops!: Table<Shop, string>;
  locations!: Table<LocationNode, string>;
  items!: Table<Item, string>;
  aliases!: Table<ItemAlias, string>;
  parties!: Table<Party, string>;
  events!: Table<InventoryEvent, string>;
  balances!: Table<StockBalance, string>;
  drafts!: Table<PendingDraft, string>;

  constructor() {
    super("AmarDokanLedgerV1");
    this.version(1).stores({
      shops: "id, presetType",
      locations: "id, shopId, parentId, zoneType",
      items: "id, shopId, category",
      aliases: "id, shopId, itemId, aliasText",
      parties: "id, shopId, kind, name",
      events: "eventId, shopId, idempotencyKey, groupId, eventType, createdAt, synced",
      balances: "key, shopId, itemId, locationId",
      drafts: "id, shopId, status, createdAt",
    });
  }
}

export const db = new AmarDokanDB();

const ACTIVE_SHOP_KEY = "amar_dokan_active_shop_id";

export function getStoredActiveShopId(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(ACTIVE_SHOP_KEY);
}

export function setStoredActiveShopId(shopId: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(ACTIVE_SHOP_KEY, shopId);
}

export async function ensureInitialShop(): Promise<Shop> {
  const storedId = getStoredActiveShopId();
  if (storedId) {
    const existing = await db.shops.get(storedId);
    if (existing) return existing;
  }
  const all = await db.shops.toArray();
  if (all.length > 0) {
    setStoredActiveShopId(all[0].id);
    return all[0];
  }
  return seedDemoShop("mudir_dokan");
}

export async function seedDemoShop(preset: DemoPresetId): Promise<Shop> {
  const bundle = buildDemoBundle(preset);
  await db.transaction(
    "rw",
    [db.shops, db.locations, db.items, db.aliases, db.parties, db.balances, db.events, db.drafts],
    async () => {
      const existing = await db.shops.get(bundle.shop.id);
      if (!existing) {
        await db.shops.put(bundle.shop);
        await db.locations.bulkPut(bundle.locations);
        await db.items.bulkPut(bundle.items);
        await db.aliases.bulkPut(bundle.aliases);
        await db.parties.bulkPut(bundle.parties);
        await db.balances.bulkPut(bundle.balances);
        await db.events.bulkPut(bundle.events);
      }
    }
  );
  setStoredActiveShopId(bundle.shop.id);
  return bundle.shop;
}

export async function createFreshShop(params: {
  name: string;
  nameBn: string;
  presetType: ShopArchetypeId;
  ownerPin?: string;
}): Promise<Shop> {
  const preset = SHOP_ARCHETYPES.find((p) => p.id === params.presetType) ?? SHOP_ARCHETYPES[0];
  const now = new Date().toISOString();
  const shopId = `shop-${generateUuidV7().slice(0, 8)}`;
  const shop: Shop = {
    id: shopId,
    name: params.name.trim() || preset.nameEn,
    nameBn: params.nameBn.trim() || preset.nameBn,
    presetType: params.presetType,
    currency: "BDT",
    language: "bn",
    ownerPin: params.ownerPin || "1234",
    isDemo: false,
    createdAt: now,
  };

  // Seed ONLY the spatial skeleton zones — zero fake inventory!
  const starterLocations: LocationNode[] = preset.starterZones.map((z, idx) => ({
    id: `${shopId}-loc-${idx + 1}`,
    shopId,
    parentId: null,
    name: z.nameEn,
    nameBn: z.nameBn,
    informalAlias: z.informalAlias,
    zoneType: z.zoneType,
    createdAt: now,
  }));

  await db.transaction("rw", [db.shops, db.locations], async () => {
    await db.shops.put(shop);
    await db.locations.bulkPut(starterLocations);
  });

  setStoredActiveShopId(shop.id);
  return shop;
}

export async function loadShopSnapshot(shopId: string) {
  const [shop, locations, items, aliases, parties, balances, events, drafts] = await Promise.all([
    db.shops.get(shopId),
    db.locations.where("shopId").equals(shopId).toArray(),
    db.items.where("shopId").equals(shopId).toArray(),
    db.aliases.where("shopId").equals(shopId).toArray(),
    db.parties.where("shopId").equals(shopId).toArray(),
    db.balances.where("shopId").equals(shopId).toArray(),
    db.events.where("shopId").equals(shopId).reverse().sortBy("createdAt"),
    db.drafts.where("shopId").equals(shopId).and((d) => d.status === "pending").toArray(),
  ]);

  return {
    shop: shop ?? null,
    locations,
    items,
    aliases,
    parties,
    balances,
    events: events.reverse(), // newest first
    drafts: drafts.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  };
}

export interface CommitLineInput {
  shopId: string;
  line: DraftActionLine;
  actorName: string;
  actorRole: ActorRole;
  sourceChannel: SourceChannel;
  rawTranscript?: string;
  confidence: number;
  confidenceBand: ConfidenceBand;
  groupId?: string;
}

async function adjustBalance(shopId: string, itemId: string, locationId: string, delta: number, eventId: string) {
  const key = `${shopId}::${itemId}::${locationId}`;
  const current = await db.balances.get(key);
  const nextQty = Number(((current?.onHandBaseQty ?? 0) + delta).toFixed(3));
  await db.balances.put({
    key,
    shopId,
    itemId,
    locationId,
    onHandBaseQty: nextQty,
    lastEventId: eventId,
    updatedAt: new Date().toISOString(),
  });
}

export async function commitActionLine(input: CommitLineInput): Promise<InventoryEvent> {
  const { shopId, line, actorName, actorRole, sourceChannel, rawTranscript, confidence, confidenceBand, groupId } =
    input;
  const now = new Date().toISOString();
  const eventId = generateUuidV7();

  return db.transaction(
    "rw",
    [db.items, db.locations, db.aliases, db.parties, db.balances, db.events],
    async () => {
      // 1. Resolve or create Location
      const shopLocations = await db.locations.where("shopId").equals(shopId).toArray();
      let loc =
        (line.locationId ? shopLocations.find((l) => l.id === line.locationId) : undefined) ??
        shopLocations.find(
          (l) =>
            l.name.toLowerCase() === line.locationName.toLowerCase() ||
            l.nameBn === line.locationName ||
            l.informalAlias.toLowerCase().includes(line.locationName.toLowerCase())
        );

      if (!loc && line.locationName && line.eventType !== "baki_pay") {
        loc = {
          id: `${shopId}-loc-${generateUuidV7().slice(0, 6)}`,
          shopId,
          parentId: null,
          name: line.locationName,
          nameBn: line.locationName,
          informalAlias: line.locationName.toLowerCase(),
          zoneType: "rack",
          createdAt: now,
        };
        await db.locations.put(loc);
      }
      if (!loc) {
        loc = shopLocations[0];
      }

      // Optional target location for transfers
      let toLoc =
        line.toLocationId
          ? shopLocations.find((l) => l.id === line.toLocationId)
          : line.toLocationName
          ? shopLocations.find(
              (l) =>
                l.name.toLowerCase() === line.toLocationName!.toLowerCase() ||
                l.nameBn === line.toLocationName ||
                l.informalAlias.toLowerCase().includes(line.toLocationName!.toLowerCase())
            )
          : undefined;

      // 2. Resolve or create Item (unless pure baki_pay)
      let item: Item | undefined;
      if (line.eventType !== "baki_pay") {
        if (line.itemId) {
          item = await db.items.get(line.itemId);
        }
        if (!item && line.itemName) {
          const allItems = await db.items.where("shopId").equals(shopId).toArray();
          item = allItems.find(
            (i) =>
              i.canonicalName.toLowerCase() === line.itemName.toLowerCase() ||
              i.canonicalNameBn === line.itemName
          );
        }
        if (!item && line.itemName) {
          item = {
            id: `${shopId}-item-${generateUuidV7().slice(0, 6)}`,
            shopId,
            canonicalName: line.itemName,
            canonicalNameBn: line.itemName,
            category: "General",
            baseUom: line.uom || "pcs",
            reorderPoint: 5,
            sellPrice: line.unitPrice ?? 0,
            buyCost: line.buyCost ?? (line.unitPrice ? Math.round(line.unitPrice * 0.85) : 0),
            conversions: [],
            facets: {},
            createdAt: now,
          };
          await db.items.put(item);
          await db.aliases.put({
            id: `al-${generateUuidV7().slice(0, 8)}`,
            shopId,
            itemId: item.id,
            aliasText: line.itemName.toLowerCase(),
            script: /[\u0980-\u09FF]/.test(line.itemName) ? "bn" : "banglish",
            learnedFromCorrection: false,
            createdAt: now,
          });
        }
      }

      // 3. Resolve or create Party for Baki events
      let party: Party | undefined;
      if (line.partyName && (line.eventType === "baki_sale" || line.eventType === "baki_pay")) {
        const allParties = await db.parties.where("shopId").equals(shopId).toArray();
        const q = line.partyName.toLowerCase();
        party = allParties.find(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            (p.nameBn && p.nameBn.includes(line.partyName!)) ||
            p.aliases.some((a) => a.toLowerCase().includes(q))
        );
        if (!party) {
          party = {
            id: `${shopId}-party-${generateUuidV7().slice(0, 6)}`,
            shopId,
            name: line.partyName,
            nameBn: line.partyName,
            kind: "customer",
            aliases: [line.partyName.toLowerCase()],
            bakiBalance: 0,
            updatedAt: now,
          };
          await db.parties.put(party);
        }
      }

      // 4. Compute exact locked unit conversion & commutative deltas
      const { baseQty, lockedFactor } = item
        ? convertToBaseQty(line.qty, line.uom || item.baseUom, item.baseUom, item.conversions)
        : { baseQty: line.qty, lockedFactor: 1 };

      let baseQtyDelta = 0;
      let cashAmount = 0;
      let bakiDelta = 0;
      let locationLabel = loc?.nameBn || line.locationName;

      const unitPrice = line.unitPrice ?? item?.sellPrice ?? 0;

      if (line.eventType === "sale") {
        baseQtyDelta = -Math.abs(baseQty);
        cashAmount = line.bakiAmount ? 0 : Math.round(unitPrice * Math.abs(baseQty));
        if (item && loc) await adjustBalance(shopId, item.id, loc.id, baseQtyDelta, eventId);
      } else if (line.eventType === "baki_sale") {
        baseQtyDelta = -Math.abs(baseQty);
        bakiDelta = line.bakiAmount ?? Math.round(unitPrice * Math.abs(baseQty));
        if (item && loc) await adjustBalance(shopId, item.id, loc.id, baseQtyDelta, eventId);
        if (party) {
          await db.parties.update(party.id, {
            bakiBalance: Math.max(0, party.bakiBalance + bakiDelta),
            updatedAt: now,
          });
        }
      } else if (line.eventType === "baki_pay") {
        bakiDelta = -Math.abs(line.bakiAmount ?? line.unitPrice ?? line.qty);
        cashAmount = Math.abs(bakiDelta);
        if (party) {
          await db.parties.update(party.id, {
            bakiBalance: Math.max(0, party.bakiBalance + bakiDelta),
            updatedAt: now,
          });
        }
      } else if (line.eventType === "setup_add" || line.eventType === "restock") {
        baseQtyDelta = Math.abs(baseQty);
        if (item && loc) await adjustBalance(shopId, item.id, loc.id, baseQtyDelta, eventId);
        if (item && line.buyCost && line.buyCost > 0) {
          await db.items.update(item.id, { buyCost: line.buyCost });
        }
      } else if (line.eventType === "damage") {
        baseQtyDelta = -Math.abs(baseQty);
        if (item && loc) await adjustBalance(shopId, item.id, loc.id, baseQtyDelta, eventId);
      } else if (line.eventType === "return_in") {
        baseQtyDelta = Math.abs(baseQty);
        if (item && loc) await adjustBalance(shopId, item.id, loc.id, baseQtyDelta, eventId);
      } else if (line.eventType === "transfer" && item && loc) {
        if (!toLoc) {
          toLoc = shopLocations.find((l) => l.id !== loc!.id) ?? loc;
        }
        baseQtyDelta = Math.abs(baseQty);
        await adjustBalance(shopId, item.id, loc.id, -Math.abs(baseQty), eventId);
        await adjustBalance(shopId, item.id, toLoc.id, Math.abs(baseQty), eventId);
        locationLabel = `${loc.nameBn} → ${toLoc.nameBn}`;
      } else if (line.eventType === "override" || line.eventType === "spot_check") {
        if (item && loc) {
          const key = `${shopId}::${item.id}::${loc.id}`;
          const cur = (await db.balances.get(key))?.onHandBaseQty ?? 0;
          baseQtyDelta = Number((Math.abs(baseQty) - cur).toFixed(3));
          await adjustBalance(shopId, item.id, loc.id, baseQtyDelta, eventId);
        }
      }

      const ev: InventoryEvent = {
        eventId,
        shopId,
        idempotencyKey: eventId,
        groupId,
        eventType: line.eventType,
        itemId: item?.id,
        itemNameSnapshot: item?.canonicalNameBn || line.itemName,
        fromLocationId: loc?.id,
        toLocationId: toLoc?.id,
        locationNameSnapshot: locationLabel,
        txQty: line.qty,
        txUom: line.uom || item?.baseUom || "pcs",
        lockedFactor,
        baseQtyDelta,
        unitPrice,
        unitCostSnapshot: item?.buyCost ?? 0,
        cashAmount,
        bakiDelta,
        partyId: party?.id,
        partyNameSnapshot: party?.nameBn || party?.name || line.partyName,
        actorName,
        actorRole,
        sourceChannel,
        rawTranscript,
        confidence,
        confidenceBand,
        synced: typeof navigator !== "undefined" ? navigator.onLine : true,
        createdAt: now,
      };

      await db.events.put(ev);
      return ev;
    }
  );
}

export async function undoInventoryEvent(
  eventId: string,
  actorName: string,
  actorRole: ActorRole
): Promise<InventoryEvent | null> {
  const original = await db.events.get(eventId);
  if (!original || original.isReversed || original.eventType === "undo") return null;

  const now = new Date().toISOString();
  const undoId = generateUuidV7();

  return db.transaction("rw", [db.events, db.balances, db.parties], async () => {
    if (original.eventType === "transfer" && original.itemId && original.fromLocationId && original.toLocationId) {
      await adjustBalance(original.shopId, original.itemId, original.fromLocationId, Math.abs(original.baseQtyDelta), undoId);
      await adjustBalance(original.shopId, original.itemId, original.toLocationId, -Math.abs(original.baseQtyDelta), undoId);
    } else if (original.itemId && original.fromLocationId && original.baseQtyDelta !== 0) {
      await adjustBalance(original.shopId, original.itemId, original.fromLocationId, -original.baseQtyDelta, undoId);
    }

    if (original.partyId && original.bakiDelta) {
      const party = await db.parties.get(original.partyId);
      if (party) {
        await db.parties.update(party.id, {
          bakiBalance: Math.max(0, party.bakiBalance - original.bakiDelta),
          updatedAt: now,
        });
      }
    }

    await db.events.update(original.eventId, { isReversed: true });

    const undoEv: InventoryEvent = {
      eventId: undoId,
      shopId: original.shopId,
      idempotencyKey: undoId,
      eventType: "undo",
      itemId: original.itemId,
      itemNameSnapshot: original.itemNameSnapshot,
      fromLocationId: original.fromLocationId,
      toLocationId: original.toLocationId,
      locationNameSnapshot: original.locationNameSnapshot,
      txQty: original.txQty,
      txUom: original.txUom,
      lockedFactor: original.lockedFactor,
      baseQtyDelta: -original.baseQtyDelta,
      unitPrice: original.unitPrice,
      cashAmount: -(original.cashAmount ?? 0),
      bakiDelta: -(original.bakiDelta ?? 0),
      partyId: original.partyId,
      partyNameSnapshot: original.partyNameSnapshot,
      actorName,
      actorRole,
      sourceChannel: "tap",
      rawTranscript: `বাতিল: ${original.itemNameSnapshot ?? original.partyNameSnapshot ?? ""}`,
      confidence: 1,
      confidenceBand: "high",
      reversesEventId: original.eventId,
      synced: typeof navigator !== "undefined" ? navigator.onLine : true,
      createdAt: now,
    };

    await db.events.put(undoEv);
    return undoEv;
  });
}

export async function learnItemAlias(shopId: string, itemId: string, phrase: string): Promise<void> {
  const clean = phrase.trim().toLowerCase();
  if (!clean || clean.length < 2) return;
  const existing = await db.aliases
    .where("itemId")
    .equals(itemId)
    .and((a) => a.aliasText.toLowerCase() === clean)
    .first();
  if (existing) return;

  await db.aliases.put({
    id: `al-${generateUuidV7().slice(0, 8)}`,
    shopId,
    itemId,
    aliasText: clean,
    script: /[\u0980-\u09FF]/.test(clean) ? "bn" : "dialect",
    learnedFromCorrection: true,
    createdAt: new Date().toISOString(),
  });
}

export async function saveLocationAnchorPhoto(locationId: string, dataUrl: string): Promise<void> {
  await db.locations.update(locationId, { anchorPhotoUrl: dataUrl });
}

export async function savePendingDraft(draft: PendingDraft): Promise<void> {
  await db.drafts.put(draft);
}

export async function resolvePendingDraft(
  draftId: string,
  status: "approved" | "discarded"
): Promise<void> {
  await db.drafts.update(draftId, { status });
}

export async function markEventsSynced(eventIds: string[]): Promise<void> {
  await db.transaction("rw", db.events, async () => {
    for (const id of eventIds) {
      await db.events.update(id, { synced: true });
    }
  });
}

export async function exportShopSnapshotJson(shopId: string): Promise<string> {
  const snapshot = await loadShopSnapshot(shopId);
  return JSON.stringify(snapshot, null, 2);
}

export async function exportShopInventoryCsv(shopId: string): Promise<string> {
  const snap = await loadShopSnapshot(shopId);
  const locById = new Map(snap.locations.map((l) => [l.id, l.nameBn]));
  const rows = [["Item (BN)", "Item (EN)", "Category", "UOM", "Sell Price", "Buy Cost", "Location", "Qty"]];

  for (const item of snap.items) {
    const itemBals = snap.balances.filter((b) => b.itemId === item.id);
    if (itemBals.length === 0) {
      rows.push([
        item.canonicalNameBn,
        item.canonicalName,
        item.category,
        item.baseUom,
        String(item.sellPrice),
        String(item.buyCost),
        "Unassigned",
        "0",
      ]);
    } else {
      for (const b of itemBals) {
        rows.push([
          item.canonicalNameBn,
          item.canonicalName,
          item.category,
          item.baseUom,
          String(item.sellPrice),
          String(item.buyCost),
          locById.get(b.locationId) ?? b.locationId,
          String(b.onHandBaseQty),
        ]);
      }
    }
  }
  return rows.map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(",")).join("\n");
}

export async function wipeShopData(shopId: string): Promise<void> {
  await db.transaction(
    "rw",
    [db.shops, db.locations, db.items, db.aliases, db.parties, db.balances, db.events, db.drafts],
    async () => {
      await db.locations.where("shopId").equals(shopId).delete();
      await db.items.where("shopId").equals(shopId).delete();
      await db.aliases.where("shopId").equals(shopId).delete();
      await db.parties.where("shopId").equals(shopId).delete();
      await db.balances.where("shopId").equals(shopId).delete();
      await db.events.where("shopId").equals(shopId).delete();
      await db.drafts.where("shopId").equals(shopId).delete();
      await db.shops.delete(shopId);
    }
  );
  if (typeof window !== "undefined") {
    window.localStorage.removeItem(ACTIVE_SHOP_KEY);
  }
}

export async function updateShopSettings(
  shopId: string,
  patch: { name?: string; nameBn?: string; ownerPin?: string }
): Promise<void> {
  await db.shops.update(shopId, patch);
}

export async function updateItemDetails(
  itemId: string,
  patch: Partial<Pick<Item, "canonicalName" | "canonicalNameBn" | "category" | "baseUom" | "sellPrice" | "buyCost" | "reorderPoint" | "facets">>
): Promise<void> {
  await db.items.update(itemId, patch);
}

export async function deleteItemById(shopId: string, itemId: string): Promise<void> {
  await db.transaction("rw", [db.items, db.balances, db.aliases], async () => {
    await db.items.delete(itemId);
    await db.balances.where("shopId").equals(shopId).and((b) => b.itemId === itemId).delete();
    await db.aliases.where("shopId").equals(shopId).and((a) => a.itemId === itemId).delete();
  });
}

export async function createManualItem(params: {
  shopId: string;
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
  actorName: string;
  actorRole: ActorRole;
}): Promise<Item> {
  const now = new Date().toISOString();
  const itemId = `${params.shopId}-item-${generateUuidV7().slice(0, 8)}`;
  const item: Item = {
    id: itemId,
    shopId: params.shopId,
    canonicalName: params.nameEn?.trim() || params.nameBn.trim(),
    canonicalNameBn: params.nameBn.trim(),
    category: params.category?.trim() || "General",
    baseUom: params.baseUom || "pcs",
    reorderPoint: Math.max(0, params.reorderPoint),
    sellPrice: Math.max(0, params.sellPrice),
    buyCost: Math.max(0, params.buyCost),
    conversions: [],
    facets: params.facets ?? {},
    createdAt: now,
  };

  await db.items.put(item);
  await db.aliases.put({
    id: `al-${generateUuidV7().slice(0, 8)}`,
    shopId: params.shopId,
    itemId: item.id,
    aliasText: item.canonicalName.toLowerCase(),
    script: /[\u0980-\u09FF]/.test(item.canonicalName) ? "bn" : "banglish",
    learnedFromCorrection: false,
    createdAt: now,
  });

  if (params.initialQty > 0 && params.locationId) {
    const loc = await db.locations.get(params.locationId);
    await commitActionLine({
      shopId: params.shopId,
      line: {
        id: `init-${item.id}`,
        eventType: "setup_add",
        itemId: item.id,
        itemName: item.canonicalNameBn,
        locationId: params.locationId,
        locationName: loc?.nameBn ?? "",
        qty: params.initialQty,
        uom: item.baseUom,
        unitPrice: item.sellPrice,
        buyCost: item.buyCost,
      },
      actorName: params.actorName,
      actorRole: params.actorRole,
      sourceChannel: "tap",
      rawTranscript: `নতুন যোগ: ${item.canonicalNameBn} (${params.initialQty} ${item.baseUom})`,
      confidence: 1,
      confidenceBand: "high",
    });
  }

  return item;
}

export async function importInventoryFromCsv(
  shopId: string,
  csvText: string,
  defaultLocationId: string,
  actorName: string,
  actorRole: ActorRole
): Promise<number> {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return 0;

  const shopLocs = await db.locations.where("shopId").equals(shopId).toArray();
  let imported = 0;

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i]
      .split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/)
      .map((c) => c.replace(/^"|"$/g, "").replace(/""/g, '"').trim());
    const nameBn = cols[0];
    if (!nameBn) continue;
    const nameEn = cols[1] || nameBn;
    const category = cols[2] || "General";
    const baseUom = cols[3] || "pcs";
    const sellPrice = Number(cols[4]) || 0;
    const buyCost = Number(cols[5]) || Math.round(sellPrice * 0.85);
    const locName = cols[6] || "";
    const qty = Number(cols[7]) || 0;

    const matchedLoc =
      shopLocs.find((l) => l.nameBn === locName || l.name.toLowerCase() === locName.toLowerCase())?.id ??
      defaultLocationId;

    await createManualItem({
      shopId,
      nameBn,
      nameEn,
      category,
      baseUom,
      sellPrice,
      buyCost,
      reorderPoint: 5,
      locationId: matchedLoc,
      initialQty: qty,
      actorName,
      actorRole,
    });
    imported++;
  }

  return imported;
}
