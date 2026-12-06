# Pastoral Cel Anime — Style Prompt

Based on 80s Cel Anime (`cel-anime-80s`) from Lemo-Opuscar.
Default size: 1080×1920.

> Sunlit hand-painted cel animation built for warm, story-first vertical films: soft gouache cumulus skies and rolling meadows layered behind hard-edged two-tone cels with warm espresso-brown outlines, stepped at 12 fps over smooth 24 fps multiplane parallax and dappled daylight.
> References (grammar only): classic Japanese pastoral theatrical animation and nostalgic countryside picture-book backgrounds (gouache cloud volume, sunlit foliage canopies, weathered timber, wind-swept grass, quiet emotional holds). Borrow the visual grammar and pacing of warmth, never any existing studio's characters, creatures, names, logos, or iconic shots.

## 1. Essence, and what it is not

Four sunlit layers whose tactile contrast makes a frame feel hand-crafted in one glance:

1. **Painted gouache background**: luminous gradient sky, sculpted cumulus clouds with warm cream tops and periwinkle-lavender shadow bellies, distant hazy blue-green mountain ridges, and soft meadow slopes sliding smoothly on multiplane depth.
2. **Living nature midground**: layered grassy hills with wind-rippled blades, scattered wildflowers, and framing tree canopies casting dappled golden-hour shadows across timber or earth.
3. **Warm-ink cel foreground**: flat two-tone cel shapes (lit fill + hard-edged cel shadow + crisp warm sunlight rim) drawn with **warm espresso-brown outlines (`#3D2B1F`)**, never pure black, animated on twos (`12 fps`).
4. **Atmosphere & optional hybrid plates**: diagonal golden sunbeams, slow-drifting dandelion seeds / dust motes, and a gentle cold-press paper grain (~6% subtle tooth). Optionally supports Hybrid `✦` painted plates (`bg_sky.png`, `bg_mid.png`, `hero_prop.png`) composited cleanly under procedural wind, pollen, lighting, and cel overlays.

**What it is not:**
- **Not `cel-anime-80s`**: no CRT scanlines, no phosphor glow, no VHS tracking noise, no magenta/cyan neon cyberpunk nights, no heavy chrome retro-pop titles.
- **Not flat vector clip-art**: clouds have sculpted painterly volume and layered shadow undersides; timber, leaves, and cels carry directional sunlight and warm organic ink edges.
- **Not cold 3D product plastic**: even when showcasing an engineered object (like a running shoe or bottle), it is translated into flat two-tone cel planes with warm specular rim highlights so it belongs inside the painted world.
- **Copyright red lines (non-negotiable)**: never mention any existing anime studio name inside a film or credits, and never reproduce signature mascots, spirits, flying machines, or copyrighted motifs.

## 2. Materials & rendering

- **Layer 1 — Sky & Cumulus Gouache Plate (24 fps)**:
  - Vertical sunlit azure wash (`#3B82C4` zenith → `#6EB0E0` mid → `#CBE8F8` horizon glow → `#FFF8E7` horizon haze).
  - Towering cumulus clouds constructed from grouped soft-edge overlapping puffs with three clear value planes: bright warm cream top (`#FFFDF5`), mid cream (`#F4E6CE`), and cool lavender-periwinkle belly shadow (`#8AA8CC`), moving at `0.15×` camera speed.
- **Layer 2 — Distant Ridges & Botanical Midground (24 fps)**:
  - Atmospheric aerial perspective: far mountain silhouettes tinted cool slate-teal (`#6A99A8` → `#8CB3B8`) with drifting cloud shadows (`rgba(72, 108, 128, 0.18)`).
  - Multi-depth hills (`#35612D` deep shade, `#4E823D` rich sage, `#7BB350` sunlit crest) topped with seeded swaying grass tufts driven by a travelling wind wave `sin(x * 0.025 + t * 2.2) + 0.45 * sin(x * 0.06 - t * 3.6)`.
  - Foreground framing canopy (upper-right or edge branches) painted with clustered foliage masses (`#2B542E`, `#4C7F3F`, `#97C25E`) leaving warm golden openings (`dappled light`) away from the top-left logo band.
- **Layer 3 — Hero Cel Layer (`12 fps` on twos)**:
  - Props, architectural resting surfaces (sun-warmed cedar planks, stone steps, wooden bench), and foreground figures use flat local colours + one **hard-edged cast/form shadow shape** tinted cool-warm umber/plum (`multiply` feel, never grey dirt) + a thin warm sunlight rim highlight (`#FFF5D6`, `2–3 px`).
  - **Outlines**: `#3D2B1F` (warm dark espresso) or darkened pigment hue (`2.5–3.5 px` at `1080×1920`, rounded caps/joins). Pure `#000000` ink is forbidden.
  - **12 fps stepping (`Math.floor(t * 12) / 12`)**: micro-settle, fabric/ribbon flutter, shoe laces/wind ribbon, blinking, and expression shifts step at 12 fps while wind motes, sunbeams, and camera drift smoothly at 24 fps.
