# Disaster Cutaway Documentary — Style Prompt (v2.1)

Made from a blank page; techniques from Visual Investigation (`visual-investigation`), Comic History Cartoon (`comic-history`), Shadow Puppetry (`shadow-puppet`), and Scale Zoom Explainer (`flat-space-explainer`) in Lemo-Opuscar.
Default size: `1920×1080` (natively supports `1080×1920` vertical `9:16` Reels/Shorts/TikTok with dedicated vertical-plunge staging).

> **Disaster Cutaway Documentary**: A stark, cinematic 2D geological cross-section documentary built to reconstruct cave, diving, hiking, mine, and water-rescue incidents with **climax-first storytelling**, spatial precision, claustrophobic tension, targeted **real archival photo inserts** (public-figure Cast Dossiers & real-site Evidence Plates), and a **persistent Shared Asset Bank** (`demo/assets/catalog.json`). Real photographic rock strata fill the frame while carved organic passages reveal minimal multi-frame animated actors (`diver_swim`, `human_walk`, `human_crawl`, `human_drown`, `rescuer_*`, `victim_trapped`) and shared modular tools (`oxygen_tank`, `trekking_pole`, `backpack`, `flashlight`, `caving_helmet`, `shovel`, `wheelbarrow`, `stretcher`, `boat_red`) — dynamically recolored and outlined in code so one asset kit powers unlimited episodes.
> References (grammar only): subterranean/diving incident explainers (photographic rock cutaway, inverted black/white polarity silhouettes, color-coded neon crawlers, 2D cutout divers with depth markers) and forensic spatial journalism (truth-vs-schematic discipline, archival photo cut-ins). Never copy any specific channel logo, narration, or copyrighted artwork.

## 1. Essence, and what it is not

### Hard Rules (Non-Negotiable)

1. **Reuse Shared Asset Bank First (`assets/catalog.json`), Extend Incrementally:** Before generating ANY new character or prop for a new episode, check `~/lemo-my-styles/disaster-cutaway/demo/assets/catalog.json`. Reuse existing actors and tools by changing color/outline/glow/flip/phase in code (`asset_kit.js`). Only invoke `image-generator` for genuinely new incident-specific objects (e.g., helicopter, mine cart, ski lift) — following the exact generation, chroma-key, anchor-normalization, visual QA, and registration rules in [ASSET_CRAFT_GUIDE.md](ASSET_CRAFT_GUIDE.md) so future episodes inherit them forever.
2. **Dynamic Recolor & Outline Differentiation (Never Generate Duplicate Actors for Different Colors):**
   - **Silhouette Masks (`mask: true`):** Stored once as pure-white antialiased RGBA masks (`human_walk`, `human_crawl`, `human_drown`, `rescuer_stand`, `rescuer_kneel`, `victim_trapped`). At render time `getStyledMask()` applies any `fillColor`, crisp 16-direction `outlineColor` + `outlinePx`, optional `glowColor`/`glowBlur`, and optional firefighter `reflectiveStripes`.
   - **Full-Color Cutouts & Modular Props (`mask: false`):** Stored once in a clean primary hue (`diver_swim` yellow wetsuit with neutral black tank/mask; shared props with chromatic bodies + dark hardware). At render time `getStyledCutout()` runs pixel-accurate **selective HSL hue remapping** (`targetHue` within `sourceHueRange`, `S >= minSat`) to recolor ONLY the wetsuit/pack/boat/tank body while leaving black hardware, skin tones, and dark ink lines untouched — plus optional colored owner/alert outlines (`outlineColor`, `glowBlur`).
