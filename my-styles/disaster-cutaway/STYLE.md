# Disaster Cutaway Documentary — Style Prompt (v2.0)

Made from a blank page; techniques from Visual Investigation (`visual-investigation`), Comic History Cartoon (`comic-history`), Shadow Puppetry (`shadow-puppet`), and Scale Zoom Explainer (`flat-space-explainer`) in Lemo-Opuscar.
Default size: `1920×1080` (natively supports `1080×1920` vertical `9:16` Reels/Shorts/TikTok with dedicated vertical-plunge staging).

> **Disaster Cutaway Documentary**: A stark 2D geological cross-section documentary built to reconstruct cave, diving, hiking, mine, and water-rescue incidents with spatial precision, claustrophobic tension, and a **persistent Shared Asset Bank** (`demo/assets/catalog.json`). Real photographic rock strata fill the frame while carved organic passages reveal minimal multi-frame animated actors (`diver_swim`, `human_walk`, `human_crawl`, `human_drown`, `rescuer_*`, `victim_trapped`) and shared modular tools (`oxygen_tank`, `trekking_pole`, `backpack`, `flashlight`, `caving_helmet`, `shovel`, `wheelbarrow`, `stretcher`, `boat_red`) — dynamically recolored and outlined in code so one asset kit powers unlimited episodes.
> References (grammar only): subterranean/diving incident explainers (photographic rock cutaway, inverted black/white polarity silhouettes, color-coded neon crawlers, 2D cutout divers with depth markers) and forensic spatial journalism (truth-vs-schematic discipline). Never copy any specific channel logo, narration, or copyrighted artwork.

## 1. Essence, and what it is not

### Hard Rules (Non-Negotiable)

1. **Reuse Shared Asset Bank First (`assets/catalog.json`), Extend Incrementally:** Before generating ANY new character or prop for a new episode, check `~/lemo-my-styles/disaster-cutaway/demo/assets/catalog.json`. Reuse existing actors and tools by changing color/outline/glow/flip/phase in code (`asset_kit.js`). Only invoke `image-generator` for genuinely new incident-specific objects (e.g., helicopter, mine cart, ski lift) — following the exact generation, chroma-key, anchor-normalization, visual QA, and registration rules in [ASSET_CRAFT_GUIDE.md](ASSET_CRAFT_GUIDE.md) so future episodes inherit them forever.
2. **Dynamic Recolor & Outline Differentiation (Never Generate Duplicate Actors for Different Colors):**
   - **Silhouette Masks (`mask: true`):** Stored once as pure-white antialiased RGBA masks (`human_walk`, `human_crawl`, `human_drown`, `rescuer_stand`, `rescuer_kneel`, `victim_trapped`). At render time `getStyledMask()` applies any `fillColor`, crisp 16-direction `outlineColor` + `outlinePx`, optional `glowColor`/`glowBlur`, and optional firefighter `reflectiveStripes`.
   - **Full-Color Cutouts & Modular Props (`mask: false`):** Stored once in a clean primary hue (`diver_swim` yellow wetsuit with neutral black tank/mask; shared props with chromatic bodies + dark hardware). At render time `getStyledCutout()` runs pixel-accurate **selective HSL hue remapping** (`targetHue` within `sourceHueRange`, `S >= minSat`) to recolor ONLY the wetsuit/pack/boat/tank body while leaving black hardware, skin tones, and dark ink lines untouched — plus optional colored owner/alert outlines (`outlineColor`, `glowBlur`).
