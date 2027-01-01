"use client";

import React from "react";
import { InventoryTable } from "@/components/map/InventoryTable";
import { StickyUndoBanner } from "@/components/voice/GuardrailCards";

export default function MapPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-4">
      <StickyUndoBanner />
      <InventoryTable />
    </div>
  );
}
