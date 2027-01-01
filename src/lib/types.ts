export type Lang = "bn" | "en";

export type ShopArchetypeId =
  | "mudir_dokan"
  | "hardware"
  | "pharmacy"
  | "clothing"
  | "cosmetics"
  | "electronics"
  | "auto_parts"
  | "restaurant"
  | "wholesale"
  | "fcommerce"
  | "agri_input"
  | "optical"
  | "salon";

export type ActorRole = "owner" | "staff";

export type ZoneType =
  | "zone"
  | "rack"
  | "shelf"
  | "jar"
  | "drawer"
  | "carton"
  | "godown"
  | "fridge"
  | "showcase"
  | "virtual";

export type EventType =
  | "setup_add"
  | "sale"
  | "baki_sale"
  | "baki_pay"
  | "restock"
  | "transfer"
  | "return_in"
  | "damage"
  | "override"
  | "undo"
  | "spot_check";

export type ConfidenceBand = "high" | "medium" | "low";

export type SourceChannel = "voice" | "image" | "tap";

export interface Shop {
  id: string;
  name: string;
  nameBn: string;
  presetType: ShopArchetypeId;
  currency: "BDT";
  language: Lang;
  ownerPin: string; // 4-digit local vault PIN (hashed on Supabase sync)
  isDemo: boolean;
  createdAt: string;
}

export interface LocationNode {
  id: string;
  shopId: string;
  parentId: string | null;
  name: string;
  nameBn: string;
  informalAlias: string;
  zoneType: ZoneType;
  anchorPhotoUrl?: string; // 1-time stored photo anchor (WebP data URL / R2 URL)
  isVirtual?: boolean;
  createdAt: string;
}

export interface ItemFacets {
  genericName?: string;
  strength?: string;
  batchNo?: string;
  expiryDate?: string;
  size?: string;
  color?: string;
  spec?: string;
  grade?: string;
  imei?: string;
  compatibleModels?: string[];
  supplierName?: string;
}

export interface UomConversion {
  fromUom: string;
  factorToBase: number;
}

export interface Item {
  id: string;
  shopId: string;
  canonicalName: string;
  canonicalNameBn: string;
  category: string;
  baseUom: string; // pcs | kg | g | L | ml | ft | strip
  reorderPoint: number;
  sellPrice: number;
  buyCost: number;
  refPhotoUrl?: string;
  conversions: UomConversion[];
  facets: ItemFacets;
  createdAt: string;
}

export interface ItemAlias {
  id: string;
  shopId: string;
  itemId: string;
  aliasText: string;
  script: "bn" | "banglish" | "en" | "dialect";
  learnedFromCorrection: boolean;
  createdAt: string;
}

export interface Party {
  id: string;
  shopId: string;
  name: string;
  nameBn?: string;
  phone?: string;
  kind: "customer" | "supplier";
  aliases: string[];
  bakiBalance: number; // positive = customer owes shop
  updatedAt: string;
}

export interface InventoryEvent {
  eventId: string; // UUIDv7
  shopId: string;
  idempotencyKey: string;
  groupId?: string;
  eventType: EventType;
  itemId?: string;
  itemNameSnapshot?: string;
  fromLocationId?: string;
  toLocationId?: string;
  locationNameSnapshot?: string;
  txQty: number;
  txUom: string;
  lockedFactor: number;
  baseQtyDelta: number; // negative for sale/out, positive for add/restock
  unitPrice?: number;
  unitCostSnapshot?: number;
  cashAmount?: number;
  bakiDelta?: number;
  partyId?: string;
  partyNameSnapshot?: string;
  actorName: string;
  actorRole: ActorRole;
  sourceChannel: SourceChannel;
  rawTranscript?: string;
  confidence: number;
  confidenceBand: ConfidenceBand;
  reversesEventId?: string;
  isReversed?: boolean;
  synced: boolean;
  createdAt: string;
}

export interface StockBalance {
  key: string; // `${shopId}::${itemId}::${locationId}`
  shopId: string;
  itemId: string;
  locationId: string;
  onHandBaseQty: number;
  lastEventId?: string;
  updatedAt: string;
}

export interface DraftActionLine {
  id: string;
  eventType: EventType;
  itemId?: string;
  itemName: string;
  locationId?: string;
  locationName: string;
  toLocationId?: string;
  toLocationName?: string;
  qty: number;
  uom: string;
  unitPrice?: number;
  buyCost?: number;
  partyName?: string;
  bakiAmount?: number;
  uncertainFields?: Array<"item" | "qty" | "price" | "location" | "party">;
  candidateOptions?: Array<{
    itemId: string;
    label: string;
    locationName: string;
    qty: number;
    sellPrice: number;
  }>;
}

export interface PendingDraft {
  id: string;
  shopId: string;
  sourceChannel: SourceChannel;
  kind: "confirm" | "clarify" | "challan_ocr" | "part_match";
  status: "pending" | "approved" | "discarded";
  rawTranscript: string;
  spokenPromptBn: string;
  spokenPromptEn: string;
  confidence: number;
  lines: DraftActionLine[];
  imagePreviewUrl?: string;
  createdAt: string;
}

export interface TokenTelemetry {
  provider:
    | "gemini-live-1"
    | "gemini-helium"
    | "gemini-3.5-flash-lite"
    | "gemini-3.1-flash-lite"
    | "sarvam-saaras-v4"
    | "local-parser";
  inputTokens: number;
  outputTokens: number;
  audioSeconds?: number;
  estimatedBdt: number;
  latencyMs: number;
}

export interface ParsedVoiceResponse {
  transcript: string;
  intent:
    | "setup_add"
    | "sale"
    | "baki_sale"
    | "baki_pay"
    | "restock"
    | "transfer"
    | "return_in"
    | "damage"
    | "override"
    | "query"
    | "undo"
    | "unknown";
  confidence: number;
  confidenceBand: ConfidenceBand;
  replyBn: string;
  replyEn: string;
  lines: DraftActionLine[];
  queryResult?: {
    itemId?: string;
    locationId?: string;
    itemName?: string;
    totalQty?: number;
    uom?: string;
    spots: Array<{ locationId: string; locationName: string; qty: number; anchorPhotoUrl?: string }>;
    lowStockItems?: Array<{ itemId: string; name: string; qty: number; uom: string; locationName: string }>;
  };
  telemetry: TokenTelemetry;
}