3. **Minimal Multi-Frame Limited Animation (`3–6 fps` cycles over `24 fps` world):** Never leave actors as frozen sliding stickers, and never burn hours rigging 60-bone skeletons for every gesture. Use clean **2–4 frame action cycles** (`diver_swim` kicking fins, `human_walk` striding, `human_crawl` crawling in tight shafts, `human_drown` flailing & waving arms for help) stepped deterministically at `4–5.5 fps` (`pingPong: true`, unique `phaseOffset` per person so groups never move in robotic unison) over smooth `24 fps` path travel, camera moves, water caustics, bubbles, silt plumes, and volumetric flashlights.
4. **Photographic Rock Mass & One Shared World Map (`world.js`):** Underground rock walls MUST tile seamless photographic rock textures (`rock_dark_slate.jpg`, `rock_warm_limestone.jpg`) with organic craggy contours. Any film longer than 60 s splits into 45–60 s chapters (`parts/part-01/`, `part-02/`, ...) importing ONE shared `world.js` (real-meter coordinates, tunnel spines, chapter handoff states) so transitions never jump or contradict scale.
5. **Factual vs. Schematic Honesty (`FACTS.md`):** Real incidents MUST maintain `FACTS.md` citing official reports (NSS CIDB, rescue logs, geological surveys). Separate measured top-down survey plans from schematic cross-sections (`MẶT CẮT MÔ PHỎNG`).
6. **Zero Baked Text in Generated Assets:** Every `image-generator` prompt MUST end with `no text, no letters, no numbers, no labels, no logo, no watermark, no border`. All depth markers, labels, logos, and karaoke subtitles render live in Canvas/HTML (`./.runtime/overlay.js`).

**What it is not:**
- **Not `visual-investigation`**: no greyscale archival newsreel grids as the primary canvas; the photographic rock cutaway IS the stage.
- **Not stickmen or crude vector blobs**: all people use real anatomical extracted silhouette masks or editorial 2D cutouts from the Shared Asset Bank.
- **Not static slides**: minimal 3-frame limb cycles + rising bubbles + water splash rings + sweeping flashlights + continuous virtual camera travel keep every beat alive.

## 2. Materials & rendering

### Three Cutaway Biomes

| Biome | Rock Mass Texture | Passage Interior | Tunnel Contour Edge | Lighting & VFX |
| :--- | :--- | :--- | :--- | :--- |
| **A. Flooded Cave & Sump** *(cave diving)* | Coarse dark slate (`rock_dark_slate.jpg`, `#111720 → #3D4A5C`) | Translucent steel/cobalt blue water (`#1E74AD → #14385C`) + opaque neutral-grey **Air Pockets** (`#B4B7BC`) below razor-straight waterline | Thin dark crisp edge (`3 px` `#070A0F`) + soft inner AO | Subtle caustics, rising regulator bubbles, 2-layer volumetric flashlight cone, warm taupe-brown **Silt-Out Plume** (`#7C6D5D`) |
| **B. Dry Limestone Crevice** *(caving / stuck victim)* | Warm fractured brown limestone (`rock_warm_limestone.jpg`, `#4A3221 → #9C724E`) | Clean flat matte neutral slate (`#62666C`) with soft inner wall depth | Crisp uniform pure black outline (`3 px` `#09090B`) | High-contrast documentary clarity; optional dust motes / headlamp cone |
| **C. Surface Shaft & Night River** *(excavation / drowning / water rescue)* | Dark charcoal basalt/earth (`darken: 0.55–0.74`) under flat sky blue (`#A3C9F5`) or dark night sky (`#1E242E`) | Dark slate shaft cavity OR deep dark teal water (`#0D3E4A → #061F27`) | Crisp **pure white outline (`2.6 px` `#FFFFFF`)** on dark subterranean shaft walls; clean flat waterline on rivers | Neon outer bloom on shaft climbers, water splash rings & flying droplets around drowning figures, 2-layer cyan-white underwater spotlight |

### Shared Asset Bank (`demo/assets/catalog.json`)

- **Animated Character Cycles (`assets/characters/`):**
  - `diver_swim` (`3 frames`, full-color cutout, `targetHue` recolors wetsuit into `WETSUIT_HUES.yellow | blue | orange | red | green | teal | purple`).
  - `human_walk` (`3 frames`, tintable white mask, `anchor: feet` — attach `backpack`, `trekking_pole`, `shovel`, `wheelbarrow`, `caving_helmet`).
  - `human_crawl` (`3 frames`, tintable white mask, `anchor: center` — rotate to tunnel spine tangent, assign neon outline per explorer).
  - `human_drown` (`3 frames`, tintable white mask, `anchor: center` — frantic arm waving/flailing/grasping above water + splash rings).
  - `rescuer_stand`, `rescuer_kneel` (`1 frame` tintable masks, `anchor: feet` — `fillColor: '#000000'`, `outlineColor: '#FFFFFF'`, `reflectiveStripes: true`).
  - `victim_trapped` (`1 frame` tintable mask, `anchor: center` — `fillColor: '#FFFFFF'`, `outlineColor: '#000000'`, wedged head-first along squeeze tangent).
