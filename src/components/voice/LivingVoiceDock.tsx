"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  CornerDownLeft,
  Footprints,
  HelpCircle,
  Loader2,
  Mic,
  Square,
  X,
} from "lucide-react";
import { useShop } from "@/components/providers/ShopProvider";
import { VoiceRecorderSession } from "@/lib/audio/voiceEngine";
import { compressImageToWebP } from "@/lib/image/compressImage";
import { COPY, t } from "@/lib/i18n/strings";
import type { ShopArchetypeId } from "@/lib/types";

const QUICK_EXAMPLES: Record<"mudir_dokan" | "hardware" | "pharmacy", Array<{ bn: string; en: string }>> = {
  mudir_dokan: [
    { bn: "২টা লাক্স আর রহিম ভাইকে ৩ কেজি মিনিকেট বাকি", en: "2 Lux and 3 kg Miniket baki to Rahim" },
    { bn: "রূপচাঁদা তেল ১টা বিক্রি", en: "Sold 1 Rupchanda oil" },
    { bn: "মিনিকেট চাল কোথায় আছে, কয়টা?", en: "Where is Miniket rice and how much?" },
  ],
  hardware: [
    { bn: "১০টা ২ ইঞ্চি ব্রাস স্ক্রু বিক্রি", en: "Sold 10 2-inch brass screws" },
    { bn: "২ ইঞ্চি ব্রাস স্ক্রু কোথায় আছে?", en: "Where is 2-inch brass screw?" },
    { bn: "মিজান মিস্ত্রিকে ৫ গজ বিআরবি লাল তার বাকি", en: "5 goj BRB red cable baki to Mizan" },
  ],
  pharmacy: [
    { bn: "২ পাতা নাপা ৫০০ আর ১ পাতা সেকলো ২০ বিক্রি", en: "Sold 2 strips Napa 500 and 1 Seclo 20" },
    { bn: "সেকলো ১ পাতা বিক্রি", en: "Sold 1 strip Seclo" },
    { bn: "নাপা এক্সটেন্ড কোথায় আছে?", en: "Where is Napa Extend?" },
  ],
};

function getExamplesForPreset(preset?: ShopArchetypeId) {
  if (preset === "hardware" || preset === "pharmacy") return QUICK_EXAMPLES[preset];
  return QUICK_EXAMPLES.mudir_dokan;
}

