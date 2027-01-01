"use client";

import { GoogleGenAI, InteractionWebRTCTransport } from "@google/genai";
import type { InteractionWebRTCConnection } from "@google/genai";
import {
  buildLiveShopSystemInstruction,
  DEFAULT_LIVE_MODEL,
  DEFAULT_LIVE_VOICE,
  LIVE_SHOP_TOOLS,
} from "@/lib/ai/liveConfig";
import type { Item, ItemAlias, Lang, LocationNode, Party, Shop, StockBalance } from "@/lib/types";

export type LiveVoiceStatus = "idle" | "connecting" | "listening" | "speaking" | "working";

export interface LiveToolResult {
  ok: boolean;
  summary: string;
  data?: unknown;
}

export interface LiveVoiceCallbacks {
  onStatus: (status: LiveVoiceStatus) => void;
  onAudioLevel: (level: number) => void;
  onTranscript: (update: { user?: string; model?: string }) => void;
  onToolCall: (name: string, args: Record<string, unknown>) => Promise<LiveToolResult>;
  onError: (message: string) => void;
  onEnded: () => void;
}

export interface LiveSessionBootstrap {
  apiBase?: string;
  browserApiKey?: string;
  isStaticExport?: boolean;
  shop: Pick<Shop, "name" | "nameBn" | "presetType"> | null;
  lang: Lang;
  locations: LocationNode[];
  items: Item[];
  aliases: ItemAlias[];
  balances: StockBalance[];
  parties: Party[];
}

export class GeminiLiveVoiceClient {
  private session: InteractionWebRTCConnection | null = null;
  private transport: InteractionWebRTCTransport | null = null;
  private mediaStream: MediaStream | null = null;
  private audioElement: HTMLAudioElement | null = null;
  private audioCtx: AudioContext | null = null;
  private rafId: number | null = null;
  private closed = false;
  private userTranscripts = new Map<string, string>();
  private modelTranscripts = new Map<string, string>();

  async start(bootstrap: LiveSessionBootstrap, callbacks: LiveVoiceCallbacks): Promise<void> {
    this.closed = false;
    this.userTranscripts.clear();
    this.modelTranscripts.clear();
    callbacks.onStatus("connecting");

    try {
      // 1. Capture microphone with acoustic echo cancellation + noise suppression (WebRTC best practice)
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
      });

      this.startAudioMeter(this.mediaStream, callbacks.onAudioLevel);

      // 2. Mint interaction + ephemeral interaction-scoped auth_token
      const { interactionId, authToken } = await this.mintSession(bootstrap);
      if (this.closed) {
        await this.cleanup();
        return;
      }

      // 3. Prepare hidden <audio> element for native WebRTC remote voice playback (Fola)
      const audioEl = document.createElement("audio");
      audioEl.autoplay = true;
      audioEl.setAttribute("playsinline", "true");
      audioEl.style.display = "none";
      document.body.appendChild(audioEl);
      this.audioElement = audioEl;

      const connectWithToken = async () => {
        const transport = new InteractionWebRTCTransport({
          mediaStream: this.mediaStream,
          audioElement: audioEl,
        });
        this.transport = transport;
        const clientAi = new GoogleGenAI({
          apiKey: authToken,
          httpOptions: { apiVersion: "v1beta" },
        });
        const session = await clientAi.interactions.connect(
          interactionId,
          { transport, api_version: "v1beta" },
          { timeout_ms: 30_000 }
        );
        this.session = session;
        return session;
      };

      let session = await connectWithToken();
      if (this.closed) {
        await this.stop();
        return;
      }

      callbacks.onStatus("listening");

