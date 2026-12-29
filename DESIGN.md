# Amar Dokan — Design System Contract (Tactile Daylight Ledger)

- **Mode:** Operate (light-first, counter-legible daylight paper + Bangladeshi bottle-emerald voice accent).
- **Palette Tokens (`:root` in `src/styles/tokens.css`):**
  - `--bg-canvas: #F6F8F6`
  - `--bg-surface: #FFFFFF`
  - `--bg-rail: #ECF1ED`
  - `--border-subtle: #DDE5DF`
  - `--ink-primary: #101C16`
  - `--ink-muted: #4E6157`
  - `--accent-voice: #0F7A4D` (`--accent-voice-hover: #0B613C`, `--accent-voice-soft: #E3F4EC`)
  - `--signal-warn: #B45309` (`--signal-warn-soft: #FEF3C7`)
  - `--signal-danger: #C8322B` (`--signal-danger-soft: #FEECEB`)
- **Typography:** `Hind Siliguri` (Bengali + Latin) paired with `Plus Jakarta Sans` (Latin/Banglish), `font-variant-numeric: tabular-nums` on every quantity, currency (`৳`), and delta. Minimum `16px` body on mobile, sentence-case labels everywhere (zero all-caps tracked eyebrows, zero italic accent words in headings).
- **Icons:** Uniform `1.75px`-stroke Lucide icons (zero raw emojis as UI icons).
- **Signature Focal Element:** The Living Voice Dock (tactile `scale(0.96)` press, real Web Audio `AnalyserNode` acoustic waveform ring, ambient noise warning ring, synthesized rising chime earcon, 10-second `scaleX` Undo pill).
- **Floor:** Zero purple-blue gradients, zero nested cards, zero `transition: all`, only `transform`/`opacity` animated (`150–250ms`), full `prefers-reduced-motion: reduce`, instant `:focus-visible`, `overflow-x: clip` on `html, body`.
