# Origami Papercraft Diorama — Production & Craft Guide

Practical guide for directing and building Lemo-Opuscar films in `origami-papercraft` (adapted from `xikhar/papercraft`).

## 1. Quick Wiring for a New Film Project

1. Copy `~/lemo-my-styles/origami-papercraft/demo/lib/` into your film's `<film_dir>/lib/`.
2. Use a local offline `importmap` in `<film_dir>/index.html`:
   ```html
   <script type="importmap">
   {
     "imports": {
       "three": "/node_modules/three/build/three.module.js",
       "papercraft/": "./"
     }
   }
   </script>
   ```
3. Build your world in `<film_dir>/scene.js` using `createHarness({ autoOpen: false, roam: true, crossTurn: 40, ... })`, script rises with `H.cue(t, ...)`, drive the camera via `H.setCameraController(...)`, call `H.start()`, and connect Lemo-Opuscar's renderer + Studio overlay:
   ```js
   import { attachOpuscarBridge } from 'papercraft/lib/opuscar-bridge.js';

   H.start();
   await attachOpuscarBridge({
     duration: 24.0,
     fps: 24,
     overlay: true, // loads ./.runtime/overlay.js staged by studio/prepare_film.py
     events: [
       { t: 0.4, label: 'chapter_1_unfold' },
       { t: 8.5, label: 'landmark_reveal' },
     ],
   });
   ```

## 2. Paper Spec Template (Fill Inside `TREATMENT.md`)

Write this block before coding `scene.js` so palette, ground, structure types, and life are tailored to the topic:

```text
SUBJECT    <world + focal twist + what viewer sees first>
STOCK      <cardstock hex, fibre strength>
PALETTE    <8-12 brief-derived hexes: ground light/dark, lead family, 2 accents, ink, shadow leak, glow>
LIGHT      <key direction & hex, fill ratio, leak colour, mood transitions>
LENS       <fov 24-32, pitch 40-55, focusBand, maxBlur, bottom-edge foreground pieces>
FORMAT     <1920x1080 or 1080x1920, fps 24, duration>
GROUND     <floor texture, leading line bending 2x, water poly if applicable>
LAYOUT     <15-25 piece kinds, 4-6 variants each, sharp band packing, clearings>
MOTION     <flat-stack cue timestamps, glideSchedule camera, checkContinuity>
LIFE       <3-5 paper life kinds: flyers, puffs, motes, fallers, cloudShadows, critters>
TYPES      <prismFold / boxFold / platform / crossCard / fanCard / H.stack / extrudedLayerStack>
SOUND      <paper flaps + felt piano score + narration mix>
```

## 3. Structure Recipes & Rules of Thumb

- **Buildings & Landmarks (`boxFold`, `prismFold`)**:
  - Rectangles with pitched roofs -> `boxFold({ w, d, wallH, roofH, paints: { front, gable, roof }, holes })`.
  - Towers, silos, lighthouses, round/hex/octagonal pavilions, L-halls -> `prismFold(footprint, { h, roof: 'pyramid' | 'flat', roofH, center: true, paints: { wall, roof } })`.
  - Always pass `print: H.cardOpts(x, z)` so texture resolution adapts to distance.
- **Walkable Decks, Piers, Bridges, Terraces (`platform`)**:
  - Cut open archways/post gaps to `y = 0` via `holes: { face, support }` so timber structures read as open cut paper, never solid terrain blocks.
  - Mount deck props (lanterns, crates, signs) with `{ parent: node.userData.deck, x, z, order }`.
- **Natural Terrain & Water**:
  - Never raise solid blocks for hills or islands. Keep the ground flat and build hills/cliffs/dunes using `H.stack(x, z, layers)` with 3–5 curved `P2.shape.hill` cards stepped `~10–15%` in value.
  - Draw rivers, lakes, and seas directly into `H.printGround` with `water(poly, { colors, rim, edge: 'torn', marks: 'ripples', foam })`.
- **Trees & Foliage (`crossCard`, `fanCard`)**:
  - Upright trees -> `H.popup(pts, null, { cross: 'full', materials })` using 4–6 shared `H.printed(pts, paint, { cross: true })` materials for fast builds.
  - Bushes/reeds -> `fanCard(pts, opts)` or `layeredCard(...)`.
- **Optional Hybrid / Cutout Art (`imageCard` + `demo/tools/extract_cutouts.py`)**:
  - When incorporating custom illustrations, logos, or generated cutout sheets, clean backgrounds with `demo/tools/extract_cutouts.py` and instantiate via `imageCard(img, { height, paper, rim: 0.015 })` or `extrudedLayerStack(...)` for emblems/logos.

## 4. Exporting Procedural Paper Foley & Felt-Piano Audio for `mix.py` / `mux.sh`

In a full narrated Studio film (`studio/opuscar-studio`):
1. `window.__papercraft.renderAudio(duration, { sampleRate: 48000 })` generates base64 16-bit stereo WAVs (`paperWavB64` for every logged `H.fold` / `H.recordFlap` sound and `musicWavB64` for `H.setMusicRenderer`).
2. Extract those WAV stems via a small Node/Playwright helper into `<film_dir>/audio/paper_foley.wav` and `<film_dir>/audio/felt_piano.wav`, then mix with narration in `mix.py` (music leading, paper foley `-16` to `-20 dB` under music, narration `+10–12 dB` over ducked bed) and normalize to `-14 LUFS` with `core/render/mux.sh`.

## 5. Look QA Verification (`demo/tools/measure.py`)

Run after rendering stills with `core/render/still.mjs`:
```sh
.venv/Scripts/python.exe ~/lemo-my-styles/origami-papercraft/demo/tools/measure.py <film_dir>/stills/t_6.0.jpg --profile storybook
```
Check:
- `clipped` < ~1%
- `barePct` <= ~55 (dense packed sharp band)
- `focusHeight` inside ~0.45–0.75 (clear tilt-shift band)
- Darkest tones tinted toward your world's shadow colour (never neutral grey)
- Zero page errors, zero 404s, zero WebGL context loss.