3. **Minimal Multi-Frame Limited Animation (`3–6 fps` cycles over `24 fps` world):** Never leave actors as frozen sliding stickers, and never burn hours rigging 60-bone skeletons for every gesture. Use clean **2–4 frame action cycles** (`diver_swim` kicking fins, `human_walk` striding, `human_crawl` crawling in tight shafts, `human_drown` flailing & waving arms for help) stepped deterministically at `4–5.5 fps` (`pingPong: true`, unique `phaseOffset` per person so groups never move in robotic unison) over smooth `24 fps` path travel, camera moves, water caustics, bubbles, silt plumes, and volumetric flashlights.
4. **Photographic Rock Mass, World-Space Lock & One Shared World Map (`world.js`):** Underground rock walls MUST tile seamless photographic rock textures (`rock_dark_slate.jpg`, `rock_warm_limestone.jpg`) with organic craggy contours **locked strictly in world-space**. For scenes with wide camera zoom sweeps (`> 2×`), ALWAYS use `fillWorldRockMultiScale()` (constant world-space Macro/Mid/Micro octaves crossfading via `globalAlpha`) — **NEVER** scale a rock pattern dynamically by `cam.zoom` (`m.scaleSelf(f(cam.zoom))`), which causes distracting texture swimming/sliding against the cave walls. Any film longer than 60 s splits into 45–60 s chapters (`parts/part-01/`, `part-02/`, ...) importing ONE shared `world.js` (real-meter coordinates, tunnel spines, chapter handoff states) so transitions never jump or contradict scale.
5. **Factual vs. Schematic Honesty (`FACTS.md`):** Real incidents MUST maintain `FACTS.md` citing official reports (NSS CIDB, rescue logs, geological surveys). Separate measured top-down survey plans from schematic cross-sections (`MẶT CẮT MÔ PHỎNG`).
6. **Zero Baked Text in Generated Assets:** Every `image-generator` prompt MUST end with `no text, no letters, no numbers, no labels, no logo, no watermark, no border`. All depth markers, labels, logos, and karaoke subtitles render live in Canvas/HTML (`./.runtime/overlay.js`).
7. **Physical Flood & Terrain Progression (Horizontal Gravity Basins):** When depicting rising floodwaters forcing victims to retreat, raise water progressively across **horizontal gravity basins** (`waterSurfaceAtX` / per-sump planes) that preserve clear overhead air pockets while victims wade (`human_walk`) through tall chambers and crawl (`human_crawl`) only under tight low ceilings. NEVER flood a passage to the ceiling while living victims move through it, and NEVER hug water upward along dry slopes like paint.
8. **Strict Gear / Object Conservation:** Any prop carried by an actor (`oxygen_tank`, `backpack`, `flashlight`, `double_tanks_side`, `scuba_tank_side`) MUST visibly appear on them while carried and vanish cleanly off their body the instant it is unclipped, removed, or left behind. Whenever a diver unclips, swaps, or pushes a tank ahead through a tight squeeze, ALWAYS pair a tankless diver body (`diver_notank`, `diver_unconscious_notank`, `diver_stand_notank`) with modular tank props — never leave a baked-tank sprite (`diver_swim`) wearing a ghost tank.
9. **Mandatory Climax-First Cold Open & Narrative Depth (Never a Dry News Bulletin):**
   - **Open *In Medias Res* at the Peak Crisis (`0–15 s`, hook within `<= 3 s`):** NEVER begin chronologically like a flat TV news report (*"Ngày X tháng Y tại tỉnh Z, một nhóm người..."*). Frame `t = 0` MUST drop the audience straight into the claustrophobic peak of the crisis (e.g., trapped victims huddled deep inside a flooded chamber; a diver trapped in zero-visibility silt-out; a caver wedged in a narrow squeeze).
   - **Ticking-Clock Stakes & Unanswered Question:** The opening voiceover (2–4 tense, concise lines) establishes **who is trapped, how long they have been cut off / how little air or time remains, and the impossible central question** (e.g., *whether they can possibly be brought out alive — and how the nightmare began*), WITHOUT spoiling the resolution early.
   - **Rewind to the Ordinary-World Prelude (`◄◄ T − ...`):** Execute a clean cutaway time-jump rewind (`drawTimeRewindStamp` + geological pull-back + audio reverse-sweep) back to *before* the disaster — NEVER jump straight from the rewind into *"and then they got trapped."* Spend Act 1 grounding the **ordinary human prelude & domino chain** (every detail verified in `FACTS.md`, never invented):
     - *Ordinary-Day Contrast & Journey:* What routine/human moment preceded the trip (after school/practice, weekend outing, fishing with family, birthday celebration), **where they set out from**, and **how they traveled** to the site (bicycles, hike, boat, car) — sunny normalcy creates piercing dramatic irony against the climax just shown.
     - *Micro-Decisions, Communication & Entrance Clues:* Show small, understandable human choices that later govern the crisis — **whether they notified family/authorities or left a return plan**, what light gear/supplies they brought (or left outside), and quiet warning signs at the entrance (seasonal notice, darkening sky, rising water). Physical clues left at the mouth (parked bicycles, bags, shoes, boat) set up a powerful visual payoff later when rescuers discover them.
     - *Verified Near-Miss / Turning-Back Beat (Whenever Present in Facts):* If someone in the real record narrowly avoided going in, parted ways earlier, or turned back (e.g., a teammate heading home early, a buddy aborting at the entrance), highlight that hair-thin fork in the road — it sharpens emotional weight and often links naturally to how the outside world realized they were missing.
   - **Story Depth Over Chronology Listing:** Write like cinematic long-form documentary storytelling, NOT a dry timeline of facts. Explain the **human stakes, psychological pressure, physical/medical mechanisms of danger** (e.g., *why* underwater anesthesia, CO₂ buildup, hypothermia, or a 38 cm constriction is nearly fatal), and the **impossible dilemmas** faced by victims and rescuers.
