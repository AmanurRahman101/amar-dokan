import { NextResponse } from "next/server";
import type { InventoryEvent } from "@/lib/types";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { events: InventoryEvent[] };
    const events = Array.isArray(body.events) ? body.events : [];

    // Deduplicate by client UUIDv7 idempotencyKey
    const seen = new Set<string>();
    const unique = events.filter((e) => {
      if (!e.idempotencyKey || seen.has(e.idempotencyKey)) return false;
      seen.add(e.idempotencyKey);
      return true;
    });

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (supabaseUrl && serviceKey && unique.length > 0) {
      const payload = unique.map((e) => ({
        event_id: e.eventId,
        shop_id: e.shopId,
        idempotency_key: e.idempotencyKey,
        event_type: e.eventType,
        item_id: e.itemId ?? null,
        from_location_id: e.fromLocationId ?? null,
        to_location_id: e.toLocationId ?? null,
        tx_qty: e.txQty,
        tx_uom: e.txUom,
        locked_factor: e.lockedFactor,
        base_qty_delta: e.baseQtyDelta,
        unit_price: e.unitPrice ?? null,
        unit_cost_snapshot: e.unitCostSnapshot ?? null,
        cash_amount: e.cashAmount ?? 0,
        baki_delta: e.bakiDelta ?? 0,
        party_id: e.partyId ?? null,
        source_channel: e.sourceChannel,
        raw_transcript: e.rawTranscript ?? null,
        confidence: e.confidence,
        reverses_event_id: e.reversesEventId ?? null,
        created_at: e.createdAt,
      }));

      await fetch(`${supabaseUrl}/rest/v1/inventory_events?on_conflict=idempotency_key`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          Prefer: "resolution=ignore-duplicates",
        },
        body: JSON.stringify(payload),
      });
    }

    return NextResponse.json({
      syncedIds: unique.map((e) => e.eventId),
      mode: supabaseUrl && serviceKey ? "supabase" : "local-ack",
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Sync failed" },
      { status: 500 }
    );
  }
}
