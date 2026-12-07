# Pastoral Cel Anime — Style Prompt

Based on 80s Cel Anime (`cel-anime-80s`) from Lemo-Opuscar.
Default size: 1080×1920.

> **Pastoral Cel Anime — Limited Animation**: Sunlit hand-painted cel animation built for warm, story-first vertical films — soft gouache cumulus skies and rolling meadows layered across a 5-plane multiplane stage behind hard-edged two-tone cels with warm espresso-brown outlines, driven at triple cadence (`24 fps` world / `12 fps` cel gestures & paper grain / `8 fps` blinks & audio-driven lip-sync).
> References (grammar only): classic Japanese pastoral theatrical animation and nostalgic countryside picture-book backgrounds (gouache cloud volume, sunlit foliage canopies, weathered timber, wind-swept grass, quiet emotional holds). Borrow the visual grammar and pacing of warmth strictly as **`Pastoral Cel Anime — Limited Animation`**, never mentioning or reproducing any existing studio, film, character, creature, logo, or iconic shot.

## 1. Essence, and what it is not

### Hard Rules (Non-Negotiable)

1. **No Flat Single-Plate Scenes:** Never bake exterior sky, room/furniture, and characters into a single flat image per scene. Every scene MUST separate into 5 multiplane layers (`L1` exterior sky/world, `L2` clean room/midground with transparent Window Alpha, `L3` isolated characters + face patches, `L4` foreground furniture occluders/props, `L5` atmosphere + `12 fps` paper grain).
2. **Zero Baked Text/Logos in Image Prompts:** Every image-generation prompt MUST end with the exact negative clause: `no text, no letters, no logo, no watermark, no UI, no stamp, no border`. All title cards, paper labels, annotations, brand logos, and karaoke subtitles render strictly via Canvas/HTML (`./.runtime/overlay.js`), never inside generated artwork.
3. **No Static Hold Shots:** Every shot in `TREATMENT.md` MUST declare and execute at least **2 independent motion layers** (at least 1 environment layer + 1 character/prop layer), **excluding** camera zoom/pan and subtitles. Camera movement alone over frozen artwork is forbidden.
4. **Copyright Red Line:** Keep all documentation, prompts, scripts, treatments, and credits strictly studio-neutral — **never** mention any copyrighted anime studio or film name. Refer to this style strictly as **`Pastoral Cel Anime — Limited Animation`**.
5. **Complete Seated Anatomy & Unified Interior Parallax:** Seated or partially occluded characters MUST be generated with complete lower torso, hips, and thighs extending `150–200 px` past any table or chair edge — never copy-cropped with sawed-off waist edges. Lock `L2` clean interior room + `L3` characters + `L4` table/furniture occluder onto the exact **`1.00×` interior parallax plane** so resting forearms stay cleanly on top while lower laps/hips tuck behind the table edge (`L1` exterior world stays at `0.22×`).
6. **Mandatory 2-Stage Independent Visual Review Gate:** Run an independent read-only visual review subagent (`opuscar-visual-reviewer`) at **Gate A** (after generating cutouts, occluders, and alpha plates) AND **Gate B** (after rendering composite stills), requiring `VERDICT: PASS` before final video rendering.

Five sunlit multiplane layers whose tactile contrast makes a frame feel hand-crafted in one glance:

1. **L1 — Exterior Sky & World (`24 fps`)**: luminous gradient sky, sculpted gouache cumulus clouds with warm cream tops and periwinkle-lavender shadow bellies, distant hazy blue-green mountain ridges, shimmering water, and wind-rippled meadows moving smoothly on multiplane depth.
2. **L2 — Clean Room / Botanical Midground with Window Alpha (`24 fps` parallax)**: clean architectural interiors or terraced hills/porches with **no baked characters**, keeping window and doorway openings cleanly masked (`alpha`) so `L1` sky, clouds, and exterior foliage live behind the wall.
3. **L3 — Separated Characters + Pixel-Locked Cel Face Patches (`8/12 fps`)**: flat two-tone cel shapes (lit fill + hard-edged cel shadow + crisp warm sunlight rim) drawn with **warm espresso-brown outlines (`#3D2B1F`)**, never pure black — body gestures stepped on twos (`12 fps`) with waist/table-edge pivot breathing and pixel-locked `512×512` face patches driving `8 fps` blinks and audio-gated lip-sync.
4. **L4 — Foreground Furniture Occluders & Framing Props (`24 fps` parallax / `12 fps` prop accent)**: rigid table/furniture occluders sharing the `1.00×` interior plane with `L2`/`L3`, plus detached framing canopy branches, curtains, or hero products.
5. **L5 — Atmosphere & `12 fps` Paper Grain**: diagonal golden sunbeams, slow-drifting dandelion seeds / dust motes (`24 fps`), and a stepped `12 fps` cold-press paper grain (~6% subtle tooth). Optionally supports Hybrid `✦` separated plates staged in `<film>/assets/` and composited cleanly under procedural wind, pollen, lighting, and cel overlays.