10. **Optional Archival Real-Media Inserts (Selective Cast Dossiers, Real-Site Plates & Short Ending Clips — Rights-Cleared Only):**
   - The photographic rock cutaway remains the **primary stage (`~75–85%` of runtime)**. Real archival photos and short video clips are **optional, selective narrative enhancers (`~15–25%` max, NEVER mandatory quotas)** — use them only when they genuinely deepen empathy, shock, or resolution AND rights-cleared material exists:
     - **Selective Cast Dossier Card (`drawCastDossierCard`, optional):** Reserve ONLY for truly pivotal real figures whose role drives a major turning point (e.g., a key specialist diver, doctor, or rescue lead — NOT every minor person in the story). Link their cropped portrait card by color to their cutaway actor to briefly establish *who they are, where they were called from, and why their task carried extreme risk*.
     - **Real-Site Evidence Plate (`drawRealEvidencePlate`, optional):** When describing a terrifying physical constriction, flooded sump, cliff, or rescue setup, cut smoothly to a real photograph of that location/hazard while the narrator organically bridges the visual (e.g., *"Để dễ hình dung khe đá này chật và nguy hiểm đến mức nào, đây chính là bức ảnh chụp thực tế bên trong đoạn thắt cổ chai của hang..."* — adapted naturally to the script, never templated mechanically), then return to the cutaway.
     - **Short Ending Archival Clip / Aftermath Beat (`~3–6 s`, optional):** During the resolution/epilogue (Act 4), if a brief, verified, rights-cleared real video clip or aftermath photo exists (e.g., rescuers carrying survivors out of the cave or surface rescue aftermath), weave in a concise **`3–6 s`** beat beneath the closing voiceover to anchor the ending in real human relief or remembrance. For deterministic multi-worker `video.mjs` rendering, pre-extract cleared clip frames via `ffmpeg` at the film's exact FPS (`shared/media/clip_frames/f_%04d.jpg`, channel bugs/watermarks cropped clean) and display them frame-by-frame inside `drawRealEvidencePlate(..., { tag: 'TƯ LIỆU THỰC TẾ · ...' })`.
   - **Strict Rights, Ethics & Honesty Gate:** Ask the user for their own cleared photos/clips first; otherwise use ONLY openly licensed / public-domain sources (Wikimedia Commons PD/CC0/CC BY, Internet Archive PD, official public-domain government/rescue releases) logged in `SOURCES.jsonl` + `CREDITS`. **NEVER** use watermarked press/stock media (Getty, AP, Reuters, Shutterstock) or unlicensed news broadcasts, **NEVER** pass off an AI-generated image as real media (`ẢNH THỰC TẾ` / `TƯ LIỆU THỰC TẾ`), and **NEVER** display an empty "no photo/video" placeholder — if no cleared material exists or the beat doesn't need it, simply omit it cleanly and stay inside the cutaway.

**What it is not:**
- **Not a flat TV news bulletin**: never recite dates and milestones like a news anchor; lead with human crisis, unseen dilemmas, and physical/medical tension.
- **Not `visual-investigation`**: no greyscale archival newsreel grids as the primary canvas; the photographic rock cutaway IS the primary stage (`~75–85%`), while real archival photos appear selectively as dramatic evidence/dossier cut-ins.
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

