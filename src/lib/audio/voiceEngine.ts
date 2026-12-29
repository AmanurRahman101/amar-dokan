// Browser Audio Engine: Opus 20kbps MediaRecorder + Web Audio AnalyserNode
// + Ambient Noise Detector + Synthesized Earcons + Free bn-BD TTS + Live Speech Fallback

export interface RecordedClip {
  blob: Blob;
  base64: string;
  mimeType: string;
  durationSec: number;
  liveTranscript?: string;
  avgNoiseFloor: number;
}

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === "suspended") {
    sharedAudioCtx.resume().catch(() => undefined);
  }
  return sharedAudioCtx;
}

export function playCommitChime(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const notes = [880, 1174.66]; // A5 -> D6 crisp rising confirmation
  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now + idx * 0.065);
    gain.gain.setValueAtTime(0.0001, now + idx * 0.065);
    gain.gain.exponentialRampToValueAtTime(0.09, now + idx * 0.065 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.065 + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + idx * 0.065);
    osc.stop(now + idx * 0.065 + 0.15);
  });
}

export function playAttentionTone(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  [520, 440].forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, now + idx * 0.09);
    gain.gain.setValueAtTime(0.0001, now + idx * 0.09);
    gain.gain.exponentialRampToValueAtTime(0.08, now + idx * 0.09 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.09 + 0.11);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + idx * 0.09);
    osc.stop(now + idx * 0.09 + 0.12);
  });
}

export function playUndoTone(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(620, now);
  osc.frequency.exponentialRampToValueAtTime(360, now + 0.12);
  gain.gain.setValueAtTime(0.08, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.14);
}

export function stopSpeaking(): void {
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

export function speakReply(text: string, lang: "bn" | "en", enabled = true): void {
  if (!enabled || typeof window === "undefined" || !("speechSynthesis" in window) || !text.trim()) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    const voices = window.speechSynthesis.getVoices();
    if (lang === "bn") {
      const bnVoice =
        voices.find((v) => v.lang.toLowerCase() === "bn-bd") ||
        voices.find((v) => v.lang.toLowerCase().startsWith("bn"));
      if (bnVoice) utter.voice = bnVoice;
      utter.lang = "bn-BD";
      utter.rate = 1.02;
    } else {
      const enVoice = voices.find((v) => v.lang.toLowerCase().startsWith("en"));
      if (enVoice) utter.voice = enVoice;
      utter.lang = "en-US";
      utter.rate = 1.04;
    }
    window.speechSynthesis.speak(utter);
  } catch {
    // Silent fallback when browser restricts speech synthesis
  }
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const str = typeof reader.result === "string" ? reader.result : "";
      const comma = str.indexOf(",");
      resolve(comma >= 0 ? str.slice(comma + 1) : str);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  onerror: (() => void) | null;
  start(): void;
  stop(): void;
}

export class VoiceRecorderSession {
  private stream: MediaStream | null = null;
  private recorder: MediaRecorder | null = null;
  private analyser: AnalyserNode | null = null;
  private rafId: number | null = null;
  private chunks: Blob[] = [];
  private startedAt = 0;
  private noiseSamples: number[] = [];
  private recognition: SpeechRecognitionLike | null = null;
  private liveTranscript = "";
  private mimeType = "audio/webm";

  async start(
    lang: "bn" | "en",
    onLevel: (level: number, noisy: boolean) => void,
    onInterimTranscript?: (text: string) => void
  ): Promise<void> {
    stopSpeaking();
    this.chunks = [];
    this.noiseSamples = [];
    this.liveTranscript = "";

    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        channelCount: 1,
      },
    });

    // Live Web Audio amplitude & noise monitor
    const ctx = getAudioContext();
    if (ctx) {
      const src = ctx.createMediaStreamSource(this.stream);
      this.analyser = ctx.createAnalyser();
      this.analyser.fftSize = 256;
      src.connect(this.analyser);
      const data = new Uint8Array(this.analyser.frequencyBinCount);
      const tick = () => {
        if (!this.analyser) return;
        this.analyser.getByteTimeDomainData(data);
        let sumSq = 0;
        for (let i = 0; i < data.length; i++) {
          const norm = (data[i] - 128) / 128;
          sumSq += norm * norm;
        }
        const rms = Math.sqrt(sumSq / data.length);
        const level = Math.min(1, rms * 3.6);
        this.noiseSamples.push(level);
        // Track baseline ambient floor (lower quartile of recent frames)
        const recent = this.noiseSamples.slice(-24);
        const sorted = [...recent].sort((a, b) => a - b);
        const floor = sorted[Math.floor(sorted.length * 0.25)] ?? 0;
        onLevel(level, floor > 0.34);
        this.rafId = window.requestAnimationFrame(tick);
      };
      tick();
    }

    // Compressed Opus 20 kbps (~2.5 KB/sec for BD 3G/4G)
    const preferredTypes = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"];
    const picked = preferredTypes.find((t) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(t));
    this.mimeType = picked ?? "audio/webm";
    this.recorder = new MediaRecorder(this.stream, {
      mimeType: picked,
      audioBitsPerSecond: 20_000,
    });
    this.recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) this.chunks.push(ev.data);
    };
    this.startedAt = Date.now();
    this.recorder.start(150);

    // Optional browser Web Speech API live preview (makes local mode genuinely voice-interactive!)
    const SpeechRecCtor =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionLike }).webkitSpeechRecognition;
    if (SpeechRecCtor) {
      try {
        const rec = new SpeechRecCtor();
        rec.lang = lang === "bn" ? "bn-BD" : "en-US";
        rec.continuous = true;
        rec.interimResults = true;
        rec.onresult = (e) => {
          const joined = Array.from(e.results)
            .map((r) => r[0]?.transcript ?? "")
            .join(" ")
            .trim();
          this.liveTranscript = joined;
          onInterimTranscript?.(joined);
        };
        rec.onerror = () => undefined;
        rec.start();
        this.recognition = rec;
      } catch {
        this.recognition = null;
      }
    }
  }

  async stop(): Promise<RecordedClip | null> {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.analyser = null;

    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch {
        // ignore
      }
      this.recognition = null;
    }

    const recorder = this.recorder;
    this.recorder = null;

    const blob = await new Promise<Blob | null>((resolve) => {
      if (!recorder || recorder.state === "inactive") {
        resolve(this.chunks.length > 0 ? new Blob(this.chunks, { type: this.mimeType }) : null);
        return;
      }
      recorder.onstop = () => {
        resolve(new Blob(this.chunks, { type: this.mimeType }));
      };
      recorder.stop();
    });

    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }

    if (!blob) return null;
    const durationSec = Math.max(0.5, Number(((Date.now() - this.startedAt) / 1000).toFixed(1)));
    const base64 = await blobToBase64(blob);
    const avgNoiseFloor =
      this.noiseSamples.length > 0
        ? this.noiseSamples.reduce((a, b) => a + b, 0) / this.noiseSamples.length
        : 0;

    return {
      blob,
      base64,
      mimeType: this.mimeType.split(";")[0],
      durationSec,
      liveTranscript: this.liveTranscript || undefined,
      avgNoiseFloor,
    };
  }
}