**What it is not:**
- **Not `cel-anime-80s`**: no CRT scanlines, no phosphor glow, no VHS tracking noise, no magenta/cyan neon cyberpunk nights, no heavy chrome retro-pop titles.
- **Not flat single-plate AI slideshows**: never a single frozen poster zoomed with Ken Burns; exterior world, interior room, seated anatomy, foreground furniture, and atmosphere live on independent depth planes.
- **Not flat vector clip-art or cold 3D product plastic**: clouds have sculpted painterly volume; engineered objects (such as athletic footwear or bottles) are translated into flat two-tone cel planes with warm `#3D2B1F` ink and golden rim highlights so they belong inside the painted world.
- **Copyright red line (non-negotiable)**: never mention any existing anime studio name inside prompts, treatment, film, or credits — refer to the style strictly as **`Pastoral Cel Anime — Limited Animation`**.

## 2. Materials & rendering

### 5-Layer Multiplane Architecture (`L1` → `L5`)

- **`L1` — Exterior Sky & World (`24 fps`, `0.22×` exterior parallax behind interior windows; `0.15×–0.35×` range)**:
  - Vertical sunlit azure wash (`#3B82C4` zenith → `#6EB0E0` mid → `#CBE8F8` horizon glow → `#FFF8E7` horizon haze).
  - Towering cumulus clouds built from overlapping soft-edge gouache puffs with three value planes: bright warm cream top (`#FFFDF5`), mid cream (`#F4E6CE`), and cool lavender-periwinkle belly shadow (`#8AA8CC`), moving smoothly at `24 fps`.
  - Atmospheric aerial perspective: distant slate-teal mountain silhouettes (`#6A99A8` → `#8CB3B8`) with drifting cloud shadows (`rgba(72, 108, 128, 0.18)`), multi-depth hills (`#35612D` / `#4E823D` / `#7BB350`) with travelling grass wave `sin(x * 0.025 + t * 2.2) + 0.45 * sin(x * 0.06 - t * 3.6)`, and optional gentle water shimmer (`24 fps`).
- **`L2` — Clean Room / Botanical Midground with Window Alpha (`24 fps`, `1.00×` unified interior parallax)**:
  - Clean architectural interiors (wooden workshops, sunlit studios, veranda frames) or grounded exterior sets **strictly free of baked characters**.
  - Interior rooms MUST share the exact **`1.00×` parallax plane** with `L3` characters and `L4` table/furniture occluders so seated or leaning figures stay locked to chairs and tables during camera pans/zooms (`0.75×–0.85×` applies only to detached outdoor midground layers with no shared furniture occlusion).
  - Any window, veranda opening, or doorway MUST cut clean **transparent Window Alpha** so `L1` exterior sky (`0.22×`), drifting clouds, swaying trees, and water stay continuously animated behind the room plane.
  - Rigid architecture (walls, window mullions, cedar planks, stone steps) stays strictly fixed — zero elastic wobble or breathing.
