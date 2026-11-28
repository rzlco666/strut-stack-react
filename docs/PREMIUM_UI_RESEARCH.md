# Premium SaaS & Dev-Tool UI Research (2025–2026)

Synthesized from design-engineering breakdowns of Linear, Stripe, Attio, Mercury, Raycast, Resend, Clerk, and Vercel, plus community critiques on "Shadcn Slop" (Reddit, Hacker News, X) and a 295-logo survey of the `developer-tools` category.

## 1. What Screams "Free Open-Source Template" ("Shadcn Slop")

- **Pure neutral grays**: Default `zinc` / `slate` scales (`#09090B`, `#FFFFFF`, `#F4F4F5`) with zero hue tinting.
- **Single-font monotony**: Default Inter/Geist everywhere with no editorial contrast or stylistic alternates.
- **Generic auth**: A plain centered card floating on an empty gray background.
- **Decorative crutches**: Pill eyebrow badges (`✨ Introducing v2.0`), tilted 3D screenshots over radial grids/purple orbs, and empty bento charts.
- **Flat surfaces**: Uniform `border-zinc-200` / `border-zinc-800` boxes with no specular bevel, no surface luminance ladder, and no hover-revealed actions.

## 2. Five Pillars of $1B+ SaaS Craft

1. **Tinted Neutrals (2–3% Brand Hue)**: Mercury and Linear tint every dark surface, hairline, and text role toward deep midnight indigo (`#0B0D14` -> `#121520`), while light mode uses warm porcelain (`#F7F7F5`) rather than sterile white-on-gray.
2. **Editorial Typography Pairing**: Resend, Mercury, and Polar pair a sharp editorial display face (`Instrument Serif`) for hero headlines and auth manifestos with `Geist Sans` for dense UI and `Geist Mono` (`tabular-nums`) for telemetry, IDs, and code.
3. **1px Specular Bevels & Hairlines**: Depth comes from `inset 0 1px 0` top highlights, `rgba(255,255,255,0.08)` hairlines, and tight multi-stop ambient shadows rather than heavy drop shadows.
4. **50/50 Editorial Split-Screen Auth**: Enterprise auth (Attio, Clerk, Stripe) pairs a focused left form (OAuth/SSO priority, passkey/magic-link options, inline validation) with a full-height branded right panel showcasing live proof.
5. **Cockpit Density**: Tight `36–40px` table rows, hover-revealed row actions, proportional micro-sparklines inside KPI cards, and contrast-band landing rhythm.

## 3. Developer-Tools Logo Survey (295 Marks)

- **Clichés to avoid**: Hexagons (26 marks), generic code brackets (17 marks), and multi-color gradients.
- **Winning patterns**: Pure geometric construction + negative space (`npm`, `PageKit`, `CodeSandbox`, `CircleCI`) that remain razor-sharp at `16px` in monochrome.

## 4. Strut Stack v4 Brandkit Direction

- **Palette**: Obsidian & Burnished Titanium + Royal Cobalt/Indigo (`#4F46E5` / `#6366F1` signature).
- **Typography**: `Instrument Serif` (editorial display) + `Geist Sans` (UI) + `Geist Mono` (code/IDs).
