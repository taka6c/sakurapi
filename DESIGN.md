# SakuRapi Design System & Decisions

## Design Read

Reading this as: Personal financial assistant web & PWA app (SakuRapi) for Indonesian individuals managing daily expenses, budgets, savings goals, and net worth across Android, iPhone, and PC, in a calm sage-botanical pocket-ledger aesthetic inspired by the user's uploaded reference, dial `ENERGY 2 / RHYTHM 2 / MOTION 2`.

## Verified WCAG AA Color Palette

Limit to 2 core hues (Sage Green + Botanical Mist) plus 1 semantic alert/status set, with neutrals derived from tinted slate-sage. Every pairing below was checked with `contrast-check.py` (>= 5.13:1 for all normal text pairings).

### Light Mode (`:root`)
- `--bg-canvas`: `#EAF0EC` (Botanical mist background; gentle daytime canvas that keeps white cards clearly separated)
- `--bg-surface`: `#FFFFFF` (Primary card surface)
- `--bg-subtle`: `#F2F6F3` (Secondary stat tiles, grouped sections, input backgrounds)
- `--text-primary`: `#16241B` (Deep forest ink; 16.13:1 on white)
- `--text-secondary`: `#4A5D50` (Muted botanical ink; 7.06:1 on white, 6.11:1 on canvas)
- `--sage-600`: `#3D634B` (Deliberate primary accent for active pills, primary buttons, and key progress markers; 6.81:1 with white text)
- `--pocket-bg`: `#496C55` (Signature sage wallet pocket surface)
- `--pocket-ink`: `#FFFFFF` (Primary balance text on pocket; 5.90:1)
- `--pocket-ink-soft`: `#E6F2EA` (Secondary pocket labels; 5.13:1)
- `--income`: `#1F6E43` (Positive cashflow & completed savings; 6.23:1 on white)
- `--danger`: `#B83227` (Exceeded budget & daily max alarm border/bar; 5.96:1 on white)
- `--danger-bg`: `#FDECEB` / `--danger-ink`: `#9E2319` (6.78:1)
- `--warning`: `#9A5B00` (80% budget warning; 5.43:1 on white)
- `--warning-bg`: `#FEF3DC` / `--warning-ink`: `#7C4700` (6.91:1)
- `--border-subtle`: `#D5E0D8`
- `--focus-ring`: `#2C523B`

### Dark Mode (`[data-theme="dark"]`)
- `--bg-canvas`: `#111814` (Night moss canvas)
- `--bg-surface`: `#19231D` (Elevated card surface)
- `--bg-subtle`: `#223027` (Subtle tile & input background)
- `--text-primary`: `#EDF4EF` (14.46:1 on surface)
- `--text-secondary`: `#A8BCB0` (8.07:1 on surface)
- `--sage-600`: `#78B08A` (6.45:1 on surface for accents/icons/labels)
- `--sage-btn`: `#2F593F` (8.01:1 with `#FFFFFF` button text)
- `--pocket-bg`: `#2C4736` (Dark suede pocket; 9.40:1 with `#F2F7F4` ink)
- `--pocket-ink`: `#F2F7F4`
- `--pocket-ink-soft`: `#CDE0D3`
- `--income`: `#63D297` (8.62:1 on surface)
- `--danger`: `#FF7B72` (6.41:1 on surface)
- `--danger-bg`: `#3B1B1A` / `--danger-ink`: `#FFB4AE`
- `--warning`: `#F2B44F` (8.79:1 on surface)
- `--warning-bg`: `#362810` / `--warning-ink`: `#FAD48B`
- `--border-subtle`: `#2D3E33`
- `--focus-ring`: `#8CC99E`

## Typography (`R-06`)
- **Headings & Hero Balances**: `Outfit` (500, 600, 700) chosen for friendly geometric legibility on Indonesian Rupiah figures without feeling sterile or overly technical.
- **Body, Form Labels & Ledger Rows**: `Plus Jakarta Sans` (400, 500, 600, 700) paired with `font-variant-numeric: tabular-nums` so columns of `Rp` values align vertically.

## Deliberate Design Reasons (`R-31`)
- **Color (`R-01`, `R-29`)**: Sage green and botanical mist give financial tracking a calm, steady tone instead of aggressive neon fintech tropes; red and amber appear strictly when daily or monthly limits approach or cross thresholds.
- **Typography (`R-06`)**: `Outfit` provides geometric warmth for headings and net worth while `Plus Jakarta Sans` keeps dense ledger rows and Indonesian copy crisp at mobile sizes.
- **Border Radius Hierarchy (`R-11`)**: `24px` for signature pocket & primary cards, `16px` for inner panels & modals, `12px` for inputs & action buttons, and `999px` reserved strictly for the floating bottom pill navigation and segmented tabs.
- **Elevation & Shadow (`R-12`)**: Shadows are withheld from regular resting cards (which rely on tonal contrast and subtle borders) and reserved solely for lifted layers: fanned wallet cards, the floating mobile bottom dock, and active modal dialogs.
- **Glassmorphism Dose Cap (`R-10`)**: `backdrop-filter: blur(14px)` is strictly capped to 2 mobile/tablet floating surfaces (the quick-log action bar and the bottom navigation pill) so foreground controls remain readable over scrolling ledger rows.
- **Icons (`R-04`)**: Custom hand-crafted SVG line/duotone glyphs tailored to Indonesian wallets, savings jars, budget gauges, and alarm bells replace generic stock sets and remove sparkle/robot/lightning clutter.
- **Texture (`R-07`)**: A light SVG grain filter appears exclusively inside the Wallet Pocket card to echo stitched suede/leather, matching the user's reference mockup without adding grid/blueprint noise to the page canvas.
- **Motion (`R-19`, `MOTION 2`)**: Framer Motion springs respond to direct user actions (fanning out stacked wallet cards, animating the semicircular budget gauge on data load, transitioning tab views, and shaking/pulsing the alarm dialog only while active and within `prefers-reduced-motion`).
- **Identity Motif**: The tactile sage wallet pocket holding stacked bank and e-wallet cards acts as SakuRapi's signature anchor across mobile and desktop.