- **`L3` — Separated Characters + Pixel-Locked Cel Face Patches (`8/12 fps`, `1.00×` interior parallax)**:
  - Characters and hero cel subjects sit on an isolated alpha plane between `L2` and `L4`, shaded with flat local colour + one **hard-edged cast/form shadow shape** tinted cool-warm umber/plum (never muddy grey) + a thin warm sunlight rim (`#FFF5D6`, `2–3 px`).
  - **Complete Seated Anatomy & Forearm/Lap Layering (`§1.5`):** Seated or partially occluded characters MUST include complete lower torso, hips, and thighs extending **`150–200 px` past any table or chair edge** — never copy-cropped with sawed-off waist edges. Resting forearms/hands stay layered cleanly above the tabletop while lower laps/hips tuck seamlessly behind the `L4` furniture occluder on the shared `1.00×` parallax plane.
  - **Outlines**: `#3D2B1F` (warm dark espresso) or darkened surface pigment (`2.5–3.5 px` at `1080×1920`, `lineCap = 'round'`, `lineJoin = 'round'`). Pure `#000000` ink is forbidden.
  - **Dual internal cel cadence**: body gestures, hair/ribbon flutter, and waist-anchored breathing/nod (`Math.floor(t * 12) / 12` at `12 fps`) run independently from **pixel-locked `512×512` localized face patches** (`blink`, `talk_half`, `talk_open`) composited via soft feathered alpha edges at **`8 fps` (`0.125 s` = 3 frames at `24 fps`)** so hair, collar, and body outlines remain rock-steady with zero shimmer. Align patches via **foreground L1 face-anchor ring registration** (never FFT phase shift on uniform solid backgrounds).
  - **Smart Contrast Chroma-Key Extraction** (for Hybrid generated character/prop plates):
    - Use **`#FF00FF` magenta** (or another non-colliding key hue chosen against the subject palette) — **NEVER `#00FF00` green** whenever green, olive, sage clothing, foliage accents, or bright neon-lime product details appear, preventing green spill and edge erosion.
    - Extract alpha via **perimeter border flood-fill** from image outer edges only (preserving enclosed interior eye whites, highlights, and apparel prints; handle enclosed body vents explicitly if needed) + **stronger dark-ink despill** across a `4–6 px` border rim blending dark rim pixels directly toward `#3D2B1F` so zero purple halo remains on bright walls or light tabletops.
    - When extending lower seated anatomy from an upper-body cutout, **output the pure despilled extended cutout directly** rather than splicing shifted original upper pixels over it (which causes double edges or pink seams).
- **`L4` — Foreground Furniture Occluders / Framing Props (`24 fps` parallax / `12 fps` prop accent)**:
  - **Table / furniture occluders** masking seated characters (`L3`) MUST lock to the **exact `1.00×` interior parallax plane** with `L2` and `L3` so forearms rest above and lower laps/hips tuck behind with zero drift during camera moves.
  - **Detached extreme-foreground framing elements** (overhanging canopy branches `#2B542E` / `#4C7F3F` / `#97C25E`, sheer curtains, close lens leaves not occluding seated anatomy) may use `1.15×–1.30×` parallax. Keep top-left (`0–8% Y`) clear for the brand logo.
- **`L5` — Atmosphere + `12 fps` Paper Grain**:
  - Diagonal golden sunlight shafts (`rgba(255, 245, 210, 0.10–0.18)`), drifting sunlit dust motes / dandelion seeds (`24 fps`), dappled leaf light shifts, and a stepped **`12 fps` cold-press paper grain** (`~6%` subtle tooth). Zero CRT scanlines, zero chromatic aberration, zero heavy dark vignetting.
- **Optional Hybrid `✦` Mode (`?hybrid=1` or build-verified manifest)**:
  - Separated hybrid plates staged in `<film>/assets/` (`L1`..`L4` plates + `512×512` `face_patches/`) are loaded only when `?hybrid=1` or verified via a build-time manifest (never probe missing `./assets/*.png` paths that trigger HTTP `404` aborts in `still.mjs`), composited across `L1`–`L5` under procedural wind, light shafts, motes, `12 fps` paper grain, Canvas/HTML overlays, subtitles, and brand logo.
  - **Mandatory Independent Visual Review Gate (`§1.6`):** Audit generated cutouts/occluders (Gate A) AND composite stills (Gate B) with `opuscar-visual-reviewer` and require `VERDICT: PASS` before rendering the final video. See [HYBRID_GUIDE.md](HYBRID_GUIDE.md).

## 3. Colour logic

- **Daylight warmth first**: light comes from `#FFF8E7` (sunlit cream paper), shadows lean into cool periwinkle (`#6E85A8`) or deep botanical pine (`#2B542E`) rather than muddy grey or charcoal black.
- **Palette ceiling**: 3 atmospheric zones (sky azure, botanical greens, sunlit earth/wood `#C98E5B → #8E5631`), **one warm dark ink (`#3D2B1F`)**, and **one reserved product accent** (e.g., Vermilion Coral `#E45735`) held strictly for the hero story beat and product reveal.
- **Contrast-aware subtitle & logo zones**: keep the top-left (`0–8% Y`) clear sky or pale cloud/light margin for a dark-ink brand logo variant, and rely on a subtle sunlit translucent pill (`overlay.js` `light` / `mixed` preset) in the bottom band (`74–88% Y`) so dark meadow grass never fights subtitle readability.

