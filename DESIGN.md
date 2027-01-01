# Amar Dokan — Design System Contract (Bengal Sky & Golden Harvest)

Inspired by sunlit editorial serenity (cerulean sky, soft clouds, golden Bengal harvest fields, and crisp floating white paper cards), engineered with **readability and daily counter utility as top priority**.

- **Modes:**
  - **Operate (`/`, `/map`, `/khata`, `/vault`, `/onboarding`):** Crisp pure-white `#FFFFFF` floating workspace over a serene cerulean sky crown and airy sky-mist canvas (`#F3F7FA`). Every table row, price, stock stepper, and input sits on solid `#FFFFFF` with AAA contrast (`#11202B`).
  - **Persuade (`/showcase`):** Full atmospheric journey from sunlit cerulean sky & clouds → golden Bengal paddy fields → deep warm earth footer, showcasing real product capabilities, transparent BDT pricing, and FAQ (zero invented testimonials or fake metrics).
- **Palette Tokens (`:root` in `src/styles/tokens.css`):**
  - `--bg-canvas: #F3F7FA` · `--bg-surface: #FFFFFF` · `--bg-rail: #E9F1F7` · `--bg-elevated: #F8FBFD`
  - `--border-subtle: #D8E4EE` · `--border-strong: #B9CDE0`
  - `--ink-primary: #11202B` (>16:1 on white) · `--ink-secondary: #2F4353` · `--ink-muted: #506575`
  - `--accent-voice: #1169A8` (`hover: #0D5589`, `soft: #E5F2FB`, `border: #B3D6F0`) — Cerulean Sky Voice Primary
  - `--signal-ok: #13795B` (`soft: #E5F5EF`, `border: #B2E0D0`) — Synced / Restock
  - `--signal-warn: #B06A14` (`ink: #7A4608`, `soft: #FEF6E6`, `border: #F2D29B`) — Golden Harvest Baki / Low Stock
  - `--signal-danger: #C53030` (`ink: #8C1C1C`, `soft: #FEEEEE`, `border: #F5C2C2`) — Stockout / Undo
  - `--earth-deep: #211B13` (`hover: #33291D`) — Warm Earth Undo Toast / Primary Contrast Pill / Showcase Footer
- **Typography:**
  - **Display Serif (`--font-display`):** `Newsreader` + `Noto Serif Bengali` — serene editorial headlines only (zero single-word italics, zero ALL-CAPS eyebrows).
  - **UI & Table Sans (`--font-sans`):** `Hind Siliguri` + `Plus Jakarta Sans` — crisp 16px floor, `tabular-nums` on every quantity, `৳` price, and stock delta.
- **Craft Floor:** Zero literal colors past `:root`, uniform `1.75px` Lucide icons, `overflow-x: clip`, instant `:focus-visible`, `prefers-reduced-motion: reduce`, `transform`/`opacity`-only motion.