- **Seamless Textures (`assets/textures/`):** `darkSlate` (`rock_dark_slate.jpg`), `warmLimestone` (`rock_warm_limestone.jpg`), `iceGlacier` (`ice_glacier.jpg`).
- **Animated Character Cycles & Poses (`assets/characters/`):**
  - `diver_swim` (`3 frames`, full-color cutout with single back tank; `targetHue` recolors wetsuit into `WETSUIT_HUES.yellow | blue | orange | red | green | teal | purple`).
  - `diver_notank` (`3 frames`, tankless full-color cutout — pair with modular `oxygen_tank` / `scuba_tank_side` whenever tanks are unclipped or staged), `diver_doubles` (`3 frames`, twin manifolded back tanks), `diver_stand_notank` (`1 frame`), `diver_unconscious_notank` (`1 frame`).
  - `spearfisher_swim` (`3 frames`, barefoot freediver/spearfisher cutout).
  - `human_walk` (`3 frames`, tintable white mask, `anchor: feet` — attach `backpack`, `trekking_pole`, `shovel`, `wheelbarrow`, `caving_helmet`, `ice_axe`).
  - `human_crawl` (`3 frames`, tintable white mask, `anchor: center` — rotate to tunnel spine tangent, assign neon outline per explorer).
  - `human_climb_rope` (`3 frames`, vertical rope/wall climbing mask, `anchor: center`).
  - `human_drown` (`3 frames`, tintable white mask, `anchor: center` — frantic arm waving/flailing/grasping above water + splash rings).
  - `human_huddle`, `human_raise_hand` (`1 frame` seated survivor masks, `anchor: feet`).
  - `rescuer_stand`, `rescuer_kneel` (`1 frame` tintable masks, `anchor: feet` — `fillColor: '#000000'`, `outlineColor: '#FFFFFF'`, `reflectiveStripes: true`).
  - `victim_trapped` (`1 frame` tintable mask, `anchor: center` — `fillColor: '#FFFFFF'`, `outlineColor: '#000000'`, wedged head-first along squeeze tangent).
- **Modular Shared Props (`assets/props/` — all recolorable via `targetHue` and highlightable via `outlineColor` / `glowBlur`):**
  - Cave/Diving: `oxygen_tank`, `scuba_tank_side`, `double_tanks`, `double_tanks_side`, `flashlight`, `caving_helmet`, `underwater_camera`, `grim_reaper_sign`, `stretcher`, `boat_red`, `speargun`, `catfish_giant`, `fish_robalo`.
  - Hiking/Alpine/Excavation: `backpack`, `trekking_pole`, `shovel`, `wheelbarrow`, `ice_axe`, `rope_coil`, `camp_tent`, `expedition_tent`, `sat_phone`, `helicopter_rescue`, `helicopter_as350`.

### Documentary Archival Inserts (Optional, Per-Episode `<project>/shared/media/`)

Per-episode real photographs and pre-extracted short archival clip frames live inside the episode's own `shared/media/` folder (never inside the generic Shared Asset Bank `demo/assets/`). Every insert below is **optional and selective** — include only when narratively earned and rights-cleared:

| Insert Type | Engine Helper | Visual Treatment | Labeling & Safe-Zone Contract |
| :--- | :--- | :--- | :--- |
| **Cast Dossier Card** *(optional — pivotal rescuers, doctors, divers only)* | `drawCastDossierCard()` | Dark translucent slate card (`rgba(10, 15, 24, 0.90)`), `1.5 px` hairline border, **accent stripe matching the actor's cutaway color** (`WETSUIT_HUES` / `NEON_PALETTE`), aspect-preserving upper-centered portrait crop (`contrast(1.06) saturate(0.88)`), optional subtle leader line pinning the card to the cutaway actor's `(anchorX, anchorY)`. | Name + role/origin line + 1–2 concise risk/context facts + small mono `ẢNH TƯ LIỆU · <Credit>`. Keep strictly outside top-left brand logo and bottom karaoke subtitle zone. |
| **Real-Site / Hazard Evidence Plate** *(optional — actual cave squeeze, flooded entrance, gear)* | `drawRealEvidencePlate()` | Dimmed cutaway backdrop (`rgba(5, 8, 13, 0.78)`), large framed real photograph (`~70–78%` viewport width in `16:9`, `~88%` in `9:16`) with gentle documentary slow push (`zoom: 1.0 → 1.06`), optional glowing amber/crimson callout ring + dimension tag (e.g., `KHE HẸP ~38cm`) pointing directly at the real hazard. | Crisp top-left mono badge `ẢNH THỰC TẾ · <Source>` + concise caption integrated inside the frame footer — leaving `y >= 82%` (`16:9`) / `y >= 74%` (`9:16`) completely clear for karaoke subtitles. |
| **Ending Archival Clip / Aftermath Beat (`~3–6 s`)** *(optional — rescue extraction / aftermath)* | `drawRealEvidencePlate()` fed by deterministic pre-extracted JPEG frames (`ffmpeg -vf fps=24`) | Same clean forensic plate over the dimmed cutaway, playing real cleared video frames in exact sync with closing voiceover (muted or ducked original audio `-12 dB`, zero broadcast channel bugs/watermarks). Keep brief (`3–6 s`) so it lands as an emotional punctuation mark rather than turning into a news montage. | Crisp top-left mono badge `TƯ LIỆU THỰC TẾ · <Source>` + credit + full logo/karaoke safe-zone clearance. |