| Role | Example Daylight Hex | Notes |
| :--- | :--- | :--- |
| Sky Zenith → Horizon | `#3B82C4` → `#CBE8F8` → `#FFF8E7` | High-luminance open top-left for dark-ink logo |
| Cloud Lit / Shadow | `#FFFDF5` / `#8AA8CC` | Warm cream crest, cool periwinkle underside |
| Meadow Sunlit / Deep | `#7BB350` / `#4E823D` / `#2E5930` | Layered botanical depth |
| Timber / Path | `#C98E5B` / `#9E653B` | Grounded human-scale craft |
| Warm Cel Ink | `#3D2B1F` | Rounded strokes, never `#000000` |
| Hero Product Accent | `#E45735` | Reserved strictly for focal object / climax |

## 4. Type & subtitles

- **Faces (OFL, full multilingual & Vietnamese diacritics)**:
  - **Editorial / Chapter Titles**: `Lora` (SemiBold / Italic) or `Be Vietnam Pro` ExtraBold for crisp display headers.
  - **Micro Labels / Annotations**: `Be Vietnam Pro` Medium (`22–28 px`, wide tracking) inside cream paper tags (`#FFFDF5`, thin `#3D2B1F` border).
- **Subtitles (`studio/overlay.js` 3-state karaoke)**:
  - Positioned in the `9:16` lower safe zone (`bottom: 13%`, `74–88% Y`), max 2 lines, max 7 words per cue, passing WCAG AA (`>= 4.5:1`) via `prepare_film.py --strict-contrast`.
  - Hold each spoken line `>= max(1.8 s, speech + 0.6 s)` when unhurried; never collide with the hero prop or wood deck centerline.
- **Brand Logo Safe Zone**:
  - Top-left (`margin_x: 36`, `margin_y: 36`, `height_px: 84`), auto-selecting a dark-ink logo variant on daylight palettes (`background_tone: "light"`). Editorial title cards sit below `y >= 150 px` or right-aligned so `0–8% Y` top-left stays clean.

## 5. Motion quality

- **Triple-cadence separation (`24 fps` / `12 fps` / `8 fps`)**:
  - **`24 fps` (on ones):** world camera motion/parallax, drifting cumulus clouds, shimmering water, swaying meadow grass, diagonal sunbeams, and floating dust motes / dandelion seeds.
  - **`12 fps` (on twos, `Math.floor(t * 12) / 12`):** foreground cel gestures, fabric/hair/ribbon flutter, rising mug/kettle steam wisps, drifting leaves, and cold-press paper grain stepping.
  - **`8 fps` (on threes, `0.125 s` = 3 frames at `24 fps`):** character eye blinks (`3.2–4.5 s` interval) and **audio-driven 3-state lip-sync** (`closed` / `half` / `wide`). **Narrator VO Lock:** whenever off-screen narrator VO is speaking, character mouths MUST remain strictly **locked `idle` (`closed`)** — lips animate only during character-voiced dialogue cues.
- **Breathing & subtle nod/lean (pivot-anchored)**:
  - Organic torso breathing uses `scaleY = 1 + 0.006..0.008 * sin(t * 2.2)` paired with subtle nod/lean (`±1.2°..±2.2°`), strictly **anchored at the waist or seat pivot** (`pivotRatioY ≈ 0.72`) so seated/leaning figures never float or detach from furniture.
  - **Zero idle wobble on rigid architecture**: walls, window mullions, wooden planks, stone paths, desks, and rigid product silhouettes keep `0` breathing distortion; motion acts only on living subjects and organic/air elements.
- **Dynamic framing for scenes `> 10 s`**:
  - Any continuous scene exceeding **`10 s`** MUST break static monotony via **camera punch-ins / gentle reframes** (e.g., `1.00× → 1.12×` push-in or focal pan) AND **story-driven cutaway inserts** (e.g., hands sketching, stitching/sole closeup, steaming vessel, or courtyard leaves).
- **Minimum 2 independent motion layers & `Ma` stillness**:
  - Every shot executes `>= 2` active non-camera, non-subtitle motion layers (`1+` environment + `1+` character/prop).
  - Easing uses soft ease-in-out (`eio`) and gentle exponential settle (`eo`). Before an emotional turn or product reveal, hold narration for `0.6–1.0 s` (`Ma`) while `L1` clouds/wind, `L3` breathing/blinks, and `L5` dust motes stay alive.

