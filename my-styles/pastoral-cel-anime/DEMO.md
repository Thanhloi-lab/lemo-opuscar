# Pastoral Cel Anime — Reference Engine & Visual Sandbox

One example among many. Don't reuse its story, arc, shots, props or timings.

Reference visual sandbox: *Morning on Wind Hill* (`1080×1920`, `24 fps` world × `12 fps` cels) · source in [`demo/`](demo/)

## What the reference sandbox demonstrates

Unlike `cel-anime-80s` (late-80s rainy neon night + CRT playback), `pastoral-cel-anime` moves into sunlit open air tailored for `9:16` vertical storytelling:

1. **Four-layer gouache & cel depth (`demo/pastoral_engine.js`)**:
   - **Layer 1 (`24 fps`)**: luminous zenith-to-cream sky wash (`#3B82C4 → #CBE8F8 → #FFF8E7`) and sculpted cream-and-periwinkle gouache cumulus banks drifting at slow multiplane parallax.
   - **Layer 2 (`24 fps`)**: misty slate-teal mountain ridges and sunlit grass hills animated with a two-frequency travelling wind wave plus wildflowers.
   - **Layer 3 (`12 fps` on twos)**: sun-warmed weathered cedar porch boards beneath a hard-edged two-tone cel sneaker with `#3D2B1F` espresso-brown outlines, warm `#FFF5D6` sunlight rim, and subtle 12 fps lace ribbon flutter.
   - **Layer 4 (`24 fps` + screen grain)**: dappled leaf canopy overhead, diagonal golden sunbeams, drifting dandelion motes, and a soft cold-press cotton-paper multiply tooth.
2. **A/B verification mode (`?mode=base`)**:
   - Renders the exact same composition and time `t` using 80s night/neon/CRT parameters (`demo/stills/alt_vs_base.jpg`) so directors can verify daylight clarity vs base OVA styling.
3. **Optional Hybrid `✦` mode (`?hybrid=1`)**:
   - Composites staged `<film_dir>/assets/` painted plates (`bg_sky.png`, `bg_mid.png`, `hero_prop.png`) underneath procedural wind, light shafts, pollen motes, and contrast-aware karaoke overlays. See [HYBRID_GUIDE.md](HYBRID_GUIDE.md).

## Palette & typography

- **Paper & daylight**: `#FFF8E7` cream horizon, `#FFFDF5` / `#8AA8CC` gouache clouds, `#7BB350` / `#4E823D` / `#2E5930` layered meadow, `#C98E5B` / `#9E653B` weathered timber, `#3D2B1F` warm espresso ink (zero pure black), and `#E45735` vermilion coral reserved for the focal hero detail.
- **Type**: `Lora` and `Be Vietnam Pro` loaded from Google Fonts (SIL Open Font License 1.1) inside `demo/index.html`, with editorial title plates positioned below the top-left `0–8% Y` brand logo safe zone.

## Build notes

```text
~/lemo-my-styles/pastoral-cel-anime/
  style.json             style metadata for styleboard/catalog.json & studio/style_sheet.py
  STYLE.md               style invariants & Limited Animation rules (12 sections)
  CHANGES.md             diff matrix vs cel-anime-80s & Limited Animation upgrade log
  HYBRID_GUIDE.md        optional ✦ 5-layer multiplane & visual QA compositing guide
  DEMO.md                this reference note
  poster.jpg             vertical 1080×1920 style frame poster
  demo/
    pastoral_engine.js      reusable pure-code + hybrid Canvas2D engine (renderPastoralScene)
    limited_anim_engine.js  reusable 5-layer multiplane & 24/12/8 fps Limited Animation primitives
    index.html              standalone 9:16 page (?mode=base, ?hybrid=1)
    build.sh                renders poster.jpg, styleframe.jpg, and alt_vs_base.jpg
    CREDITS                 open-font and procedural-code credits
    stills/
      styleframe.jpg
      alt_vs_base.jpg
```
