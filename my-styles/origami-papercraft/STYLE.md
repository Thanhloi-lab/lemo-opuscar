# Origami Papercraft Diorama — Style Prompt

Contributed / adapted from [`xikhar/papercraft`](https://github.com/xikhar/papercraft) (MIT License) for Lemo-Opuscar.
Default size: `1920×1080` (also adapts cleanly to `1080×1920` 9:16 vertical Reels, `1080×1350`, and `3840×2160` via `?size=` and `frame.aspect`).

> **Origami Papercraft Diorama**: An inside-the-world pop-up diorama photographed through a macro tilt-shift lens. Printed fibrous cardstock pieces with real sheet thickness fold up on creases from a continuous printed ground, cast soft world-tinted shadows onto the page and onto each other, and move only by rotating about their hinges with crisp spring overshoot.

## 1. Essence, and what it is not

You are **inside** the photographed paper model—never looking at a hardcover book lying on a wooden desk (`paper-popup` is the book-on-desk style; `origami-papercraft` fills every pixel to the frame edges with the printed ground and standing cardstock world).

What makes a frame read as photographed origami / pop-up paper in one glance:

1. **Everything is a flat sheet with real thickness (`1.5–3%` of hero height, ~`0.08` units).** Form comes strictly from cutting, folding, slotting (`crossCard`), layering (`fanCard`, `layeredCard`), and prism/box folding (`prismFold`, `boxFold`, `extrudedLayerStack`)—never sculpted round 3D meshes or zero-thickness planes.
2. **Dead-matte paper BRDF.** Diffuse Lambert lighting with a soft terminator (`wrap ~0.3`), subtle back-lit translucency, and zero specular sheen or environment gloss.
3. **One low key light from the side (`45–65°` off camera axis, `40–55°` up) + PCSS soft shadows tinted by the world.** Shadows sharpen at contact and widen softly with gap height (`softness ~0.26`), leaking the world's shadow colour (amber by day, lilac-blue on snow, teal underwater, navy at night)—never neutral grey or black.
4. **Every print is a layered paper collage.** Back-to-front cut applique layers (`P.layer`, `P.parts`) with 3–5 inks in 3+ value steps, a short warm drop shadow under each cut layer, a pale lit-side lip, bold countable motifs, and quiet surface fibre (`paperSheet`).
5. **The cut edge.** A thin dark ink silhouette line (`1.5–2.5 px` on screen) paired with a pale highlight **only on edges facing the key light** (`P.rim`). Folded seams and hinge bases receive no cut rim.
6. **Macro tilt-shift lens looking `40–55°` down.** Ground runs past every frame edge (zero sky, zero horizon, zero table edge). One sharp band (`focusBand ~0.30`, `~36–45%` visually crisp) across the focal subject; soft creamy blur above and below (`maxBlur ~18 px` @ `1080p`), anchored by large blurred foreground pieces overlapping the bottom edge.

**What it is not:**
- **Not `paper-popup`**: no desk, no room HDRI, no hardcover book edges or curling pages in frame.
- **Not sculpted clay, felt plush, or glossy plastic CG**: zero specular highlights, zero rounded organic 3D geometry, zero sticker-white halo rings all around every piece.
- **Not sparse props on a flat gradient**: the sharp band is densely packed (`barePct <= 55`) with chunky, grouped cardstock pieces, curved landform sails, and open built structures.

## 2. Materials & rendering

- **Structure Types (`demo/lib/paperkit-3d.js`)**:

| Subject / Form | Structure Type | Constructor |
| :--- | :--- | :--- |
| Low prop, tuft, rock, boat, sign, critter | Facing card (`±14°` toward camera) | `H.popup(pts, paint, { x, z })` |
| Bush, hedge, reed bank, far tree line | Fan pair (mirrored darker rear copy) | `fanCard(pts, opts)` |
| Multi-layer coral, flower bed, tiered shrub | Parallel layered card on one hinge | `layeredCard(layers, opts)` |
| Tree, pine, palm, post, lantern, pillar | Slotted full cross (`90°`, `+`) | `H.popup(pts, paint, { cross: 'full' })` |
| Boulder, shrine, igloo, rock outcrop | Slotted half cross (`T`) or quarter/V-fold (`L`) | `cross: 'half' \| 'half-front' \| 'quarter'` |
| Pitched-roof house, cabin, boathouse, stall | Folded box volume (walls + gables + pitched roof + ridge) | `boxFold(opts)` |
| Tower, lighthouse, kiosk, silo, L-hall | Folded polygon prism (N walls + pyramid/flat lid) | `prismFold(footprint, opts)` |
| Pier, jetty, bridge, terrace, stairs, stage | Open parallel-fold platform (posts/gaps cut to `y=0`) | `platform(opts)` |
| Hills, dunes, cliffs, domes, ridges | Nested parallel sail cards (`3–5` stepped in value) | `H.stack(x, z, layers)` / `H.dome(...)` |
| Emblem, logo, crest, stepped architectural relief | Stepped die-cut stack | `extrudedLayerStack(shape2d, opts)` |
| User artwork / AI cutout preserving exact silhouette | Laminated cutout card | `imageCard(img, opts)` |

- **Print Pipeline (`demo/lib/paperkit-2d.js`)**:
  - Use `printCard` (`P.gradient`, `P.layer`, `P.parts`, `P.marks`, `P.rim`, `P.glow`) so every surface has layered paper edges and crisp lit highlights.
  - Share repeated prints across background groves/clusters via `H.printed(pts, paint, { res, cross })` (`materials` option) to keep build times under ~3 s while maintaining 4–6 seeded variants (`±15%` size, varied silhouettes).
- **Post-Processing (`PaperPost` in `paperkit-3d.js`)**:
  - Depth + screen-height tilt-shift DOF → contact AO tinted with `aoTint` → lateral key-side light falloff → subtle silhouette depth line → ACES filmic grade (`exposure ~0.82–0.86`, `contrast ~1.16`, `greenDesat ~0.22–0.30`) → distance haze (far away only) → light print grain (`~1%`).

## 3. Colour logic

- **Derive palette fresh from the brief** (never reuse another film's or demo's hexes blindly).
- **Contrast separation**: the printed ground stays muted and either `0.16–0.22` brighter and `0.16–0.25` less saturated than standing cards (daylight scenes) or intentionally darker than luminous standing pieces (night/obsidian scenes).
- **No neon, pure `#FFFFFF`, or pure `#000000`**: use warm paper cream (`#f3ebd8` / `#efe8d8`), deep walnut/sepia/navy ink (`#3a271a` / `#25202a`), muted natural greens, and **1–2 bold contrasting accents** per piece (e.g., terracotta coral against cream masonry, saffron lantern glow against slate roofs).
- **Shadow tint (`light.leak`, `aoTint`, `shadowTint`)**: always carries the world's atmospheric hue (warm amber `#8e5536` on sand/meadows, cool lilac-blue on snow, deep teal underwater, indigo-navy at night).

## 4. Type & subtitles

- **Diegetic paper titles (when needed)**: mount titles onto flat-fold cardstock banners, stepped `extrudedLayerStack` crests, or clean Studio `overlay.js` tags (`Lora` / `Be Vietnam Pro` OFL, full Vietnamese & multilingual diacritics).
- **Studio Subtitles & Logos (`studio/overlay.js`)**:
  - Wire `attachOpuscarBridge({ overlay: true })` (or `?overlay=1`) when producing spoken Studio films so `overlay.js` renders contrast-aware 3-state karaoke pills (`74–88% Y` in `9:16`, `bottom: 5.5%` in `16:9`) and the top-left brand logo cleanly over the diorama.
  - Keep focal landmarks inside the safe center band (`22–72% Y` in `9:16`) so bottom karaoke pills and top-left logos never collide with key subjects.

## 5. Motion quality

- **Hinge rotation only (`FlapSpring` in `paper-motion.js`)**: pieces lie flat (`-Math.PI / 2`) at `t = 0`, spring upright with `8–15%` overshoot and a `2–3` cycle quiver (`~4.5 Hz`), settling cleanly within `~0.6–1.1 s`. Never scale-pop, stretch, or alpha-fade cards in.
- **Flat-stack choreography**: cards fold away from the camera, so nearer pieces lie on top of the flat stack and **rise first**, back-to-front pieces rising in staggered waves (`0.04–0.09 s` stagger); closing folds down in exact reverse (`H.setOpen(false)`).
- **Subtle living motion**: gentle crease-anchored `windSway` (`0.5–2.5°`, `0.4–0.8 Hz`) on foliage/sails only (rigid buildings/walls keep `0` sway), plus `createLife()` (`paper-life.js`) adding 3–5 subtle environmental layers (paper flyers, chimney/chimney puffs, drifting pollen/motes, cloud shadows, or water-bound/grazing critters).
- **Deterministic film stepping**: all motion is driven by `H.cue(t, fn)`, `H.onStep(fn)`, and `attachOpuscarBridge()` (`window.render(t)`), guaranteeing identical multi-worker `video.mjs` frames.

## 6. Camera grammar

Macro lens (`24–32°` vertical FOV) pitched `40–55°` down over the continuous printed ground:

| Move | What it expresses | Can serve |
| :--- | :--- | :--- |
| Slow orbital crane (`glideSchedule` + `polarCameraPos`) | revealing handcrafted depth across slotted planes | hero reveal; world establishment; architectural showcase |
| Lateral macro truck beside a leading line | steady journey along a path, pier, coast, or street | step-by-step explainer; process flow; chronicle |
| Gentle push-in + `setFocus()` shift | isolating a single folded mechanism or character | problem/solution beat; product feature closeup |
| Time-of-day mood glide (`H.mixMood`) | transformation, passing time, day-to-night reveal | before/after story; lantern/light payoff |
| Locked macro frame with staggered pop-up | cause-and-effect assembly | clean chapter opener; schematic build |

- Verify every scripted camera path with `checkContinuity(camFn, { duration, fps, cuts })` before rendering.
- Keep `crossTurn: 40` whenever the camera orbits more than `20°` so slotted cross planes never turn edge-on.

## 7. Sound palette

- **Procedural Paper Foley (`paper-sound.js`)**: noise-shaped warm paper flaps (`>= 80%` energy below `1.5 kHz`), soft cardstock thuds, and delicate footsteps (`recordFlap` / `recordStep`), auto-logged on every `H.fold()` cue and exported offline via `__papercraft.renderAudio()`.
- **Music (`paper-music.js` + `core/audio/`)**: felt upright piano (`renderScoreOffline`), fingerpicked acoustic harp plucks, warm bells, or `core/audio/sampler.py` / `pluck.py`. Music leads (`paper` peaks `16–20 dB` below music bed); leave `0.5–0.8 s` clean pauses before major structural unfolds.
- **Narration mix (Studio)**: voice high-passed, cleanly ducked above music and foley, normalized to `-14 LUFS` via `core/render/mux.sh`.

## 8. Native moves

- **Staggered Origami Unfold**: landscape sails, trees, buildings, and hero landmarks spring upright in wave order from flat cardstock.
- **Cross-Slot & Prism Assembly**: 6–12 sided towers (`prismFold`) and pitched-roof cottages (`boxFold`) unfold from flat strips into true 3D paper volumes.
- **Open Built Ground**: timber piers, bridges, and stepped terraces (`platform`) rise keeping their deck horizontal while props ride upright on top.
- **Dawn-to-Dusk Mood & Lantern Reveal**: `H.mixMood()` shifts key angle, shadow leak hue, and emissive `P.glow` windows + `H.lamp()` pools simultaneously.
- **Macro Tilt-Shift Rack Focus**: `ctx.setFocus(x, y, z)` shifts the crisp band smoothly from foreground reeds to mid-ground landmarks.

## 9. Pitfalls of the medium

- **Zero-thickness planes or missing cut rims**: reads like digital stickers -> use `makeCard` (`thickness: 0.08`) + `P.rim()` on cut edges only (`skip` fold lines).
- **Cardboard edges/sky/table showing**: breaks inside-the-world scale -> keep `bounds` wide, camera `40–55°` down, `printGround` continuous past every edge.
- **Solid blocks for natural hills or water**: looks like low-poly terrain -> keep ground flat; build hills/dunes as `H.stack` curved parallel sails and water as printed `water(poly)` layers.
- **Slotted crosses edge-on during camera orbit**: reads as a thin vertical line -> pass `crossTurn: 40` in `createHarness` when orbiting `> 20°`.
- **Glossy/specular materials or neutral grey shadows**: looks like 3D plastic -> always use `paperMaterial()` + `PAPER_LIGHT.leak` + `aoTint`.
- **Two overlapping cards on the same `z` plane (z-fighting / clipping)**: causes shimmer -> offset layered cards or check heroes with `cardClips()` / `__papercraft.clips()`.
- **Three.js r170 RGBA shadow-depth mismatch**: `enableSoftShadows()` in `paperkit-3d.js` includes the r170 `unpackRGBAToDepth` PCSS patch; keep the vendored `demo/lib/paperkit-3d.js`.

## 10. Engine

- **Core Papercraft Kit (`demo/lib/`)**:
  - `paperkit-2d.js` — `paperSheet`, `printCard` (`P.layer`, `P.parts`, `P.marks`, `P.rim`, `P.glow`), `shape` (`ngon`, `mound`, `radial`, `hill`, `waves`, `cloud`, `roundedRect`), `validateOutline`, `drawnPiece`.
  - `paperkit-3d.js` — `paperMaterial`, `makeCard`, `crossCard`, `boxFold`, `prismFold`, `platform`, `fanCard`, `layeredCard`, `extrudedLayerStack`, `imageCard`, `enableSoftShadows` (r170 + r187), `PaperPost`.
  - `paper-motion.js` — `FlapSpring`, `windSway`, `WalkField`, `glideSchedule`, `polarCameraPos`, `checkContinuity`.
  - `paper-life.js` — `createLife` (`flyers`, `puffs`, `motes`, `fallers`, `cloudShadows`, `critter`).
  - `paper-sound.js` & `paper-music.js` — procedural paper foley + offline felt-piano renderer.
  - `harness.js` — `createHarness` (`printGround`, `popup`, `stack`, `dome`, `printed`, `cue`, `fold`, `mixMood`, `setCameraController`, `setMusicRenderer`).
- **Lemo-Opuscar Adapter**: [`demo/lib/opuscar-bridge.js`](demo/lib/opuscar-bridge.js) (`attachOpuscarBridge`, `exportAudioB64`) exposing `window.READY`, `window.DUR`, `window.FPS`, `window.EVENTS`, `window.render(t)`, and optional `studio/overlay.js` integration.
- **QA & Cutout Tools (`demo/tools/`)**: `measure.py` (look metrics & target comparison), `extract_cutouts.py` (chroma cutout extraction for `imageCard`), `ab_sheet.py`.

## 11. Variation space

Every film directs its own world, palette, architecture, camera route, and story within the craft rules:
- **Worlds**: orbital space station dock, sunlit coral reef, desert oasis bazaar, snowy mountain hamlet, miniature motherboard city, medieval castle courtyard, rainy neon-lantern alley.
- **Openings**: flat printed blueprint suddenly folding upright in waves; macro close-up on a single lantern rising before pulling back to reveal the whole village; smooth lateral glide along a curved canal or track.
- **Endings**: reverse fold-down back into flat printed paper; warm dusk mood shift as miniature paper lamps light up one by one; rising crane holding on the packed diorama.

## 12. Consistency checks (Paper Spec & Look QA Gate)

Before producing a film in `origami-papercraft`, fill a Paper Spec block inside `TREATMENT.md` (Subject, Stock, Palette 8–12 hexes, Light key/leak, Lens/Format, Ground, Layout/15+ piece kinds, Motion cues, Life 3–5 kinds, Structure Types, Sound) and verify rendered stills with `demo/tools/measure.py`:
- [ ] Continuous printed ground past all edges (`0` sky/horizon/book border); pitch `40–55°`.
- [ ] `barePct <= ~55` in the sharp band; no open patch `> 1/6` of frame; 4–6 variants per repeating kind.
- [ ] Clipped pixels `< ~1%`; darkest 20% carry world shadow tint (never neutral grey); zero specular gloss.
- [ ] `checkContinuity()` passes with zero teleports; `cardClips()` reports zero hero/mechanism clipping.

---

How our reference demo was built (story, palette, build notes, API reference): [DEMO.md](DEMO.md) and [CRAFT_GUIDE.md](CRAFT_GUIDE.md). Read `DEMO.md` after your treatment exists.