      // 4. Consume Live Interactions server events (handling mid-call reconnection cleanly)
      void (async () => {
        try {
          while (!this.closed) {
            let needsReconnect = false;
            for await (const raw of session.receive()) {
              if (this.closed) break;
              const event = raw as unknown as Record<string, unknown>;
              const type = String(event.event_type ?? "");

              if (type === "interaction.requires_reconnection") {
                needsReconnect = true;
                break;
              }

              if (type === "interaction.completed" || type === "interaction.cancelled" || type === "interaction.canceled") {
                this.closed = true;
                break;
              }

              if (type === "error") {
                const errObj = event.error as { message?: string; code?: string } | undefined;
                callbacks.onError(errObj?.message || errObj?.code || "Live voice connection error");
                this.closed = true;
                break;
              }

              if (type === "output.audio.start") {
                callbacks.onStatus("speaking");
              } else if (type === "output.interrupted") {
                callbacks.onStatus("listening");
              } else if (type === "interaction.status_update") {
                const st = String(event.status ?? "");
                if (st === "idle") callbacks.onStatus("listening");
                else if (st === "requires_action") callbacks.onStatus("working");
              } else if (
                type === "output.transcript.start" ||
                type === "output.transcript.delta" ||
                type === "output.transcript.stop"
              ) {
                const tid = String(event.transcript_id ?? "default");
                const source = String(event.source ?? "model");
                const chunk = String(event.text ?? event.delta ?? "");
                if (source === "user") {
                  const prev = type === "output.transcript.start" ? "" : this.userTranscripts.get(tid) ?? "";
                  const next =
                    type === "output.transcript.stop" && chunk
                      ? chunk
                      : `${prev}${chunk}`;
                  this.userTranscripts.set(tid, next);
                  if (next.trim()) callbacks.onTranscript({ user: next.trim() });
                } else {
                  const prev = type === "output.transcript.start" ? "" : this.modelTranscripts.get(tid) ?? "";
                  const next =
                    type === "output.transcript.stop" && chunk
                      ? chunk
                      : `${prev}${chunk}`;
                  this.modelTranscripts.set(tid, next);
                  if (next.trim()) callbacks.onTranscript({ model: next.trim() });
                }
              } else if (type === "function_call") {
                const callId = String(event.call_id ?? event.id ?? "");
                const name = String(event.name ?? "");
                const rawArgs = event.arguments;
                const args: Record<string, unknown> =
                  typeof rawArgs === "string"
                    ? (JSON.parse(rawArgs || "{}") as Record<string, unknown>)
                    : ((rawArgs as Record<string, unknown>) ?? {});

                callbacks.onStatus("working");
                let toolRes: LiveToolResult;
                try {
                  toolRes = await callbacks.onToolCall(name, args);
                } catch (err) {
                  toolRes = {
                    ok: false,
                    summary: err instanceof Error ? err.message : "Tool execution failed",
                  };
                }

                if (!this.closed && this.session) {
                  await this.session.send({
                    event_type: "function_result",
                    call_id: callId,
                    name,
                    is_error: !toolRes.ok,
                    result: JSON.stringify(toolRes),
                  } as never);
                }
              }
            }

            if (needsReconnect && !this.closed) {
              callbacks.onStatus("connecting");
              try {
                session.detach();
              } catch {
                // ignore detach errors during reconnect
              }
              session = await connectWithToken();
              callbacks.onStatus("listening");
            } else {
              break;
            }
          }
        } catch (err) {
          if (!this.closed) {
            callbacks.onError(err instanceof Error ? err.message : "Live voice disconnected");
          }
        } finally {
          await this.cleanup();
          callbacks.onStatus("idle");
          callbacks.onEnded();
        }
      })();
    } catch (err) {
      await this.cleanup();
      callbacks.onStatus("idle");
      throw err;
    }
  }

  async sendTextBargeIn(text: string): Promise<void> {
    if (!this.session || this.closed || !text.trim()) return;
    await this.session.send({
      event_type: "input",
      content: [{ type: "text", text: text.trim() }],
      mode: "immediate",
    } as never);
  }

  async stop(): Promise<void> {
    if (this.closed) return;
    this.closed = true;
    const active = this.session;
    this.session = null;
    if (active) {
      try {
        await active.complete();
      } catch {
        try {
          active.detach();
        } catch {
          // ignore
        }
      }
    }
    await this.cleanup();
  }

  private async mintSession(
    bootstrap: LiveSessionBootstrap
  ): Promise<{ interactionId: string; authToken: string }> {
    const apiBase = bootstrap.apiBase ?? "";
    const canUseServer = !bootstrap.isStaticExport || Boolean(apiBase);

    if (canUseServer) {
      const res = await fetch(`${apiBase}/api/live/session`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shop: bootstrap.shop,
          lang: bootstrap.lang,
          locations: bootstrap.locations,
          items: bootstrap.items,
          aliases: bootstrap.aliases,
          balances: bootstrap.balances,
          parties: bootstrap.parties,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { interactionId?: string; authToken?: string };
        if (data.interactionId && data.authToken) {
          return { interactionId: data.interactionId, authToken: data.authToken };
        }
      }
    }

    // Fallback for static GitHub Pages when user provides a local browser API key in Owner Vault
    if (bootstrap.browserApiKey) {
      const systemInstruction = buildLiveShopSystemInstruction({
        shop: bootstrap.shop,
        lang: bootstrap.lang,
        locations: bootstrap.locations,
        items: bootstrap.items,
        aliases: bootstrap.aliases,
        balances: bootstrap.balances,
        parties: bootstrap.parties,
      });
      const ai = new GoogleGenAI({
        apiKey: bootstrap.browserApiKey,
        httpOptions: { apiVersion: "v1beta" },
      });
      const interaction = await ai.interactions.create({
        model: DEFAULT_LIVE_MODEL,
        store: false,
        system_instruction: systemInstruction,
        tools: LIVE_SHOP_TOOLS,
        generation_config: {
          thinking_level: "minimal",
          speech_config: [
            {
              voice: DEFAULT_LIVE_VOICE,
              language: bootstrap.lang === "bn" ? "bn-BD" : "en-US",
            },
          ],
        },
        api_version: "v1beta",
      });
      const tok = await ai.interactions.authTokens.create(interaction.id, {
        api_version: "v1beta",
      });
      if (!tok.auth_token) throw new Error("Could not mint Gemini Live auth token");
      return { interactionId: interaction.id, authToken: tok.auth_token };
    }

    throw new Error("Live voice requires GEMINI_API_KEY on server or browser key in Owner Vault.");
  }

  private startAudioMeter(stream: MediaStream, onLevel: (level: number) => void): void {
    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      this.audioCtx = ctx;
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        if (this.closed) return;
        analyser.getByteTimeDomainData(data);
        let sumSq = 0;
        for (let i = 0; i < data.length; i++) {
          const norm = (data[i] - 128) / 128;
          sumSq += norm * norm;
        }
        onLevel(Math.min(1, Math.sqrt(sumSq / data.length) * 3.8));
        this.rafId = window.requestAnimationFrame(tick);
      };
      tick();
    } catch {
      // Optional visual meter only
    }
  }

  private async cleanup(): Promise<void> {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.audioCtx) {
      this.audioCtx.close().catch(() => undefined);
      this.audioCtx = null;
    }
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((t) => t.stop());
      this.mediaStream = null;
    }
    if (this.audioElement) {
      this.audioElement.pause();
      this.audioElement.srcObject = null;
      this.audioElement.remove();
      this.audioElement = null;
    }
    this.transport = null;
    this.session = null;
  }
}