## 6. Camera grammar

Designed specifically for **9:16 (`1080×1920`)** vertical storytelling films:

| Move | What it expresses | Can serve |
| :--- | :--- | :--- |
| Slow vertical crane tilt (sky → meadow → deck) | arriving in a gentle human world | opening hook; grounding scale |
| Horizontal meadow tracking across multiplane depth | steady quiet journey / endurance | morning run; craft steps; passage of time |
| Sunlit insert close-up with dappled light shift | quiet reverence for a made object | stitching, foam grain, shoe resting on porch |
| Dappled canopy rack-pull / branch wipe | moving from memory into present | scene pivot; entering the product moment |
| Locked low veranda wide with wind gust | calm confidence before action | climax reveal; final product packshot |
| Dusk/golden colour-model shift on locked view | transformation from fatigue to ease | before/after wear; sunset recovery |

Framing rules: focal subject stays inside `22–72% Y` (`12%` right UI margin kept clear for vertical platform controls). Transitions: soft dappled leaf wipes, directional sunlit cross-pans, or quiet cuts on musical phrase boundaries (`DIRECTOR.md §6–7`); no digital glitch or neon flash cuts.

## 7. Sound palette

- **Music (acoustic warmth, never synth-pop/EDM)**:
  - Lead: felt upright piano (`core/audio/sampler.py`), fingerpicked nylon/steel acoustic guitar (`core/audio/pluck.py`), concert flute or oboe motif, soft warm string ensemble swells in climax beats (or licensed acoustic piano/strings/guitar beds under CC0/CC BY).
  - Harmony: warm major 7ths, sus2/add9 chords, gentle waltz (`3/4`) or breathing `4/4` (`76–96 BPM`), natural dynamic swells rather than compression pumping.
- **Foley made from nature & wood (`core/audio/sfx.py`)**:
  - Soft summer breeze through grass, distant morning birdsong / soft cicada bed, warm creak of cedar porch boards, crisp soft fabric/shoe placement tap, gentle wind chime shimmer at climax.
- **Silence & mix**:
  - At least two intentional `0.6–0.9 s` silences (clean room tone / faint wind or pure `Ma`) before emotional turns.
  - Narration mixed ~10–12 dB above ducked acoustic bed, normalized to `-14 LUFS`.

## 8. Native moves

- **Sunlit Cloud Parallax.** Towering gouache cumulus banks drift smoothly while cloud shadows cross distant green hills. *Fits content like:* an early-morning departure; timeless heritage; escaping city noise.
- **Wind-Swept Meadow Hold (`Ma`).** Narration pauses for 0.8 s while grass ripples and dandelion seeds drift past a completely still focal object. *Fits content like:* recovery after a long run; letting a tactile benefit sink in; quiet stillness.
- **Dappled Canopy Reveal.** Upper tree branches part or sway across golden sunbeams to uncover the hero product resting on sun-warmed wood. *Fits content like:* sustainable craft stories; hidden comfort tech explained warmly; first-light unboxing.
- **Colour-Model Shift (Morning Mist → Golden Hour).** The exact framing shifts from cool dewy dawn into warm amber sunset as fatigue turns into relief. *Fits content like:* all-day wear transformation; before/after cushioning relief; endurance arcs.
- **Warm-Ink Two-Tone Product Translation.** Real athletic or lifestyle hardware is drawn in clean cel planes with `#3D2B1F` outlines and golden rim light so engineering feels handcrafted. *Fits content like:* footwear cushioning storytelling; everyday carry gear; artisanal packaging.

## 9. Pitfalls of the medium

