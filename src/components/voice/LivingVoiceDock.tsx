"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  CornerDownLeft,
  Loader2,
  Mic,
  Radio,
  Square,
} from "lucide-react";
import { useShop } from "@/components/providers/ShopProvider";
import { VoiceRecorderSession } from "@/lib/audio/voiceEngine";
import { compressImageToWebP } from "@/lib/image/compressImage";
import { COPY, t } from "@/lib/i18n/strings";

export function LivingVoiceDock() {
  const {
    shop,
    lang,
    isProcessingVoice,
    processUtterance,
    processPhoto,
    locations,
    liveVoiceEnabled,
    liveVoiceModel,
    liveVoiceStatus,
    liveAudioLevel,
    liveTranscript,
    liveVoiceError,
    startLiveVoice,
    stopLiveVoice,
    sendLiveText,
  } = useShop();

  const [recording, setRecording] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [noisyWarning, setNoisyWarning] = useState(false);
  const [interimText, setInterimText] = useState("");
  const [micError, setMicError] = useState<string | null>(null);
  const [typedInput, setTypedInput] = useState("");
  const [photoMenuOpen, setPhotoMenuOpen] = useState(false);
  const [selectedTrigger, setSelectedTrigger] = useState<
    "challan_ocr" | "part_match" | "label_read"
  >("challan_ocr");

  const sessionRef = useRef<VoiceRecorderSession | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const photoMenuRef = useRef<HTMLDivElement | null>(null);

  const isLiveActive = liveVoiceStatus !== "idle";
  const isLiveConnecting = liveVoiceStatus === "connecting";

  useEffect(() => {
    if (!photoMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (photoMenuRef.current && !photoMenuRef.current.contains(e.target as Node)) {
        setPhotoMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPhotoMenuOpen(false);
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [photoMenuOpen]);

  const dynamicPlaceholder =
    shop?.presetType === "auto_parts"
      ? lang === "bn"
        ? "যেমন: একজিওর ব্রেক প্যাড কই?"
        : "e.g., Where is Axio brake pad?"
      : shop?.presetType === "hardware"
      ? lang === "bn"
        ? "যেমন: ২ ইঞ্চি স্ক্রু কয়টা আছে?"
        : "e.g., How many 2-inch brass screws?"
      : shop?.presetType === "pharmacy"
      ? lang === "bn"
        ? "যেমন: ২ পাতা নাপা ৫০০ বিক্রি..."
        : "e.g., Sold 2 strips Napa 500..."
      : t(COPY.voice.speakPlaceholder, lang);

  const stopClipRecording = useCallback(async () => {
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

  const startClipRecording = useCallback(async () => {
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
          ? "মাইক অনুমতি পাওয়া যায়নি — নিচে লিখেও হিসাব করতে পারবেন।"
          : "Microphone blocked — allow access or type below."
      );
    }
  }, [isProcessingVoice, lang, recording]);

  const handleToggleMic = useCallback(async () => {
    setMicError(null);
    setPhotoMenuOpen(false);

    if (isLiveActive) {
      await stopLiveVoice();
      return;
    }
    if (recording) {
      await stopClipRecording();
      return;
    }

    // Primary path: Latest Gemini Live 1 real-time voice over WebRTC
    if (liveVoiceEnabled) {
      const started = await startLiveVoice();
      if (started) return;
      // Graceful fallback to Opus clip recording if WebRTC/network hiccups
    }

    await startClipRecording();
  }, [
    isLiveActive,
    liveVoiceEnabled,
    recording,
    startClipRecording,
    startLiveVoice,
    stopClipRecording,
    stopLiveVoice,
  ]);

  useEffect(() => {
    const isInteractiveTarget = (target: EventTarget | null) => {
      const el = target as HTMLElement | null;
      if (!el) return false;
      const tag = el.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || tag === "BUTTON" || tag === "A") {
        return true;
      }
      return Boolean(el.closest('[role="dialog"]'));
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.repeat || isInteractiveTarget(e.target) || isLiveActive) return;
      e.preventDefault();
      if (!recording && !isProcessingVoice) void startClipRecording();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code !== "Space" || isInteractiveTarget(e.target) || isLiveActive) return;
      e.preventDefault();
      if (recording) void stopClipRecording();
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [isLiveActive, isProcessingVoice, recording, startClipRecording, stopClipRecording]);

  const handleTextSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const clean = typedInput.trim();
    if (!clean || isProcessingVoice) return;
    setTypedInput("");
    if (isLiveActive && !isLiveConnecting) {
      await sendLiveText(clean);
      return;
    }
    await processUtterance({ text: clean });
  };

  const handlePickPhoto = (trigger: "challan_ocr" | "part_match" | "label_read") => {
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

  const activeLevel = isLiveActive ? liveAudioLevel : audioLevel;
  const isListeningVisual = recording || isLiveActive;
  const outerRingScale = isListeningVisual ? 1 + activeLevel * 0.28 : 1;

  const livePlaceholder =
    liveVoiceStatus === "connecting"
      ? lang === "bn"
        ? "লাইভ ভয়েস সংযুক্ত হচ্ছে..."
        : "Connecting live voice..."
      : liveVoiceStatus === "speaking"
      ? lang === "bn"
        ? "আমার দোকান উত্তর দিচ্ছে..."
        : "Amar Dokan is replying..."
      : liveVoiceStatus === "working"
      ? lang === "bn"
        ? "দোকানের খাতা আপডেট হচ্ছে..."
        : "Updating shop ledger..."
      : lang === "bn"
      ? "লাইভ শুনছে — স্বাভাবিকভাবে বাংলায় বলুন..."
      : "Live listening — speak naturally...";

  return (
    <div aria-label="Voice Command Bar" className="w-full max-w-xl mx-auto space-y-2.5">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Single Calm Floating Command Bar: Mic / Live Pill + Text Input + Quiet Camera */}
      <div className="rounded-full bg-surface p-1.5 pl-2 shadow-[var(--shadow-sheet)] border border-white/80 flex items-center gap-2">
        {/* Hero Cerulean Live / Mic Pill */}
        <div className="relative shrink-0">
          <span
            aria-hidden="true"
            style={{
              transform: `scale(${outerRingScale})`,
              opacity: isListeningVisual ? 0.35 + activeLevel * 0.45 : 0,
            }}
            className={`pointer-events-none absolute inset-0 rounded-full transition-transform duration-75 ${
              noisyWarning ? "bg-warn" : isLiveActive ? "bg-ok" : "bg-voice"
            }`}
          />
          <button
            type="button"
            onClick={handleToggleMic}
            disabled={isProcessingVoice}
            aria-pressed={isListeningVisual}
            title={
              liveVoiceEnabled
                ? `${liveVoiceModel} live voice`
                : lang === "bn"
                ? "ভয়েস রেকর্ড করুন"
                : "Record voice"
            }
            className={`relative z-10 h-11 px-5 rounded-full font-semibold text-sm whitespace-nowrap flex items-center gap-2 voice-pressable disabled:opacity-70 ${
              isLiveConnecting || isProcessingVoice
                ? "bg-voice text-ink-on-accent"
                : isLiveActive
                ? "bg-danger text-ink-on-accent"
                : recording
                ? noisyWarning
                  ? "bg-warn text-ink-on-accent"
                  : "bg-danger text-ink-on-accent"
                : "bg-voice hover:bg-voice-hover text-ink-on-accent"
            }`}
          >
            {isLiveConnecting || isProcessingVoice ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} />
                <span>
                  {isLiveConnecting
                    ? lang === "bn"
                      ? "যুক্ত হচ্ছে..."
                      : "Connecting..."
                    : lang === "bn"
                    ? "মিলছি..."
                    : "Working..."}
                </span>
              </>
            ) : isLiveActive || recording ? (
              <>
                <Square className="h-3.5 w-3.5 fill-current" />
                <span>{lang === "bn" ? "থামান" : "Stop"}</span>
              </>
            ) : (
              <>
                <Mic className="h-4 w-4" strokeWidth={2} />
                <span>{lang === "bn" ? "বলুন" : "Speak"}</span>
              </>
            )}
          </button>
        </div>

        {/* Inline Quiet Text Input (doubles as live text barge-in when connected!) */}
        <form onSubmit={handleTextSubmit} className="flex-1 min-w-0 flex items-center gap-1">
          <input
            type="text"
            value={typedInput}
            onChange={(e) => setTypedInput(e.target.value)}
            placeholder={
              isLiveActive
                ? livePlaceholder
                : recording
                ? interimText || t(COPY.voice.listeningTap, lang)
                : dynamicPlaceholder
            }
            className="flex-1 min-w-0 h-10 px-2 bg-transparent text-sm text-ink-primary placeholder:text-ink-muted focus:outline-none"
          />
          {typedInput.trim() && (
            <button
              type="submit"
              disabled={isProcessingVoice}
              aria-label="Send command"
              className="h-9 w-9 rounded-full bg-voice-soft text-voice hover:bg-voice hover:text-ink-on-accent flex items-center justify-center shrink-0 interactive-surface"
            >
              <CornerDownLeft className="h-4 w-4" strokeWidth={2} />
            </button>
          )}
        </form>

        {/* Quiet Camera Trigger for Rare Challan / Part Photos */}
        <div ref={photoMenuRef} className="relative shrink-0">
          <button
            type="button"
            disabled={isProcessingVoice || recording || isLiveActive}
            onClick={() => setPhotoMenuOpen((v) => !v)}
            aria-label={t(COPY.voice.photo, lang)}
            title={t(COPY.voice.photo, lang)}
            className="h-10 w-10 rounded-full text-ink-muted hover:text-ink-primary hover:bg-rail flex items-center justify-center interactive-surface disabled:opacity-45"
          >
            <Camera className="h-[18px] w-[18px]" strokeWidth={1.75} />
          </button>

          {photoMenuOpen && (
            <div className="absolute right-0 top-12 w-56 z-40 rounded-2xl bg-surface border border-border-strong p-1.5 shadow-[var(--shadow-sheet)] space-y-0.5 text-left">
              <button
                type="button"
                onClick={() => handlePickPhoto("challan_ocr")}
                className="w-full text-left px-3 py-2 rounded-xl text-sm font-medium text-ink-primary hover:bg-rail interactive-surface"
              >
                {lang === "bn" ? "চালান / মেমো ছবি" : "Supplier challan photo"}
              </button>
              <button
                type="button"
                onClick={() => handlePickPhoto("part_match")}
                className="w-full text-left px-3 py-2 rounded-xl text-sm font-medium text-ink-primary hover:bg-rail interactive-surface"
              >
                {lang === "bn" ? "অচেনা ছোট মাল" : "Mystery / tiny part"}
              </button>
              <button
                type="button"
                onClick={() => handlePickPhoto("label_read")}
                className="w-full text-left px-3 py-2 rounded-xl text-sm font-medium text-ink-primary hover:bg-rail interactive-surface"
              >
                {lang === "bn" ? "ওষুধ / মেয়াদ লেবেল" : "Medicine / expiry label"}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Live Voice Active Status & Rolling Captions (shown ONLY during active live call) */}
      {isLiveActive && (
        <div className="rounded-2xl bg-surface/95 backdrop-blur-md border border-white/80 px-4 py-2.5 shadow-[var(--shadow-card)] text-left space-y-1">
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-voice">
            <span className="inline-flex items-center gap-1.5">
              <Radio className="h-3.5 w-3.5 text-ok animate-pulse" strokeWidth={2.2} />
              {liveVoiceStatus === "speaking"
                ? lang === "bn"
                  ? "আমার দোকান বলছে"
                  : "Speaking"
                : liveVoiceStatus === "working"
                ? lang === "bn"
                  ? "খাতা আপডেট হচ্ছে"
                  : "Updating ledger"
                : lang === "bn"
                ? "লাইভ ভয়েস চালু"
                : "Live voice connected"}
            </span>
            <span className="text-ink-muted font-medium">{liveVoiceModel}</span>
          </div>
          {liveTranscript.user && (
            <p className="text-xs text-ink-muted truncate">
              <span className="font-semibold text-ink-secondary">
                {lang === "bn" ? "আপনি: " : "You: "}
              </span>
              {liveTranscript.user}
            </p>
          )}
          {liveTranscript.model && (
            <p className="text-xs font-medium text-ink-primary line-clamp-2">
              {liveTranscript.model}
            </p>
          )}
        </div>
      )}

      {/* Conditional Alerts (shown ONLY when triggered) */}
      {noisyWarning && recording && (
        <div className="rounded-full bg-warn-soft border border-warn-border px-3.5 py-1.5 inline-flex items-center gap-2 text-xs font-semibold text-warn-ink">
          <AlertTriangle className="h-3.5 w-3.5 text-warn" strokeWidth={2} />
          <span>{t(COPY.voice.noisyWarn, lang)}</span>
        </div>
      )}
      {(micError || liveVoiceError) && (
        <p className="rounded-xl bg-danger-soft border border-danger-border px-3.5 py-2 text-xs text-danger-ink">
          {micError || liveVoiceError}
        </p>
      )}
    </div>
  );
}
