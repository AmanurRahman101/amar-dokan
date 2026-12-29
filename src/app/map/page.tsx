"use client";

import React from "react";
import { InventoryTable } from "@/components/map/InventoryTable";
import { StickyUndoBanner } from "@/components/voice/GuardrailCards";

export default function MapPage() {
  return (
    <div className="p-4 sm:p-6 space-y-4">
      <StickyUndoBanner />
      <InventoryTable />
    </div>
  );
}
