# Osidura 3D: Transparent Neck-Up HD 3D Bust + 5 Dark Mode Backgrounds, 9:16

Energetic, funny, proud Indonesian storytelling in **Dark Mode**: an ultra-crisp **transparent Neck-Up HD 3D Bust** (head, Batik Udeng, and rounded neck with `bustOnly: true`) floats directly onto the 5 Dark Mode backgrounds with no circle or box behind it, moving smoothly between center and corners while leaving the 1080×1920 screen wide open for sleek dark-mode cards and infographics.
Example: `example/` = **Budaya Lokal Ternyata Sekeren Ini Lho!** (~17 s, 6 shots). Sheet: `style-sheet.png`.

## 1. The look (rules)
- **Transparent Neck-Up HD Bust only:** instantiate `new Human({ sakera: true, jacket: true, udeng: true, bustOnly: true })` and render into the transparent square `#gl` canvas (`640×640`) using `camera(22, 1)` aimed at `V3(0, 1.69, 0)` from `z ≈ 0.98–1.08`. Never draw a circle, ring, or dark box behind the character.
- **Dynamic corner movement:** smoothly transition the floating bust between `BUST_POS` presets (`center`, `bottomLeft`, `topRight`, `bottomRight`, `topLeft`, `topCenter`) across cuts using `blit(bx, by, bs)`.
- **5 Dark Mode Themes (`DARK_THEMES` + `drawDarkBg(themeName, t)`):**
  1. `midnightGold` — `#0B0D14` → `#161A26`, gold glow `#E6B84C`, batik pattern
  2. `sakeraCrimson` — `#120A0D` → `#1F1015`, crimson glow `#D62828`, diagonal stripes
  3. `cyberTeal` — `#081217` → `#0E2029`, cyan glow `#00E5FF`, tech grid
  4. `royalIndigo` — `#0A0E22` → `#151B3A`, indigo glow `#6366F1`, twinkling stars
  5. `warmEspresso` — `#130E0B` → `#221812`, amber glow `#F59E0B`, soft bokeh
- **Transparent direct render (no ghost glow):** always render `bustStage(E)` with `BUST_LOOK` (`transparent: true, exposure: 0.96`).
- **Facial acting:** use `blink(t)`, `talkAt(t)` (word-synced via `T.words`), `eyeLook(t)`, and expressive head tilts (`head: [x, y, z]`).
- **Layout safety:** keep 2D cards, pills, and corner busts inside `y = 180..1240` so they never collide with captions (`y = 1480`), End CTA (`y = 1795`), or watermark (`y = 1872`).

## 2. Format
- **1080×1920, 24–30 fps, 25–45 s.** Indonesian AI voice default: `id-ID-ArdiNeural` (or `id-ID-GadisNeural`), speed `1.04–1.08`.
- Music: `"bed"` (upbeat/warm) or `"tension"` for mystery/serious topics.

## 3. Engine & Components (`example/src/`)
- `Human({ sakera: true, jacket: true, udeng: true, bustOnly: true })` in `src/core/human.js` (head SDF step `0.0028`).
- `DARK_THEMES`, `BUST_POS`, `BUST_LOOK`, `drawDarkBg(themeName, t)`, `bustStage(E)` in `src/core/sets.js`.
- `blit(x, y, size, opts)` in `src/main.js` (transparent cutout with subtle drop shadow).
- `handheld(seed)` in `src/core/engine.js` for subtle camera drift.
- `pill`, `label`, `warning` in `src/core/look2d.js`.

## 4. QA checklist
- Check `review/all.jpg` to verify the bust moves cleanly across corners without clipping the Batik Udeng or overlapping cards/captions.
- Confirm dark-mode background contrast is crisp and zero bloom halo appears on skin.