- **Layer 4 — Light, Particles & Paper Grain**:
  - Diagonal golden sunlight shafts (`rgba(255, 245, 210, 0.10–0.18)`), drifting sunlit dust motes / dandelion seeds (`24 fps`), and a faint paper tooth vignette (never heavy dark vignetting).
- **Optional Hybrid `✦` Mode (`?hybrid=1` or asset presence verified at build time)**:
  - If separated painted plates (`bg_sky.png`, `bg_mid.png`, `hero_prop.png`) are staged in `<film>/assets/`, the engine composites them into Layers 1–3 with multiplane parallax, then paints live procedural grass sway, light shafts, wind motes, subtitles, and brand logo cleanly on top.

## 3. Colour logic

- **Daylight warmth first**: light comes from `#FFF8E7` (sunlit cream paper), shadows lean into cool periwinkle (`#6E85A8`) or deep botanical pine (`#2B542E`) rather than muddy grey or charcoal black.
- **Palette ceiling**: 3 atmospheric zones (sky azure, botanical greens, sunlit earth/wood `#C98E5B → #8E5631`), **one warm dark ink (`#3D2B1F`)**, and **one reserved product accent** (e.g., Vermilion Coral `#E45735` or Electric Volt) held strictly for the hero story beat and product reveal.
- **Contrast-aware subtitle & logo zones**: keep the top-left (`0–8% Y`) clear sky or pale cloud/light margin for dark-ink branding, and rely on a subtle sunlit translucent pill (`overlay.js` `light` / `mixed` preset) in the bottom band (`74–88% Y`) so dark meadow grass never fights subtitle readability.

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
  - **Editorial / Chapter Titles**: `Lora` (SemiBold / Italic) or `Be Vietnam Pro` ExtraBold for crisp editorial display headers.
  - **Micro Labels / Annotations**: `Be Vietnam Pro` Medium (`22–28 px`, wide tracking) inside cream paper tags (`#FFFDF5`, thin `#3D2B1F` border).
- **Subtitles (`studio/overlay.js` 3-state karaoke)**:
  - Positioned in the `9:16` lower safe zone (`bottom: 13%`, `74–88% Y`), max 2 lines, max 7 words per cue, passing WCAG AA (`>= 4.5:1`) via `prepare_film.py --strict-contrast`.
  - Hold each spoken line `>= max(1.8 s, speech + 0.6 s)` when unhurried; never collide with the hero prop or wood deck centerline.
- **Brand Logo Safe Zone**:
  - Top-left (`margin_x: 36`, `margin_y: 36`, `height_px: 84`), auto-selecting a dark-ink logo variant on daylight palettes (`background_tone: "light"`). Editorial title cards sit below `y >= 150 px` or right-aligned so `0–8% Y` top-left stays clean.

## 5. Motion quality

- **Dual-cadence separation**: camera tracking, drifting clouds, swaying grass waves, sunbeams, and floating seeds run smoothly on **ones (`24 fps`)**; foreground cel poses, fabric ribbons, shoe bounce/settle, and character blinks step on **twos (`12 fps`)**.
- **Wind & gravity feel**: easing uses soft ease-in-out (`eio`) and gentle exponential settle (`eo`); no snappy tech-keynote overshoots or sterile linear pops.
- **Ma (intentional stillness)**: before a story turn or product reveal, hold camera and narration for `0.6–1.0 s` while only wind ripples and sunlight motes continue moving.
- **Zero idle wobble on rigid architecture**: wooden planks, stone paths, and product silhouettes never artificially breathe vertically; wind acts only on organic elements (leaves, grass, ribbons, hair, seeds).

## 6. Camera grammar

Designed specifically for **9:16 (`1080×1920`)** vertical storytelling films:

| Move | What it expresses | Can serve |
| :--- | :--- | :--- |
| Slow vertical crane tilt (sky → meadow → deck) | arriving in a gentle human world | opening hook; grounding scale |
| Horizontal meadow tracking across 3 parallax layers | steady quiet journey / endurance | morning run; craft steps; passage of time |
| Sunlit insert close-up with dappled light shift | quiet reverence for a made object | stitching, foam grain, shoe resting on porch |
| Dappled canopy rack-pull / branch wipe | moving from memory into present | scene pivot; entering the product moment |
| Locked low veranda wide with wind gust | calm confidence before action | climax reveal; final product packshot |
| Dusk/golden colour-model shift on locked view | transformation from fatigue to ease | before/after wear; sunset recovery |

Framing rules: focal subject stays inside `22–72% Y` (`12%` right UI margin kept clear for TikTok/Reels icons). Transitions: soft dappled leaf wipes, directional sunlit cross-pans, or quiet cuts on musical phrase boundaries (`DIRECTOR.md §6–7`); no digital glitch or neon flash cuts.

## 7. Sound palette

- **Music (acoustic warmth, never synth-pop/EDM)**:
  - Lead: felt upright piano (`core/audio/sampler.py`), fingerpicked nylon/steel acoustic guitar (`core/audio/pluck.py`), concert flute or oboe motif, soft warm string ensemble swells in climax beats (or licensed acoustic piano/strings/guitar beds under CC0/CC BY).
  - Harmony: warm major 7ths, sus2/add9 chords, gentle waltz (`3/4`) or breathing `4/4`, natural dynamic swells rather than compression pumping.