export function LivingVoiceDock() {
  const { shop, lang, isProcessingVoice, processUtterance, processPhoto, locations } = useShop();

  const [recording, setRecording] = useState(false);
  const [walkTourMode, setWalkTourMode] = useState(false);
  const [showExamples, setShowExamples] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [noisyWarning, setNoisyWarning] = useState(false);
  const [interimText, setInterimText] = useState("");
  const [micError, setMicError] = useState<string | null>(null);
  const [typedInput, setTypedInput] = useState("");
  const [photoMenuOpen, setPhotoMenuOpen] = useState(false);
  const [selectedTrigger, setSelectedTrigger] = useState<
    "challan_ocr" | "part_match" | "label_read" | "variant_ref" | "rack_anchor"
  >("challan_ocr");

  const sessionRef = useRef<VoiceRecorderSession | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stopRecording = useCallback(async () => {
    if (!sessionRef.current) return;
    setRecording(false);
    setAudioLevel(0);
    setNoisyWarning(false);
    const session = sessionRef.current;
    sessionRef.current = null;
    const clip = await session.stop();
    setInterimText("");
    if (clip) {
      await processUtterance({ clip });
    }
  }, [processUtterance]);

  const startRecording = useCallback(async () => {
    if (recording || isProcessingVoice) return;
    setMicError(null);
    setPhotoMenuOpen(false);
    try {
      const session = new VoiceRecorderSession();
      sessionRef.current = session;
      setRecording(true);
      await session.start(
        lang,
        (lvl, noisy) => {
          setAudioLevel(lvl);
          setNoisyWarning(noisy);
        },
        (txt) => setInterimText(txt)
      );
    } catch {
      sessionRef.current = null;
      setRecording(false);
      setMicError(
        lang === "bn"
          ? "মাইক্রোফোন অনুমতি পাওয়া যায়নি — ব্রাউজার সেটিংস চেক করুন অথবা নিচে লিখুন।"
          : "Microphone permission blocked — allow mic access or type below."
      );
    }
  }, [isProcessingVoice, lang, recording]);

  const handleToggleMic = useCallback(() => {
    if (recording) {
      stopRecording();
    } else {
      startRecording();
    }
  }, [recording, startRecording, stopRecording]);

  // Desktop Spacebar Push-to-Talk
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.repeat) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      e.preventDefault();
      if (!recording && !isProcessingVoice) startRecording();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code !== "Space") return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      e.preventDefault();
      if (recording) stopRecording();
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [isProcessingVoice, recording, startRecording, stopRecording]);

  const handleTextSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const clean = typedInput.trim();
    if (!clean || isProcessingVoice) return;
    setTypedInput("");
    await processUtterance({ text: clean });
  };

  const handlePickPhoto = (
    trigger: "challan_ocr" | "part_match" | "label_read" | "variant_ref" | "rack_anchor"
  ) => {
    setSelectedTrigger(trigger);
    setPhotoMenuOpen(false);
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const compressed = await compressImageToWebP(file);
    await processPhoto({
      base64: compressed.base64,
      dataUrl: compressed.dataUrl,
      mimeType: compressed.mimeType,
      trigger: selectedTrigger,
      targetLocationId: locations[0]?.id,
    });
  };

  const examples = getExamplesForPreset(shop?.presetType);
  const outerRingScale = recording ? 1 + audioLevel * 0.32 : 1;

  return (
    <section
      aria-label="Voice Command Dock"
      className="rounded-2xl bg-surface border border-border-subtle p-4 space-y-3 shadow-[var(--shadow-card)]"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileChange}
        className="hidden"
      />

      {walkTourMode && (
        <div className="rounded-xl bg-voice-soft border border-voice-border px-3 py-2 flex items-start justify-between gap-2">
          <p className="text-xs text-ink-secondary leading-relaxed">
            <span className="font-bold text-voice">
              {lang === "bn" ? "দোকান চেনান: " : "Walk & Talk: "}
            </span>
            {lang === "bn"
              ? "এক এক করে বলুন কোন তাকে কী আছে আর কয়টা আছে।"
              : "Walk rack by rack saying what item is where and how many."}
          </p>
          <button
            type="button"
            onClick={() => setWalkTourMode(false)}
            aria-label="Close walk mode"
            className="text-ink-muted hover:text-ink-primary shrink-0"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>
      )}

      {noisyWarning && recording && (
        <div className="rounded-xl bg-warn-soft border border-warn-border px-3 py-2 flex items-center gap-2 text-xs font-semibold text-warn-ink">
          <AlertTriangle className="h-4 w-4 shrink-0 text-warn" strokeWidth={2} />
          <span>{t(COPY.voice.noisyWarn, lang)}</span>
        </div>
      )}

      {micError && (
        <div className="rounded-xl bg-danger-soft border border-danger-border px-3 py-2 text-xs text-danger-ink">
          {micError}
        </div>
      )}

      {/* Sleek Primary Voice Bar */}
      <div className="flex items-center justify-between gap-2.5">
        <div className="relative shrink-0">
          <button
            type="button"
            disabled={isProcessingVoice || recording}
            onClick={() => setPhotoMenuOpen((v) => !v)}
            className="h-12 w-12 rounded-xl bg-rail text-ink-secondary hover:text-ink-primary hover:bg-border-subtle disabled:opacity-50 flex items-center justify-center interactive-surface"
            aria-label={t(COPY.voice.photo, lang)}
            title={t(COPY.voice.photo, lang)}
          >
            <Camera className="h-5 w-5" strokeWidth={1.75} />
          </button>

          {photoMenuOpen && (
            <div className="absolute left-0 top-14 w-60 z-40 rounded-2xl bg-surface border border-border-strong p-1.5 shadow-[var(--shadow-sheet)] space-y-1">
              <p className="px-2.5 py-1 text-xs font-semibold text-ink-muted">
                {lang === "bn" ? "ছবি তুলুন (<150 KB)" : "Occasional photo"}
              </p>
              <button
                type="button"
                onClick={() => handlePickPhoto("challan_ocr")}
                className="w-full text-left px-3 py-2 rounded-xl text-xs hover:bg-rail interactive-surface"
              >
                <span className="font-bold block text-sm">
                  {lang === "bn" ? "চালান / মেমো স্ক্যান" : "Supplier challan OCR"}
                </span>
                <span className="text-ink-muted">
                  {lang === "bn" ? "খসড়া বানিয়ে মিলিয়ে নেবে" : "Drafts lines for review"}
                </span>
              </button>
              <button
                type="button"
                onClick={() => handlePickPhoto("part_match")}
                className="w-full text-left px-3 py-2 rounded-xl text-xs hover:bg-rail interactive-surface"
              >
                <span className="font-bold block text-sm">
                  {lang === "bn" ? "ছোট বা অচেনা মাল" : "Mystery / tiny part"}
                </span>
                <span className="text-ink-muted">
                  {lang === "bn" ? "ছবি দিয়ে তাক খুঁজবে" : "Finds matching shelf"}
                </span>
              </button>
              <button
                type="button"
                onClick={() => handlePickPhoto("label_read")}
                className="w-full text-left px-3 py-2 rounded-xl text-xs hover:bg-rail interactive-surface"
              >
                <span className="font-bold block text-sm">
                  {lang === "bn" ? "ওষুধ / মেয়াদ / লেবেল" : "Medicine / label read"}
                </span>
                <span className="text-ink-muted">
                  {lang === "bn" ? "নাম, পাওয়ার ও মেয়াদ" : "Strength, batch & expiry"}
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Center Hero Mic Pill */}
        <div className="relative flex-1 flex justify-center">
          <div className="relative flex items-center justify-center w-full max-w-[260px]">
            <span
              aria-hidden="true"
              style={{
                transform: `scale(${outerRingScale})`,
                opacity: recording ? 0.32 + audioLevel * 0.42 : 0,
              }}
              className={`pointer-events-none absolute inset-0 rounded-full transition-transform duration-75 ${
                noisyWarning ? "bg-warn" : "bg-voice"
              }`}
            />

            <button
              type="button"
              onClick={handleToggleMic}
              disabled={isProcessingVoice}
              aria-pressed={recording}
              className={`relative z-10 w-full h-14 px-5 rounded-full font-semibold text-base whitespace-nowrap flex items-center justify-center gap-2.5 voice-pressable shadow-[var(--shadow-dock)] disabled:opacity-70 ${
                recording
                  ? noisyWarning
                    ? "bg-warn text-ink-on-accent"
                    : "bg-danger text-ink-on-accent"
                  : "bg-voice hover:bg-voice-hover text-ink-on-accent"
              }`}
            >
              {isProcessingVoice ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" strokeWidth={2} />
                  <span>{t(COPY.voice.processing, lang)}</span>
                </>
              ) : recording ? (
                <>
                  <Square className="h-4 w-4 fill-current" />
                  <span>{lang === "bn" ? "থামান" : "Stop"}</span>
                </>
              ) : (
                <>
                  <Mic className="h-5 w-5" strokeWidth={2} />
                  <span>{t(COPY.voice.tapToSpeak, lang)}</span>
                </>
              )}
            </button>
          </div>
        </div>

        <button
          type="button"
          disabled={isProcessingVoice}
          onClick={() => setWalkTourMode((v) => !v)}
          className={`shrink-0 h-12 w-12 rounded-xl flex items-center justify-center interactive-surface ${
            walkTourMode
              ? "bg-voice-soft text-voice border border-voice-border"
              : "bg-rail text-ink-secondary hover:text-ink-primary hover:bg-border-subtle"
          }`}
          aria-label={t(COPY.voice.walkTour, lang)}
          title={t(COPY.voice.walkTour, lang)}
        >
          <Footprints className="h-5 w-5" strokeWidth={1.75} />
        </button>
      </div>

      {/* Live Interim Speech Preview */}
      {recording && (
        <p className="text-xs font-medium text-voice text-center">
          {interimText || t(COPY.voice.listeningTap, lang)}
        </p>
      )}

      {/* Clean Single-Line Text Fallback + Subtle On-Demand Examples Toggle */}
      <form onSubmit={handleTextSubmit} className="flex items-center gap-1.5">
        <input
          type="text"
          value={typedInput}
          onChange={(e) => setTypedInput(e.target.value)}
          placeholder={t(COPY.voice.speakPlaceholder, lang)}
          className="flex-1 min-w-0 h-10 px-3 rounded-xl bg-elevated border border-border-subtle text-sm text-ink-primary placeholder:text-ink-muted focus:border-voice"
        />
        <button
          type="submit"
          disabled={!typedInput.trim() || isProcessingVoice}
          aria-label="Send command"
          className="h-10 w-10 rounded-xl bg-rail text-ink-primary hover:bg-voice hover:text-ink-on-accent disabled:opacity-40 flex items-center justify-center shrink-0 interactive-surface"
        >
          <CornerDownLeft className="h-4 w-4" strokeWidth={2} />
        </button>
        <button
          type="button"
          onClick={() => setShowExamples((v) => !v)}
          aria-expanded={showExamples}
          aria-label={lang === "bn" ? "উদাহরণ দেখুন" : "Show voice examples"}
          title={lang === "bn" ? "কীভাবে বলবেন?" : "Voice examples"}
          className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 interactive-surface ${
            showExamples ? "bg-voice-soft text-voice" : "bg-rail text-ink-muted hover:text-ink-primary"
          }`}
        >
          <HelpCircle className="h-4 w-4" strokeWidth={1.75} />
        </button>
      </form>

      {/* Collapsible Examples Drawer — clean by default, 1 tap to reveal */}
      {showExamples && (
        <div className="pt-1 flex flex-wrap gap-1.5">
          {examples.map((ex) => {
            const label = lang === "bn" ? ex.bn : ex.en;
            return (
              <button
                key={ex.en}
                type="button"
                disabled={isProcessingVoice}
                onClick={() => {
                  processUtterance({ text: label });
                  setShowExamples(false);
                }}
                className="px-3 py-1.5 rounded-full bg-rail hover:bg-voice-soft hover:text-voice text-xs font-medium text-ink-secondary text-left interactive-surface"
              >
                “{label}”
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