- **Sourcing & Licence Discipline:** Reuse `$LIB/styles/visual-investigation/demo/tools/footage.py` (copied into `<project>/tools/`) to search/fetch Wikimedia Commons, Internet Archive, or NASA/public-domain archives and log `SOURCES.jsonl` → `SOURCES.md` + `CREDITS`. Allowed: user-owned cleared photos/clips, Public Domain, CC0, CC BY (credited in `CREDITS`). Forbidden: watermarked stock/wire agencies, unlicensed TV news clips, unclear-origin scrapes, non-public private photos, or AI images misrepresented as real media.

## 3. Colour logic

- **Rock ground stays low-key and tactile; actors, tools, and hazards carry chromatic contrast.**
- **Color-coded cast tracking:** Assign each person in a multi-actor incident ONE consistent color for the entire film (either wetsuit hue via `WETSUIT_HUES` or neon silhouette color via `NEON_PALETTE`: `#4DC3FF`, `#FF8C42`, `#FFF275`, `#FF7AE5`, `#D980FF`, `#8CFF7A`). Carry that same color as a `2–3 px` outline onto their personal gear (`backpack`, `oxygen_tank`, `flashlight`) AND onto their **Cast Dossier Card** accent stripe & leader line so viewers instantaneously bridge real face ↔ cutaway silhouette.
- **Emergency / Danger Accent (`#FF4D4F` / `#FF5A5F`):** Reserved strictly for low-oxygen alerts (pulsing red rim on empty tank), drowning distress aura, fatal pinch points, and hazard callout rings on Real-Site Evidence Plates.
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
| **Climax Hold → Time-Jump Rewind** | unbearable tension & dramatic irony | opening directly inside peak entrapment (`t = 0..12 s`), then snapping back via `◄◄ T − ...` rewind to the calm before the disaster |
| **Cutaway → Real-Site Evidence Plate (and back)** | bridging schematic scale to visceral reality | pausing the cutaway at a narrow choke point to push gently (`<= 1.06×`) into a real photograph of the actual cave passage before resuming the animation |
| **Actor Pin → Cast Dossier Slide-In** | humanizing the rescue & clarifying stakes | smoothly dimming the periphery while a color-coded portrait card anchors to a specialist diver/doctor entering the scene |

## 7. Sound palette

- **Ambience:** Low subterranean cavern rumble (`40–160 Hz`), cave water drips, muffled underwater hydrophone hum when submerged.
- **Foley (`core/audio/sfx.py` driven by `window.EV`):** Scuba regulator inhale/exhale bursts synced to visual bubbles, frantic water splashes synced to `human_drown` frames, gravel scrapes on tight rock, muffled silt-out thump, taut rescue rope creak, faint heartbeat at climax, **crisp reverse-tape / low sub-bass sweep** on the Cold-Open Rewind cut, and **subtle documentary camera-shutter / paper click** when a Cast Dossier or Real-Site Evidence Plate lands.
- **Score (`core/audio/sampler.py`):** Minimal dark documentary tension (contrabass/cello low D drone, sul-ponticello tremolo, sparse marimba/harp pulse) with at least two genuine near-silences — including a brief breath right before the Cold-Open Rewind and when revealing a critical real-world photo or fatal medical risk.
- **Voice (`core/tts/tts_vieneu.py`):** Offline local VieNeu-TTS Vietnamese narrator (`Thiện Minh`, `Thiền Tâm Đức`, `Hải Đăng`, `Thái Sơn`), `+10 dB` over score/foley, mastered to `-14 LUFS`. Paced like an intimate, suspenseful storyteller — never a hurried evening-news anchor.

