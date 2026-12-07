# Changes & Integration Notes — Origami Papercraft Diorama (`origami-papercraft`)

Adapted from [`xikhar/papercraft`](https://github.com/xikhar/papercraft) (v0.7.0, MIT License) as custom theme **#101** in Lemo-Opuscar (`3D & Miniature`).

## Comparison vs `paper-popup` (Library Style #86)

| Dimension | `paper-popup` (Book on Desk) | `origami-papercraft` (Origami Diorama) | Adaptation Rationale |
| :--- | :--- | :--- | :--- |
| **§1 Framing & World** | Hardcover book resting on a real wooden desk in an HDRI room; camera sees book edges and table props. | **Inside-the-world diorama**: continuous printed cardstock ground fills 100% of frame past every edge (zero sky, horizon, or book border). | Brings `xikhar/papercraft`'s full-bleed macro diorama aesthetic cleanly into Lemo-Opuscar without duplicating `paper-popup`. |
| **§2 Structures & Prints** | Flat 2D Canvas cards + basic book cover/curling page. | **Full origami/pop-up structure kit**: `prismFold`, `boxFold`, `platform`, `crossCard` (`full`/`half`/`quarter`), `fanCard`, `layeredCard`, `extrudedLayerStack`, `imageCard`, and `P.layer` / `P.parts` cut-paper collage applique. | Preserves the rich folded architectural volumes, open piers, and layered applique prints of `xikhar/papercraft`. |
| **§2 Lighting & Shadows** | Neutral tone mapping + custom spiral DOF + standard Three.js shadow map. | **Dead-matte wrap BRDF + world-tinted PCSS soft shadows + `PaperPost`** (tilt-shift DOF, tinted contact AO, silhouette depth line, ACES grade). | Patched `enableSoftShadows()` in `demo/lib/paperkit-3d.js` to support Three.js **r170** RGBA-packed `BasicShadowMap` alongside r187 float depth. |
| **§4 & §10 Runtime Bridge** | Custom `render.mjs` / `hud.js`. | **Offline `/node_modules/three/` + `opuscar-bridge.js`** bridging `__papercraft` deterministic stepping directly to `core/render/{still,video,events}.mjs` and `studio/overlay.js`. | Works 100% offline with Lemo-Opuscar's Playwright pipeline, GPU WebGL, and Studio 3-state karaoke subtitles + brand logo. |
| **§12 QA Tooling** | Manual still inspection + `readcheck.mjs`. | **Included `demo/tools/measure.py`, `extract_cutouts.py`, `ab_sheet.py`** for quantitative look metrics (`barePct`, `clipped`, `focusHeight`, shadow tint). | Enables automated look gating on every new film built with this theme. |