- **Sawed-off waist crops or mismatched interior parallax (`§1.5`)**: copying a cropped upper torso from a table scene or placing `L2` room, `L3` characters, and `L4` table occluders at different parallax speeds causes floating torsos and sliding elbows during pan/zoom. *Fix:* generate seated figures with `150–200 px` of complete lower torso/hips/thighs below the lap line, lock `L2`/`L3`/`L4` occluder to `1.00×` (`L1` exterior `0.22×`), and render pure despilled extended cutouts instead of splicing shifted original upper frames onto extended plates.
- **Purple `#FF00FF` chroma halos or skipping independent visual QA (`§1.6`)**: dark `#3D2B1F` outlines anti-aliased against `#FF00FF` leave purple fringes on bright walls or light tabletops. *Fix:* run stronger dark-ink despill pulling `4–6 px` border dark rim pixels directly toward `#3D2B1F`, and enforce Gate A (cutouts/occluders) + Gate B (composite stills) with `opuscar-visual-reviewer`.
- **Using `#00FF00` green screen on olive, sage, foliage, or bright neon-lime details**: erodes clothing and leaves harsh green rim spill. *Fix:* always use `#FF00FF` magenta (or a non-colliding key hue) + perimeter border flood-fill.
- **FFT phase alignment drift on uniform solid patch backgrounds**: phase correlation fails when `512×512` head crops sit on flat cream/chroma fills, causing subtle eye/nose doubling or chin streaks. *Fix:* align face patches via foreground L1 error over a local face-anchor ring excluding background fill, and keep tight interior ROI masks.
- **Driving character lip-sync during off-screen narrator VO**: breaks realism immediately. *Fix:* lock mouth state strictly to `idle` (`closed`) during narrator VO cues; drive `8 fps` (`0.125 s`) `closed` / `half` / `wide` patches only on character dialogue lines.
- **Holding one shot past `10 s` or baking a flat 1-image scene (`§1.1`, `§1.3`)**: reads like a dead slideshow. *Fix:* enforce `L1`–`L5` separation with Window Alpha on `L2`, keep `>= 2` non-camera/non-subtitle motion layers active, and pair punch-ins/reframes with story cutaways on scenes `> 10 s`.
- **Pure `#000000` ink lines or flat gradient cloud blobs**: makes frames look harsh or synthetic. *Fix:* use `#3D2B1F` rounded strokes and stacked gouache cloud puffs (`#FFFDF5` / `#F4E6CE` / `#8AA8CC`).
- **Leaving 80s CRT scanlines active, stepping camera at 12 fps, or probing missing `./assets/*.png`**: destroys pastoral daylight clarity, causes vertical `9:16` judder, or triggers `404` aborts in `still.mjs`. *Fix:* zero CRT scanlines, `24 fps` camera/world motion, and load hybrid plates only via `?hybrid=1` or build-verified manifests.

## 10. Engine

- Primary reference sandbox & hybrid compositor: [`demo/pastoral_engine.js`](demo/pastoral_engine.js) (`renderPastoralScene(ctx, W, H, t, opts)` supporting `mode: 'pastoral' | 'base'` and optional `?hybrid=1` plate compositing).
- Reusable 5-layer Limited Animation primitives: [`demo/limited_anim_engine.js`](demo/limited_anim_engine.js) (`twos`, `threes`, `getMouthState`, `isBlinking`, `computeCameraTransform`, `applyCameraCtx`, `drawMultiplaneLayer`, `drawLimitedCharacter`, `drawAnimatedProp`, `drawGouacheCloud`, `drawPaperGrain12fps`, `drawSunShaftsScreen`).
- Upstream Lemo-Opuscar references: [`../cel-anime-80s/STYLE.md`](../cel-anime-80s/STYLE.md) (two-tone cel shading & stepped 12 fps cadence) and [`../watercolor/STYLE.md`](../watercolor/STYLE.md) (warm paper finish & wind-swaying botanical math).

## 11. Variation space

For every new ad or film, the director adapts structure, palette accent, camera path, and opening/ending within the rules above:

- **Three structures**: (1) *Weary Journey → Quiet Porch Rest → Step Into Motion*; (2) *Invisible Craft Memory → Nature Metaphor → Product Reveal*; (3) *Dawn-to-Dusk Single Bench Time-Lapse → Why One Small Cushion Changed Everything*.
- **Three openings**: (1) Crane down from towering morning cumulus clouds to dusty sneakers beside a cedar porch; (2) Macro view of grass blades parting in golden light around a worn sole footprint; (3) Rain-mist morning misting a quiet doorstep before warm sunlight breaks across the shoe.
- **Three endings**: (1) Quiet locked veranda shot as footsteps walk out of frame and only the swaying grass and soft wind remain; (2) Golden-hour hero close-up resting beside warm wooden steps as floating seeds cross the sunset; (3) Soft fade into sunlit cream horizon above the hill crest with the single product truth line.

## 12. Consistency checks (Shot Layer Declaration & Visual Review Gate)