## 8. Native moves

- **The Climax Rewind Open (Mandatory Default):** Start `t = 0` inside the darkest moment of entrapment/crisis (huddled victims behind rising floodwater, or diver lost in zero-visibility silt) as VO poses the ticking-clock survival question; trigger a crisp `◄◄ T − ...` rewind stamp + audio reverse-sweep + geological pull-back to daylight before the disaster began.
- **The Surface-Over-Abyss Prelude:** Right after the Rewind, stage the group's ordinary surface arrival along Biome C daylight terrain **directly above the visible dark underground cutaway** so the viewer sees the hidden labyrinth waiting beneath their feet — including silhouettes parting ways (if someone verified in `FACTS.md` went home/turned back early) and physical entrance clues (parked gear/bikes/packs) that remain behind as night and rain close in to trigger the search.
- **The Cast Dossier Pin (Optional / Selective):** Only for pivotal real figures when narratively earned and rights-cleared — dim the surrounding cutaway slightly and slide in a real portrait dossier (`drawCastDossierCard`) color-coded and leader-linked to that rescuer/doctor/diver while VO grounds where they came from and the lethal risk of their mission.
- **The Reality Cut-In & Ending Epilogue Clip (Optional):** Freeze/dim the cutaway at a critical bottleneck to show a verified real-site photograph (`drawRealEvidencePlate`, `<= 1.06×` push, optional measurement callout) — OR during the final resolution, cut briefly (`~3–6 s`) to pre-extracted frames of a verified real rescue/aftermath clip beneath the closing voiceover before bookending back to the cutaway.
- **The Waterline Drop:** Start in calm grey `TÚI KHÍ`, drop cleanly under the straight waterline as hydrophone audio engages and bubbles rise.
- **Silt-Out Brownout:** A diver kick near `45m` triggers expanding brown-taupe silt that erases tunnel walls until only the flashlight cone and pulsing red oxygen tank rim remain.
- **Single-Asset Cast Multiplication:** Introduce a 4-person dive/caving team using one shared character cycle differentiated cleanly by wetsuit hue or neon outline + matching gear rims.
- **Distress Wave-to-Submerge:** Transition from frantic surface `human_drown` waving with white splash rings to slow submerged sinking below the rescue boat.
- **Polarity Inversion Reveal:** Black white-outlined rescuers with reflective bands standing inches above an inverted white black-outlined victim wedged in a 40 cm squeeze.

## 9. Pitfalls of the medium

