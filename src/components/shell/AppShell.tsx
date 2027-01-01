"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  CloudOff,
  Compass,
  Lock,
  Mic,
  PlusCircle,
  ShieldCheck,
  Store,
  Table2,
  UserCheck,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useShop } from "@/components/providers/ShopProvider";
import { BRAND, COPY, t } from "@/lib/i18n/strings";

const NAV_ITEMS = [
  { href: "/", key: "counter" as const, icon: Mic },
  { href: "/map", key: "map" as const, icon: Table2 },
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
    pendingSyncCount,
    ttsEnabled,
    setTtsEnabled,
    actorRole,
    setStaffMode,
    switchDemoPreset,
    drafts,
  } = useShop();

  const [switcherOpen, setSwitcherOpen] = useState(false);

  const normalizedPath = pathname.replace(/\/$/, "") || "/";
  const isStandalone = normalizedPath === "/onboarding" || normalizedPath === "/showcase";

  if (!ready) {
    return (
      <div className="min-h-dvh bg-canvas flex items-center justify-center p-6">
        <div className="w-full max-w-md space-y-4">
          <div className="h-7 w-44 rounded-lg bg-rail animate-pulse" />
          <div className="h-32 w-full rounded-2xl bg-surface border border-border-subtle animate-pulse" />
          <div className="h-16 w-full rounded-2xl bg-rail animate-pulse" />
        </div>
      </div>
    );
  }

  if (isStandalone) {
    return <main className="min-h-dvh bg-canvas">{children}</main>;
  }

  return (
    <div className="min-h-dvh bg-canvas text-ink-primary flex flex-col lg:flex-row">
      {/* Desktop Counter Left Rail — airy frosted daylight paper */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:shrink-0 bg-surface border-r border-border-subtle sticky top-0 h-dvh p-4 justify-between z-20">
        <div className="space-y-6">
          {/* Brand + Active Shop Switcher */}
          <div className="space-y-3">
            <Link href="/" className="flex items-center gap-2.5 px-1.5 group">
              <span className="h-9 w-9 rounded-xl bg-voice text-ink-on-accent flex items-center justify-center shrink-0 shadow-[var(--shadow-dock)]">
                <Store className="h-5 w-5" strokeWidth={1.75} />
              </span>
              <div className="min-w-0">
                <p className="font-display text-[17px] font-semibold leading-tight truncate text-ink-primary group-hover:text-voice transition-colors">
                  {lang === "bn" ? BRAND.bn : BRAND.en}
                </p>
                <p className="text-xs text-ink-muted truncate">
                  {lang === "bn" ? shop?.nameBn : shop?.name}
                </p>
              </div>
            </Link>

            <div className="relative">
              <button
                type="button"
                onClick={() => setSwitcherOpen((v) => !v)}
                className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-elevated border border-border-subtle text-sm font-medium text-ink-primary hover:border-border-strong interactive-surface"
              >
                <span className="truncate">
                  {lang === "bn" ? "দোকান বদলান / ডেমো" : "Switch shop / demo"}
                </span>
                <ChevronDown className="h-4 w-4 text-ink-muted shrink-0" strokeWidth={1.75} />
              </button>

              {switcherOpen && (
                <div className="absolute left-0 right-0 mt-1.5 z-40 rounded-2xl bg-surface border border-border-strong p-1.5 shadow-[var(--shadow-float)] space-y-1">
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
                </div>
              )}
            </div>
          </div>

          {/* 4-Surface Nav + Story Showcase Link */}
          <nav aria-label="Main navigation" className="space-y-1">
            {NAV_ITEMS.map(({ href, key, icon: Icon }) => {
              const active = normalizedPath === href;
              return (
                <Link
                  key={href}
                  href={href}
                  className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-[15px] font-medium interactive-surface ${
                    active
                      ? "bg-voice text-ink-on-accent shadow-[var(--shadow-dock)]"
                      : "text-ink-secondary hover:bg-rail hover:text-ink-primary"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
                    {t(COPY.nav[key], lang)}
                  </span>
                  {key === "counter" && drafts.length > 0 && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-semibold tabular-nums ${
                        active ? "bg-surface text-voice" : "bg-warn-soft text-warn-ink"
                      }`}
                    >
                      {drafts.length}
                    </span>
                  )}
                </Link>
              );
            })}

            <div className="pt-2 mt-2 border-t border-border-subtle">
              <Link
                href="/showcase"
                className="flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium text-ink-muted hover:bg-rail hover:text-ink-primary interactive-surface"
              >
                <Compass className="h-[17px] w-[17px] text-voice" strokeWidth={1.75} />
                <span>{t(COPY.nav.showcase, lang)}</span>
              </Link>
            </div>
          </nav>
        </div>

        {/* Bottom Utility Controls */}
        <div className="space-y-2.5 pt-4 border-t border-border-subtle">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLang(lang === "bn" ? "en" : "bn")}
              className="flex-1 py-2 px-3 rounded-full bg-elevated border border-border-subtle text-sm font-semibold text-ink-primary hover:border-border-strong interactive-surface"
            >
              {lang === "bn" ? "English" : "বাংলা"}
            </button>
            <button
              type="button"
              onClick={() => setTtsEnabled(!ttsEnabled)}
              aria-label={ttsEnabled ? "Mute voice replies" : "Enable voice replies"}
              className={`p-2 rounded-full border interactive-surface ${
                ttsEnabled
                  ? "bg-voice-soft border-voice-border text-voice"
                  : "bg-elevated border-border-subtle text-ink-muted"
              }`}
            >
              {ttsEnabled ? (
                <Volume2 className="h-4 w-4" strokeWidth={1.75} />
              ) : (
                <VolumeX className="h-4 w-4" strokeWidth={1.75} />
              )}
            </button>
          </div>

          <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-elevated border border-border-subtle text-xs">
            <span className="flex items-center gap-1.5 font-medium text-ink-secondary">
              {actorRole === "owner" ? (
                <ShieldCheck className="h-4 w-4 text-ok" strokeWidth={1.75} />
              ) : (
                <UserCheck className="h-4 w-4 text-warn" strokeWidth={1.75} />
              )}
              {actorRole === "owner" ? t(COPY.status.ownerMode, lang) : t(COPY.status.staffMode, lang)}
            </span>
            {actorRole === "owner" ? (
              <button
                type="button"
                onClick={() => setStaffMode()}
                className="text-ink-muted hover:text-ink-primary underline"
              >
                {lang === "bn" ? "কর্মচারী" : "Staff"}
              </button>
            ) : (
              <Link href="/vault" className="text-voice font-semibold underline">
                {lang === "bn" ? "মালিক পিন" : "PIN"}
              </Link>
            )}
          </div>

          <div className="flex items-center gap-2 px-2 text-xs text-ink-muted">
            {online ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-ok shrink-0" strokeWidth={1.75} />
            ) : (
              <CloudOff className="h-3.5 w-3.5 text-warn shrink-0" strokeWidth={1.75} />
            )}
            <span className="tabular-nums">
              {!online
                ? `${t(COPY.status.offline, lang)}${pendingSyncCount > 0 ? ` (${pendingSyncCount})` : ""}`
                : pendingSyncCount > 0
                ? `${t(COPY.status.pending, lang)} (${pendingSyncCount})`
                : t(COPY.status.synced, lang)}
            </span>
          </div>
        </div>
      </aside>

      {/* Mobile Top Header (<1024px) */}
      <header className="lg:hidden sticky top-0 z-30 bg-surface/95 backdrop-blur-md border-b border-border-subtle px-4 py-2.5 flex items-center justify-between gap-2">
        <div className="relative min-w-0">
          <button
            type="button"
            onClick={() => setSwitcherOpen((v) => !v)}
            className="flex items-center gap-2 min-w-0 text-left"
          >
            <span className="h-8 w-8 rounded-lg bg-voice text-ink-on-accent flex items-center justify-center shrink-0">
              <Store className="h-4 w-4" strokeWidth={1.75} />
            </span>
            <div className="min-w-0">
              <p className="text-[15px] font-bold leading-tight truncate flex items-center gap-1">
                {lang === "bn" ? shop?.nameBn : shop?.name}
                <ChevronDown className="h-3.5 w-3.5 text-ink-muted shrink-0" strokeWidth={1.75} />
              </p>
              <p className="text-xs text-ink-muted flex items-center gap-1.5">
                {online ? (
                  <CheckCircle2 className="h-3 w-3 text-ok" strokeWidth={2} />
                ) : (
                  <CloudOff className="h-3 w-3 text-warn" strokeWidth={2} />
                )}
                <span>
                  {!online ? t(COPY.status.offline, lang) : t(COPY.status.synced, lang)}
                </span>
              </p>
            </div>
          </button>

          {switcherOpen && (
            <div className="absolute left-0 mt-2 w-60 z-50 rounded-2xl bg-surface border border-border-strong p-1.5 shadow-[var(--shadow-float)] space-y-1">
              <button
                type="button"
                onClick={async () => {
                  await switchDemoPreset("mudir_dokan");
                  setSwitcherOpen(false);
                }}
                className="w-full text-left px-3 py-2 rounded-xl text-sm hover:bg-rail"
              >
                {lang === "bn" ? "মুদির দোকান (ডেমো)" : "Mudir Dokan (Demo)"}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await switchDemoPreset("hardware");
                  setSwitcherOpen(false);
                }}
                className="w-full text-left px-3 py-2 rounded-xl text-sm hover:bg-rail"
              >
                {lang === "bn" ? "হার্ডওয়্যার দোকান (ডেমো)" : "Hardware Shop (Demo)"}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await switchDemoPreset("pharmacy");
                  setSwitcherOpen(false);
                }}
                className="w-full text-left px-3 py-2 rounded-xl text-sm hover:bg-rail"
              >
                {lang === "bn" ? "ফার্মেসি (ডেমো)" : "Pharmacy (Demo)"}
              </button>
              <div className="h-px bg-border-subtle my-1" />
              <Link
                href="/onboarding"
                onClick={() => setSwitcherOpen(false)}
                className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold text-voice hover:bg-voice-soft"
              >
                <PlusCircle className="h-4 w-4" strokeWidth={1.75} />
                {lang === "bn" ? "নতুন দোকান শুরু করুন" : "Start fresh shop"}
              </Link>
              <Link
                href="/showcase"
                onClick={() => setSwitcherOpen(false)}
                className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium text-ink-secondary hover:bg-rail"
              >
                <Compass className="h-4 w-4 text-voice" strokeWidth={1.75} />
                {t(COPY.nav.showcase, lang)}
              </Link>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setTtsEnabled(!ttsEnabled)}
            aria-label={ttsEnabled ? "Mute voice replies" : "Enable voice replies"}
            className={`h-9 w-9 rounded-full flex items-center justify-center border interactive-surface ${
              ttsEnabled
                ? "bg-voice-soft border-voice-border text-voice"
                : "bg-surface border-border-subtle text-ink-muted"
            }`}
          >
            {ttsEnabled ? (
              <Volume2 className="h-4 w-4" strokeWidth={1.75} />
            ) : (
              <VolumeX className="h-4 w-4" strokeWidth={1.75} />
            )}
          </button>
          <button
            type="button"
            onClick={() => setLang(lang === "bn" ? "en" : "bn")}
            className="h-9 px-3 rounded-full bg-rail text-ink-primary text-xs font-semibold hover:bg-border-subtle interactive-surface"
          >
            {lang === "bn" ? "EN" : "বাংলা"}
          </button>
        </div>
      </header>

      {/* Primary Content Area */}
      <main className="flex-1 min-w-0 pb-24 lg:pb-8">
        <div className="max-w-[1380px] mx-auto w-full">{children}</div>
      </main>

      {/* Mobile Bottom 4-Tab Bar (<1024px) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-surface/95 backdrop-blur-md border-t border-border-subtle px-2 py-1.5 grid grid-cols-4 gap-1"
      >
        {NAV_ITEMS.map(({ href, key, icon: Icon }) => {
          const active = normalizedPath === href;
          return (
            <Link
              key={href}
              href={href}
              className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-xs font-medium interactive-surface ${
                active ? "bg-voice-soft text-voice font-semibold" : "text-ink-muted"
              }`}
            >
              <Icon className="h-5 w-5" strokeWidth={active ? 2 : 1.75} />
              <span>{t(COPY.nav[key], lang)}</span>
              {key === "counter" && drafts.length > 0 && (
                <span className="absolute top-1 right-4 h-4 min-w-4 px-1 rounded-full bg-warn text-ink-on-accent text-[10px] font-bold flex items-center justify-center tabular-nums">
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