- **Foley made from nature & wood (`core/audio/sfx.py`)**:
  - Soft summer breeze through grass, distant morning birdsong / soft cicada bed, warm creak of cedar porch boards, crisp soft fabric/shoe placement tap, gentle wind chime shimmer at climax.
- **Silence & mix**:
  - At least two intentional `0.6–0.9 s` silences (clean room tone / faint wind or pure `Ma`) before emotional turns.
  - Narration mixed ~10–12 dB above ducked acoustic bed, normalized to `-14 LUFS`.

## 8. Native moves

- **Sunlit Cloud Parallax.** Towering gouache cumulus banks drift smoothly while cloud shadows cross distant green hills. *Fits content like:* an early-morning departure; timeless heritage; escaping city noise.
- **Wind-Swept Meadow Hold (`Ma`).** Narration pauses for 0.8 s while grass ripples and dandelion seeds drift past a completely still focal object. *Fits content like:* recovery after a long run; letting a tactile benefit sink in; tea/scent stillness.
- **Dappled Canopy Reveal.** Upper tree branches part or sway across golden sunbeams to uncover the hero product resting on sun-warmed wood. *Fits content like:* sustainable craft stories; hidden comfort tech explained warmly; first-light unboxing.
- **Colour-Model Shift (Morning Mist → Golden Hour).** The exact framing shifts from cool dewy dawn into warm amber sunset as fatigue turns into relief. *Fits content like:* all-day wear transformation; before/after cushioning relief; endurance arcs.
- **Warm-Ink Two-Tone Product Translation.** Real athletic or lifestyle hardware is drawn in clean cel planes with `#3D2B1F` outlines and golden rim light so engineering feels handcrafted. *Fits content like:* footwear cushioning storytelling; everyday carry gear; artisanal packaging.

## 9. Pitfalls of the medium

- **Pure `#000000` ink lines** immediately make a frame look like harsh comic-book vector art. *Fix:* always use `#3D2B1F` (or a darker hue of the surface) with `lineCap = 'round'` and `lineJoin = 'round'`.
- **Flat gradient blobs instead of layered clouds**: single blurred ellipses look like cheap software vectors. *Fix:* stack opaque-to-translucent gouache cloud puffs with distinct sunlit cream crowns and cool lavender-blue lower tiers.
- **Leaving 80s CRT scanlines or dark-neon vignetting active**: destroys the open-air pastoral mood. *Fix:* zero scanlines, zero chromatic aberration, open bright sky edge.
- **Stepping the camera at 12 fps**: causes uncomfortable vertical judder in `9:16`. *Fix:* keep camera parallax, grass wind waves, and motes at full `24 fps`; step only foreground cel motions at `12 fps`.
- **404 crashes in `still.mjs` from probing missing hybrid assets**: Lemo-Opuscar's headless browser gate aborts on any failed HTTP request. *Fix:* never request `./assets/*.png` automatically unless `?hybrid=1` is explicitly passed or a build step verifies the file exists.

## 10. Engine

- Primary reference engine & sandbox: [`demo/pastoral_engine.js`](demo/pastoral_engine.js) (`renderPastoralScene(ctx, W, H, t, opts)` supporting `mode: 'pastoral' | 'base'` and optional `?hybrid=1` plate compositing).
- Upstream Lemo-Opuscar references: [`../cel-anime-80s/STYLE.md`](../cel-anime-80s/STYLE.md) (two-tone cel shading & stepped 12fps cadence) and [`../watercolor/STYLE.md`](../watercolor/STYLE.md) (warm paper finish & wind-swaying botanical math).

## 11. Variation space

For every new ad or film, the director adapts structure, palette accent, camera path, and opening/ending within the rules above:

- **Three structures**: (1) *Weary Journey → Quiet Porch Rest → Step Into Motion*; (2) *Invisible Craft Memory → Nature Metaphor → Product Reveal*; (3) *Dawn-to-Dusk Single Bench Time-Lapse → Why One Small Cushion Changed Everything*.
- **Three openings**: (1) Crane down from towering morning cumulus clouds to dusty sneakers beside a cedar porch; (2) Macro view of grass blades parting in golden light around a worn sole footprint; (3) Rain-mist morning misting a quiet doorstep before warm sunlight breaks across the shoe.
- **Three endings**: (1) Quiet locked veranda shot as footsteps walk out of frame and only the swaying grass and soft wind remain; (2) Golden-hour hero close-up resting beside warm wooden steps as floating seeds cross the sunset; (3) Soft fade into sunlit cream horizon above the hill crest with the single product truth line.

---

How our reference demo is built (engine, A/B comparison, optional hybrid plates): [DEMO.md](DEMO.md), [CHANGES.md](CHANGES.md), and [HYBRID_GUIDE.md](HYBRID_GUIDE.md). Read DEMO.md after your treatment exists.