- **Modular Shared Props (`assets/props/` — all recolorable via `targetHue` and highlightable via `outlineColor` / `glowBlur`):**
  - `oxygen_tank`, `trekking_pole`, `backpack`, `flashlight`, `caving_helmet`, `shovel`, `wheelbarrow`, `stretcher`, `boat_red`, `catfish_giant`.

## 3. Colour logic

- **Rock ground stays low-key and tactile; actors, tools, and hazards carry chromatic contrast.**
- **Color-coded cast tracking:** Assign each person in a multi-actor incident ONE consistent color for the entire film (either wetsuit hue via `WETSUIT_HUES` or neon silhouette color via `NEON_PALETTE`: `#4DC3FF`, `#FF8C42`, `#FFF275`, `#FF7AE5`, `#D980FF`, `#8CFF7A`). Carry that same color as a `2–3 px` outline onto their personal gear (`backpack`, `oxygen_tank`, `flashlight`) so viewers always know whose gear was dropped or ran dry.
- **Emergency / Danger Accent (`#FF4D4F` / `#FF5A5F`):** Reserved strictly for low-oxygen alerts (pulsing red rim on empty tank), drowning distress aura, or fatal pinch points.
- **Subtitle & logo contrast:** Use Studio `dark` karaoke preset (`rgba(8, 12, 18, 0.84)` pill, `#FFFFFF` spoken, `#FFB020` / `#38BDF8` active word, WCAG AA `>= 4.5:1`).

## 4. Type & subtitles

- **Faces (OFL, full Vietnamese diacritics):** `Be Vietnam Pro` ExtraBold/Bold for depth markers (`18m`, `30m`, `45m`, `TÚI KHÍ`, `KHE HẸP 40cm`), `IBM Plex Mono` for compact top-right case telemetry stamps.
- **Safe zones:**
  - `16:9` (`1920×1080`): subtitle pill centered at `~90.5% Y` (`bottom: 5.5%`), top-left clear for brand logo.
  - `9:16` (`1080×1920`): subtitle pill in `76–88% Y`, keep focal action inside `18–72% Y`, keep right `12%` clear of TikTok/Reels controls.
- Register persistent on-screen text in `window.TEXTS(t)` for `readcheck.mjs`.

## 5. Motion quality

- **Dual-cadence minimal animation:**
  - **`24 fps` continuous:** virtual camera pan/zoom, spline travel along tunnel spines, underwater caustics, rising regulator bubbles, silt-out plumes, splash rings, volumetric flashlight sweep.
  - **`4–5.5 fps` stepped frame cycles (`drawAnimatedCharacter`):** diver fin kicks (`diver_swim`), walking strides (`human_walk`), cave crawling (`human_crawl`), and frantic drowning arm waves (`human_drown`). Always offset `phaseOffset` across sibling actors so no two characters animate in lockstep.
- **Deterministic & lightweight:** Cache every styled/recolored sprite on offscreen canvases (`asset_kit.js`), cap particles `<= 200`/frame, and compute all motion purely from `(t, seed)`.

## 6. Camera grammar

| Move | What it expresses | Can serve |
| :--- | :--- | :--- |
| **Wide geological pull-back** | terrifying depth & distance from exit | opening hook; revealing subterranean scale |
| **Spline-locked follow-cam** | claustrophobic forward commitment | tracking kicking divers or crawling explorers through tightening passages |
| **Vertical plunge pan (`9:16` signature)** | descent into the abyss | `TÚI KHÍ` → `18m` → `30m` → `45m` sump in one unbroken downward glide |
| **Slow push-in on distress / dropped gear** | rising panic & dwindling oxygen | closing in on waving drowning swimmer, wedged victim, or pulsing empty tank |
| **Top-down Survey → Cutaway cut** | real geography vs. micro-constriction | real NSS/USGS floorplan transitioning into the measured `40cm` squeeze |

## 7. Sound palette

