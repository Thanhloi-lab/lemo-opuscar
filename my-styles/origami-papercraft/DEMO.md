# Origami Papercraft Diorama — Reference Demo

One example among many. Don't reuse its story, arc, shots, props or timings.

Reference film: *Lantern Harbor at Dawn* (`1920×1080` & `1080×1920`, `24 fps`, `12.0 s`) · source in [`demo/`](demo/)

## Story & Structure

A silent 12-second coastal dawn miniature showing the full lifecycle of an origami pop-up world—emerging from flat printed cardstock, unfolding in staggered back-to-front waves into a living harbor, gliding through warm golden morning light, and folding flat again:

1. **Flat Cardstock (`0.0–0.25 s`)**: continuous sand-and-cove printed sheet with torn coastal edges and curved cobblestone quay lane.
2. **Staggered Unfold (`0.25–2.8 s`)**: stacked ochre headland cliffs and slotted pine groves spring up first (`0.25 s`), followed by slate-and-terracotta boathouses and the open-post wooden pier (`0.75 s`), the hero hexagonal folded lighthouse (`1.45 s`), and origami sailboats, pier lanterns, and foreground blurred reeds (`2.15 s`).
3. **Dawn Glide (`2.8–10.5 s`)**: smooth macro orbital glide (`glideSchedule` + `polarCameraPos`) as `H.mixMood` warms the key light, awakens glowing lantern windows (`P.glow` + `H.lamp`), and sends paper gulls, chimney puffs, sea motes, and cloud shadows drifting across the cove.
4. **Reverse Fold-Down (`10.65–12.0 s`)**: `H.setOpen(false)` folds pieces back down in exact reverse stack order.

## Palette & Build Notes

- **Coastal Dawn Cardstock**: `#efe8d8` paper stock, `#e6dbc5` / `#d7c6a8` sand ground, `#6e9aa6` / `#49727e` slate-teal harbor water, `#c45840` terracotta coral, `#506b82` slate roofs, `#49654d` / `#547353` coastal pines, `#cfa26d` ochre cliffs, `#3a271a` walnut ink, `#8e5536` amber shadow leak, and `#ffcf76` warm lantern glow.
- **Engine Files (`demo/`)**:
  - `index.html` — local `/node_modules/three/build/three.module.js` import map (`zero` CDN).
  - `scene.js` — coastal harbor world + choreography + felt-piano score.
  - `lib/opuscar-bridge.js` — deterministic `window.render(t)` / `window.READY` / `studio/overlay.js` adapter.
  - `lib/*.js` — vendored `xikhar/papercraft` engine (`paperkit-2d.js`, `paperkit-3d.js` with r170 PCSS patch, `paper-motion.js`, `paper-life.js`, `paper-sound.js`, `paper-music.js`, `harness.js`, `harness-2d.js`, `lights.json`).
  - `tools/` — `measure.py`, `extract_cutouts.py`, `ab_sheet.py`.
  - `build.sh` — renders `poster.jpg`, `stills/styleframe.jpg`, `stills/midrise.jpg`, `stills/reel_9x16.jpg`, and runs `measure.py`.