- **Opening like a dry chronological news report** (*"Ngày X tháng Y, tại tỉnh Z..."*) -> ALWAYS start *in medias res* at the climax crisis with a ticking-clock stakes question, then rewind to the setup.
- **Skipping the human prelude after the rewind (or inventing fictional prelude beats)** -> never cut straight from rewind to "they entered and got trapped"; ground their ordinary day, origin/transport, communication gaps, entrance clues, and any *verified* near-miss/early-departure beat from `FACTS.md` (NEVER fabricate fictional companions or unverified claims).
- **Reciting events without explaining human dilemmas or physical/medical mechanisms** -> never summarize a rescue in one flat line (*"Bác sĩ đã gây mê rồi đưa họ ra"*); explain *where* the specialist came from, *why* the method was terrifyingly dangerous, and *what* happens physically if one step fails.
- **Using unlicensed/watermarked photos, AI-faked "real" photos, or empty "no photo" boxes** -> verify licence in `SOURCES.md`/`CREDITS`; never label an AI image `ẢNH THỰC TẾ`; if no rights-cleared real photo exists, skip the insert cleanly and stay inside the cutaway.
- **Archival cards/plates colliding with brand logo or karaoke subtitles** -> always use `drawCastDossierCard()` / `drawRealEvidencePlate()` safe-zone layouts (`y <= 78%` on `16:9`, `y <= 72%` on `9:16`, clear top-left logo box) and verify with `still.mjs`.
- **Regenerating basic humans/tools per episode** wastes time and breaks visual consistency -> always check `assets/catalog.json` first and recolor/outline in code.
- **Recoloring skin or black tanks when shifting wetsuit hue** -> always keep `sourceHueRange` tight (`[34, 72]` for yellow wetsuits) and `minSat >= 0.28`.
- **Vertical hopping on frame swaps** -> extract multi-frame cycles with `extract_cutouts.py --anchor feet` (walkers/rescuers) or `--anchor center` (swimmers/crawlers/drowning) so every frame shares one normalized canvas box.
- **Rock texture swimming / sliding during camera zoom (`texScale = f(cam.zoom)`)** -> NEVER modulate a `CanvasPattern` `DOMMatrix` scale by `cam.zoom`; scaling around `(0, 0)` detaches the rock texture from the cave silhouette so passages look like they are sliding over a separate rock wallpaper. Keep every octave's world-space matrix constant and crossfade detail opacity with `fillWorldRockMultiScale()`.
- **Flat ceiling-high water during active retreats** -> when depicting a rising flood that traps victims, rise water progressively across horizontal gravity basins (`waterSurfaceAtX` / per-sump planes) so victims wade/crawl beneath open air pockets rather than crawling submerged underwater.
- **Ghost or duplicated carried gear** -> never draw a baked-tank `diver_swim` sprite while simultaneously drawing an unclipped tank pushed ahead, or keep backpacks on actors after they dropped them; pair `diver_notank` with modular `oxygen_tank` props and toggle attachment deterministically at the exact handoff timestamp.
- **Rock bleed leaking above waterline into `TÚI KHÍ`** -> strictly clip underwater textures and caustics below `waterlineY`.
- **Two characters walking/kicking in identical lockstep** -> always pass distinct `phaseOffset` values.

## 10. Engine

- **`demo/asset_kit.js`**: Shared Asset Bank loader (`loadSharedAssetBank`), offscreen-cached silhouette mask styler (`getStyledMask`), selective HSL cutout recolor + rim/glow engine (`getStyledCutout`), minimal stepped multi-frame animator (`drawAnimatedCharacter`), modular prop renderer (`drawSharedProp`), and preset palettes (`WETSUIT_HUES`, `NEON_PALETTE`).
- **`demo/disaster_engine.js`**: Geological cutaway engine (`craggifyPolygon`, `fillRockTexture`, `fillWorldRockMultiScale`, `drawUnderwaterBody`, `drawSiltPlume`, `drawVolumetricFlashlight`, `drawBubbleStream`, `drawWaterSplashRings`, `drawSharedDiver`, `drawDepthMarker`, `drawDocOverlay`) + **Documentary Storytelling & Archival Insert helpers (`drawCastDossierCard`, `drawRealEvidencePlate`, `drawTimeRewindStamp`)**.
- **Archival Media Sourcing:** Copy `$LIB/styles/visual-investigation/demo/tools/footage.py` into `<project>/tools/` when fetching Wikimedia Commons / Internet Archive / NASA public-domain photographs (`SOURCES.jsonl` → `SOURCES.md`).
- **`demo/tools/extract_cutouts.py`**: Automated `#00FF00`/`#FF00FF` chroma-keyer, `--as-mask` pure-white silhouette extractor, `--sort rowcol --rows N` grid slicer, and `--anchor feet|center` multi-frame normalizer.
- **Asset Creation & Extension Guide:** See [ASSET_CRAFT_GUIDE.md](ASSET_CRAFT_GUIDE.md) for the mandatory rules when generating, chroma-extracting, normalizing, QA-checking, and registering missing assets.
- **Production SOP:** See [PRODUCTION_GUIDE.md](PRODUCTION_GUIDE.md).

## 11. Variation space

Every new episode uses the **Climax-First Cold Open → Rewind → Ordinary-World Prelude → Escalation → Payoff** narrative spine as its mandatory default (only overriding if the user explicitly requests a strictly chronological cut), while freely controlling its biome mix, real-meter `world.js` geometry, cast color assignments, chapter count (`60 s` short vs. `3–10 min` multi-chapter), aspect ratio (`16:9` or `9:16`), real-photo insert cadence (Cast Dossiers + Real-Site Evidence Plates), and escalation weave (*Parallel Rescue Race*, *Countdown Oxygen Drain*, or *Medical/Engineering Impossible Dilemma*).

---

Showcase notes & rebuild commands: [DEMO.md](DEMO.md).