Every shot planned in `TREATMENT.md` MUST include a filled copy of the block below **before** writing scene code or generating hybrid assets. Any shot missing `L1–L5` separation, `< 2` non-camera/non-subtitle motion layers, missing punch-in/cutaway plans on scenes `> 10 s`, or missing Gate A / Gate B visual review sign-off fails review.

```markdown
### Shot S0X — <Short Shot Title> (`<start_s>–<end_s> s`, duration `<dur> s`)
- **Framing & Dynamic Plan:** `<9:16 framing, focal Y band 22–72%, top-left 0–8% clear>` · **Camera Move:** `<e.g., 1.00× → 1.12× slow punch-in + subtle horizontal parallax>` · **>10 s Cutaway / Reframe Plan:** `<Required if duration > 10 s: e.g., punch-in at +4.5 s, cutaway insert S0Xb (hands/shoe macro) at +7.5 s, or N/A if <= 10 s>`
- **Narration & Lip-Sync State:** `<Narrator VO → L3 mouth locked idle (closed) | Character dialogue → 8 fps audio-driven closed/half/wide>`
- **Prompt Compliance:** All generated assets use studio-neutral `Pastoral Cel Anime — Limited Animation` phrasing + negative clause `no text, no letters, no logo, no watermark, no UI, no stamp, no border`.

| Layer | Asset / Procedural Source | Cadence | Independent Motion Driver (non-camera, non-subtitle) | Alpha / Key / Pivot / Parallax Spec |
| :--- | :--- | :--- | :--- | :--- |
| **`L1` Exterior Sky/World** | `l1_exterior.png` / procedural sky + meadow | `24 fps` | Cumulus cloud drift (`0.22×`), wind grass wave (`sin(x*0.025 + t*2.2)`), water glint | Base opaque plate visible through `L2` Window Alpha; parallax `0.22×` (`0.15×–0.35×`) |
| **`L2` Clean Room / BG** | `l2_room_bg.png` (clean room, NO characters) | `24 fps` parallax | Stationary rigid architecture (`0` breathing); parallax **`1.00×`** (locked to `L3` & `L4` occluder; `0.85×` only for detached outdoor BG) | True transparent Window/Door Alpha cutout revealing `L1` |
| **`L3` Separated Character + Face Patches** | `l3_char_<id>.png` + `512×512` `face_*.png` | `12 fps` body / `8 fps` face (`0.125 s`) | Torso breathing (`scaleY = 1 + 0.007*sin(t*2.2)`), nod/lean (`±1.5°`), blink every `3.6 s`, VO-locked mouth | Complete lower torso/hips/thighs `150–200 px` past table edge; `#FF00FF` border flood-fill + `#3D2B1F` dark-ink despill; `1.00×` parallax; seat/waist pivot `(px, py)`; feathered face patch `(fx, fy)` |
| **`L4` Foreground Furniture Occluder / Props** | `l4_fg_<occluder>.png` / procedural branch/desk | `24 fps` parallax / `12 fps` prop | Rigid table occluder (`1.00×` locked to `L2`/`L3`, forearms on top / laps behind) OR detached canopy sway / steam wisp (`12 fps`, `1.15×–1.30×`) | Transparent alpha / `#FF00FF` + `#3D2B1F` despill; clear of top-left logo band |
| **`L5` Atmosphere + Grain** | Procedural sunbeams, dust motes, paper tooth | `24 fps` light / `12 fps` grain | Diagonal sunbeam shimmer + drifting pollen/dust motes (`24 fps`); paper grain step (`12 fps`) | Additive warm sunlight (`rgba(255,245,210,0.14)`), Canvas/HTML `overlay.js` only |

- **Static-Hold Gate (`§1.3`):** Verified **>= 2** active non-camera, non-subtitle motion layers (`1+` environment: `<e.g., L1 clouds/wind + L5 motes>` + `1+` character/prop: `<e.g., L3 breathing/blink + L4 steam/branch>`).
- **Visual Review Gate (`§1.6`):** Gate A (cutouts/occluders) AND Gate B (composite stills) audited by `opuscar-visual-reviewer` → `VERDICT: PASS` logged before final video render.
```

---

How our reference demo is built (engine, A/B comparison, optional hybrid plates): [DEMO.md](DEMO.md), [CHANGES.md](CHANGES.md), and [HYBRID_GUIDE.md](HYBRID_GUIDE.md). Read DEMO.md after your treatment exists.
