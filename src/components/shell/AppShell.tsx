"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  ChevronDown,
  CloudOff,
  Lock,
  PlusCircle,
  Store,
} from "lucide-react";
import { useShop } from "@/components/providers/ShopProvider";
import { COPY, t } from "@/lib/i18n/strings";

const NAV_ITEMS = [
  { href: "/", key: "counter" as const, icon: Store },
  { href: "/khata", key: "khata" as const, icon: BookOpen },
  { href: "/vault", key: "vault" as const, icon: Lock },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    ready,
    shop,
    lang,
    setLang,
    online,
    switchDemoPreset,
    drafts,
  } = useShop();

  const [switcherOpen, setSwitcherOpen] = useState(false);

  const normalizedPath = pathname.replace(/\/$/, "") || "/";
  const isStandalone = normalizedPath === "/onboarding" || normalizedPath === "/showcase";

  if (!ready) {
    return (
      <div className="min-h-dvh bg-canvas flex items-center justify-center p-6">
        <div className="w-full max-w-xl space-y-4">
          <div className="h-7 w-44 rounded-lg bg-rail animate-pulse mx-auto" />
          <div className="h-48 w-full rounded-2xl bg-surface border border-border-subtle animate-pulse" />
        </div>
      </div>
    );
  }

  if (isStandalone) {
    return <main className="min-h-dvh bg-canvas">{children}</main>;
  }

  return (
    <div className="min-h-dvh bg-canvas text-ink-primary flex flex-col">
      {/* Single Slim, Calm Top Bar (replaces heavy 240px sidebar) */}
      <header className="sticky top-0 z-30 bg-surface/92 backdrop-blur-md border-b border-border-subtle">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          {/* Left: Active Shop Switcher */}
          <div className="relative min-w-0">
            <button
              type="button"
              onClick={() => setSwitcherOpen((v) => !v)}
              className="flex items-center gap-2.5 min-w-0 text-left group"
            >
              <span className="h-8 w-8 rounded-lg bg-voice text-ink-on-accent flex items-center justify-center shrink-0">
                <Store className="h-4 w-4" strokeWidth={1.9} />
              </span>
              <span className="font-display text-base font-semibold text-ink-primary truncate group-hover:text-voice transition-colors">
                {lang === "bn" ? shop?.nameBn : shop?.name}
              </span>
              <ChevronDown className="h-4 w-4 text-ink-muted shrink-0" strokeWidth={1.75} />
            </button>

            {switcherOpen && (
              <div className="absolute left-0 mt-2 w-60 z-50 rounded-2xl bg-surface border border-border-strong p-1.5 shadow-[var(--shadow-float)] space-y-0.5">
                <button
                  type="button"
                  onClick={async () => {
                    await switchDemoPreset("mudir_dokan");
                    setSwitcherOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-sm hover:bg-rail interactive-surface"
                >
                  {lang === "bn" ? "মুদির দোকান (ডেমো)" : "Mudir Dokan (Demo)"}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await switchDemoPreset("hardware");
                    setSwitcherOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-sm hover:bg-rail interactive-surface"
                >
                  {lang === "bn" ? "হার্ডওয়্যার দোকান (ডেমো)" : "Hardware Shop (Demo)"}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await switchDemoPreset("pharmacy");
                    setSwitcherOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-sm hover:bg-rail interactive-surface"
                >
                  {lang === "bn" ? "ফার্মেসি (ডেমো)" : "Pharmacy (Demo)"}
                </button>
                <div className="h-px bg-border-subtle my-1" />
                <Link
                  href="/onboarding"
                  onClick={() => setSwitcherOpen(false)}
                  className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold text-voice hover:bg-voice-soft interactive-surface"
                >
                  <PlusCircle className="h-4 w-4" strokeWidth={1.75} />
                  {lang === "bn" ? "নতুন দোকান শুরু করুন" : "Start fresh shop"}
                </Link>
                <Link
                  href="/showcase"
                  onClick={() => setSwitcherOpen(false)}
                  className="block px-3 py-2 rounded-xl text-sm text-ink-muted hover:bg-rail hover:text-ink-primary interactive-surface"
                >
                  {lang === "bn" ? "পরিচিতি ও প্ল্যান" : "Overview & plans"}
                </Link>
              </div>
            )}
          </div>

          {/* Center (Desktop): 3 Clean Navigation Tabs */}
          <nav aria-label="Main navigation" className="hidden sm:flex items-center gap-1">
            {NAV_ITEMS.map(({ href, key }) => {
              const active =
                normalizedPath === href || (href === "/" && normalizedPath === "/map");
              return (
                <Link
                  key={href}
                  href={href}
                  className={`px-4 py-1.5 rounded-full text-sm font-medium interactive-surface inline-flex items-center gap-1.5 ${
                    active
                      ? "bg-voice-soft text-voice font-semibold"
                      : "text-ink-secondary hover:bg-rail hover:text-ink-primary"
                  }`}
                >
                  <span>{key === "counter" ? (lang === "bn" ? "দোকান" : "Shop") : t(COPY.nav[key], lang)}</span>
                  {key === "counter" && drafts.length > 0 && (
                    <span className="h-4 min-w-4 px-1 rounded-full bg-warn text-ink-on-accent text-[10px] font-bold flex items-center justify-center tabular-nums">
                      {drafts.length}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Right: Quiet Offline Pill (only if offline) + Single Language Pill */}
          <div className="flex items-center gap-2 shrink-0">
            {!online && (
              <span className="px-2.5 py-1 rounded-full bg-warn-soft text-warn-ink text-xs font-semibold inline-flex items-center gap-1">
                <CloudOff className="h-3.5 w-3.5" strokeWidth={2} />
                {lang === "bn" ? "অফলাইন" : "Offline"}
              </span>
            )}
            <button
              type="button"
              onClick={() => setLang(lang === "bn" ? "en" : "bn")}
              className="h-8 px-3 rounded-full bg-rail text-ink-primary text-xs font-semibold hover:bg-border-subtle interactive-surface"
            >
              {lang === "bn" ? "EN" : "বাংলা"}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 min-w-0 pb-20 sm:pb-10">{children}</main>

      {/* Mobile Bottom 3-Tab Bar (<640px) */}
      <nav
        aria-label="Mobile navigation"
        className="sm:hidden fixed bottom-0 left-0 right-0 z-30 bg-surface/95 backdrop-blur-md border-t border-border-subtle px-3 py-1.5 grid grid-cols-3 gap-1.5"
      >
        {NAV_ITEMS.map(({ href, key, icon: Icon }) => {
          const active =
            normalizedPath === href || (href === "/" && normalizedPath === "/map");
          return (
            <Link
              key={href}
              href={href}
              className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-xs font-medium interactive-surface ${
                active ? "bg-voice-soft text-voice font-semibold" : "text-ink-muted"
              }`}
            >
              <Icon className="h-5 w-5" strokeWidth={active ? 2 : 1.75} />
              <span>{key === "counter" ? (lang === "bn" ? "দোকান" : "Shop") : t(COPY.nav[key], lang)}</span>
              {key === "counter" && drafts.length > 0 && (
                <span className="absolute top-1 right-6 h-4 min-w-4 px-1 rounded-full bg-warn text-ink-on-accent text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {drafts.length}
                </span>
              )}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