- **Ambience:** Low subterranean cavern rumble (`40–160 Hz`), cave water drips, muffled underwater hydrophone hum when submerged.
- **Foley (`core/audio/sfx.py` driven by `window.EV`):** Scuba regulator inhale/exhale bursts synced to visual bubbles, frantic water splashes synced to `human_drown` frames, gravel scrapes on tight rock, muffled silt-out thump, taut rescue rope creak, faint heartbeat at climax.
- **Score (`core/audio/sampler.py`):** Minimal dark documentary tension (contrabass/cello low D drone, sul-ponticello tremolo, sparse marimba/harp pulse) with at least two genuine near-silences.
- **Voice (`core/tts/tts_vieneu.py`):** Offline local `C:\PersonalProject\VieNeu-TTS` Vietnamese narrator (`Thiện Minh`, `Thiền Tâm Đức`, `Hải Đăng`, `Thái Sơn`), `+10 dB` over score/foley, mastered to `-14 LUFS`.

## 8. Native moves

- **The Waterline Drop:** Start in calm grey `TÚI KHÍ`, drop cleanly under the straight waterline as hydrophone audio engages and bubbles rise.
- **Silt-Out Brownout:** A diver kick near `45m` triggers expanding brown-taupe silt that erases tunnel walls until only the flashlight cone and pulsing red oxygen tank rim remain.
- **Single-Asset Cast Multiplication:** Introduce a 4-person dive/caving team using one shared character cycle differentiated cleanly by wetsuit hue or neon outline + matching gear rims.
- **Distress Wave-to-Submerge:** Transition from frantic surface `human_drown` waving with white splash rings to slow submerged sinking below the rescue boat.
- **Polarity Inversion Reveal:** Black white-outlined rescuers with reflective bands standing inches above an inverted white black-outlined victim wedged in a 40 cm squeeze.

## 9. Pitfalls of the medium

- **Regenerating basic humans/tools per episode** wastes time and breaks visual consistency -> always check `assets/catalog.json` first and recolor/outline in code.
- **Recoloring skin or black tanks when shifting wetsuit hue** -> always keep `sourceHueRange` tight (`[34, 72]` for yellow wetsuits) and `minSat >= 0.28`.
- **Vertical hopping on frame swaps** -> extract multi-frame cycles with `extract_cutouts.py --anchor feet` (walkers/rescuers) or `--anchor center` (swimmers/crawlers/drowning) so every frame shares one normalized canvas box.
- **Rock bleed leaking above waterline into `TÚI KHÍ`** -> strictly clip underwater textures and caustics below `waterlineY`.
- **Two characters walking/kicking in identical lockstep** -> always pass distinct `phaseOffset` values.

## 10. Engine

- **`demo/asset_kit.js`**: Shared Asset Bank loader (`loadSharedAssetBank`), offscreen-cached silhouette mask styler (`getStyledMask`), selective HSL cutout recolor + rim/glow engine (`getStyledCutout`), minimal stepped multi-frame animator (`drawAnimatedCharacter`), modular prop renderer (`drawSharedProp`), and preset palettes (`WETSUIT_HUES`, `NEON_PALETTE`).
- **`demo/disaster_engine.js`**: Geological cutaway engine (`craggifyPolygon`, `fillRockTexture`, `drawUnderwaterBody`, `drawSiltPlume`, `drawVolumetricFlashlight`, `drawBubbleStream`, `drawWaterSplashRings`, `drawSharedDiver`, `drawDepthMarker`, `drawDocOverlay`).
- **`demo/tools/extract_cutouts.py`**: Automated `#00FF00`/`#FF00FF` chroma-keyer, `--as-mask` pure-white silhouette extractor, `--sort rowcol --rows N` grid slicer, and `--anchor feet|center` multi-frame normalizer.
- **Asset Creation & Extension Guide:** See [ASSET_CRAFT_GUIDE.md](ASSET_CRAFT_GUIDE.md) for the mandatory rules when generating, chroma-extracting, normalizing, QA-checking, and registering missing assets.
- **Production SOP:** See [PRODUCTION_GUIDE.md](PRODUCTION_GUIDE.md).

## 11. Variation space

Every new episode controls its own biome mix, real-meter `world.js` geometry, cast color assignments, chapter count (`60 s` short vs. `3–10 min` multi-chapter), aspect ratio (`16:9` or `9:16`), and narrative structure (*Chronological Descent & Rescue*, *Cold-Open Entrapment Rewind*, or *Parallel Rescue Race*).

---

Showcase notes & rebuild commands: [DEMO.md](DEMO.md).
