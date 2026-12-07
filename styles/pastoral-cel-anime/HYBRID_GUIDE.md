# Hybrid Workflow Guide (`image-generation` + `Pastoral Cel Anime — Limited Animation`)

`pastoral-cel-anime` (**`Pastoral Cel Anime — Limited Animation`**) supports **two compositing modes** across [`demo/pastoral_engine.js`](demo/pastoral_engine.js) and [`demo/limited_anim_engine.js`](demo/limited_anim_engine.js):

1. **Pure-Code Mode (default):** Procedurally draws sculpted gouache cumulus clouds, hazy slate-teal ridges, travelling wind-wave grass tufts, dappled overhead foliage canopies, weathered cedar planks, golden sunlight shafts, drifting seeds (`24 fps`), warm-ink two-tone cels (`12 fps`), and `12 fps` stepped paper grain in pure Canvas2D — zero external image dependencies.
2. **Hybrid `✦` 5-Layer Multiplane Mode (`?hybrid=1` or build-verified manifest):** Supplies separated painted plates (`L1`..`L4`) and localized `512×512` expression patches inside `<film_dir>/assets/`, cleaned via Window Alpha, `#FF00FF` perimeter border flood-fill, and `#3D2B1F` dark-ink despill, then composited on a 2.5D multiplane stage at triple cadence (`24 / 12 / 8 fps`) with seat-pivot breathing, `12 fps` paper grain, sunbeams, Canvas/HTML overlays, brand logo, and 3-state karaoke subtitles (`./.runtime/overlay.js`).

> **Hard Rules (`STYLE.md §1`):**
> 1. **No Flat Single-Plate Scenes:** Never bake exterior sky, room/furniture, and characters into 1 flat image per scene.
> 2. **Zero Baked Text/Logos in Image Prompts:** Always append `no text, no letters, no logo, no watermark, no UI, no stamp, no border`. All cards, tags, logos, and subtitles render strictly via Canvas/HTML.
> 3. **No Static Hold Shots:** Every shot MUST run `>= 2` independent motion layers (`1+` environment + `1+` character/prop), excluding camera pan/zoom and subtitles.
> 4. **Copyright Red Line:** Refer to the style strictly as **`Pastoral Cel Anime — Limited Animation`**; never mention any copyrighted studio, film, or character.
> 5. **Complete Seated Anatomy & Unified Interior Parallax:** Seated or partially occluded characters MUST include complete lower torso, hips, and thighs extending **`150–200 px`** past any table or chair edge (zero sawed-off waist crops). Lock `L2` room + `L3` characters + `L4` table/furniture occluder to **`1.00×` parallax** (`L1` exterior `0.22×`) so forearms rest above while hips/laps tuck cleanly behind `L4`.
> 6. **Mandatory 2-Stage Independent Visual Review Gate (`opuscar-visual-reviewer`):** Audit cutouts/occluders (Gate A) AND rendered composite stills (Gate B) with a read-only visual reviewer subagent and require **`VERDICT: PASS`** before final video rendering.

---

## 5-Layer Multiplane Architecture (`L1..L5`) & `<film_dir>/assets/` Layout

Stage separated plates in `<film_dir>/assets/` according to the 5 depth planes below (the sandbox also retains backward-compatible fallback names `bg_sky.png`, `bg_mid.png`, and `hero_prop.png`):

| Layer | File Convention (`<film_dir>/assets/`) | Cadence & Parallax | Separation & Composition Requirements |
| :--- | :--- | :--- | :--- |
| **`L1` Exterior Sky/World** | `l1_exterior.png` *(or `bg_sky.png`)* | `24 fps` · **`0.22×` parallax** *(range `0.15×–0.35×`)* | Clear sunlit azure sky, warm cream gouache cumulus clouds, distant ridges, shimmering water, or meadow outside windows. Keep top-left (`0–12% Y`) clean and light for dark-ink branding. |
| **`L2` Clean Room / Midground BG** | `l2_room_bg.png` *(or `bg_mid.png`)* | `24 fps` · **`1.00×` interior parallax**, rigid (`0` breathing) | Clean architectural interior (workshop, studio, porch frame) **strictly free of baked characters**. Windows/doorways MUST hold clean transparent **Window Alpha** revealing `L1` (`0.22×`). *(Use `0.85×` only for detached outdoor midgrounds with no shared furniture occlusion.)* |
| **`L3` Separated Characters + Face Patches** | `l3_char_<id>.png` + `face_patches/` (`blink`, `talk_half`, `talk_open`) | `12 fps` body · `8 fps` (`0.125 s`) face · **`1.00×` interior parallax** | Isolated alpha figure with **complete lower torso, hips, and thighs extending `150–200 px` below table/chair lines**. Forearms/hands stay above tabletop; laps tuck behind `L4`. Breathing (`scaleY = 1 + 0.006..0.008 * sin(t * 2.2)`) and lean (`±1.2°..±2.2°`) anchor at waist/seat pivot (`pivotRatioY ≈ 0.72`). Mouth stays locked **`idle` (`closed`) during narrator VO**. |
| **`L4` Foreground Furniture Occluder / Props** | `l4_fg_occluder.png` / `l4_fg_<prop>.png` *(or `hero_prop.png`)* | **`1.00×` parallax** *(furniture occluder)* · `1.15×–1.30×` *(detached lens foliage)* · `12 fps` prop accent | Table/furniture occluder locked at **`1.00×`** with `L2` and `L3` so seated hips/laps vanish behind the tabletop edge while forearms remain crisp above. Only unattached overhanging leaves/curtains use `1.15×–1.30×`. |
| **`L5` Atmosphere + Paper Grain** | Procedural Canvas/HTML (`limited_anim_engine.js`, `./.runtime/overlay.js`) | `24 fps` rays/motes · `12 fps` grain | Diagonal sunlit beams, floating dust motes/pollen (`24 fps`), `12 fps` cold-press paper tooth, Canvas/HTML tags, brand logo, and 3-state karaoke subtitles. |

> **Important (`still.mjs` `404` gate):** Never speculatively request `./assets/*.png` when files are absent on disk — `core/render/still.mjs` and `video.mjs` abort on any HTTP `404`. Gate loading behind `?hybrid=1` or a build-verified manifest.

---

## Unified Interior Parallax (`1.00×`), Exterior (`0.22×`) & Seated Anatomy

The most common compositing failure in table/desk character shots is **sawing off characters at the waist** while placing `L2` room (`0.85×–0.95×`), `L3` characters (`1.00×`), and `L4` table edges (`1.08×–1.20×`) on mismatched parallax planes. Any camera zoom or pan makes elbows slide across wood and exposes severed waist seams.

Enforce this exact stack for interior scenes:
1. **Lock interior planes at `1.00×`, keep exterior at `0.22×`:**
   - `L1` exterior world uses `applyCameraCtx(ctx, W, H, cam, 0.22)`.
   - `L2` clean room, `L3` characters, tabletop props, and `L4` furniture occluders all share **`applyCameraCtx(ctx, W, H, cam, 1.0)`**.
2. **Generate `150–200 px` extended lower anatomy & output pure extended cutouts:**
   - Generate or extend seated characters so lower jacket hems, hips, trousers, and thighs continue `150–200 px` below the tabletop/seat line.
   - Do **NOT** splice shifted original upper-body frames on top of newly extended lower-body generations (a `2–4 px` alignment offset causes double outlines and pink fringe); run chroma removal + despill directly on the pure extended cutout.
3. **Render draw order (back to front):**
   `L1` Exterior (`0.22×`) → `L2` Clean Room with Window Alpha (`1.00×`) → `L3` Full-Anatomy Characters (`1.00×`) → `L4` Table/Furniture Occluder hiding laps/hips (`1.00×`) → Foreground Forearms/Hands & Tabletop Props (`1.00×`) → `L5` Sunbeams, Motes & `12 fps` Grain.

---

## Smart `#FF00FF` Chroma-Key Extraction + Border Flood-Fill + `#3D2B1F` Despill

1. **Use `#FF00FF` Magenta (Never `#00FF00` Green on Olive/Sage/Lime Palettes):**
   - Olive jackets, sage foliage, and bright neon-lime/green footwear or packaging accents collide directly with `#00FF00` green screen, eroding edges and casting green spill. Use a flat uniform **`#FF00FF` magenta** key backdrop (or another non-colliding chroma color) with zero floor shadow baked onto the key.
2. **Perimeter Border Flood-Fill (Zero Blind Global Keying):**
   - Start BFS/DFS chroma flood-fill **strictly from perimeter image edges** (`x=0`, `x=W-1`, `y=0`, `y=H-1`) using Euclidean `ΔRGB` tolerance (`~45–65`). Enclosed interior whites, specular shoe highlights, eye whites, and garment details stay 100% intact. (For true enclosed coat-tail/arm gaps that should become transparent, clean those explicit enclosed regions separately.)
3. **Stronger Dark-Ink Despill toward `#3D2B1F` (`4–6 px` Rim Band):**
   - Anti-aliased `#3D2B1F` ink strokes over `#FF00FF` create dark purple edge fringes (**purple halo**) on light walls or wood tabletops. Standard luminance-preserving despill alone misses dark outlines.
   - Across the **`4–6 px` edge zone** adjacent to keyed background pixels, suppress `min(R, B) > G` magenta excess AND blend dark rim pixels toward warm espresso **`#3D2B1F` (`rgb(61, 43, 31)`)** weighted by edge proximity and residual magenta bias (clamping `B <= G * 0.90` on neutral rim pixels).

---

## Mandatory 2-Stage Independent Visual Review Gate (`opuscar-visual-reviewer`)

Before rendering any Hybrid `✦` film, run read-only `opuscar-visual-reviewer` at **two hard gates**:

1. **Gate A — Cutouts, Occluders & Alpha Plates:** Inspect every `l2_room_bg.png`, `l3_char_*.png`, `l4_fg_occluder.png`, prop cutout, and `face_patches/` sheet (rendered over a subtle neutral test backdrop to reveal fringe/holes) prior to scene composition.
2. **Gate B — Composite Stills & Motion Strips:** Render representative `still.mjs` frames (shot start/mid/end, camera pan/zoom bounds, active `blink`, active `talk_open`, contact sheet, and `8 fps` motion strip) and audit the composed output.

**6 Mandatory Audit Criteria:**
1. **Complete anatomy:** Seated/occluded figures show `150–200 px` of lower torso/hips/thighs beyond furniture edges; zero sawed-off waist crops.
2. **Cut & edge integrity:** Smooth silhouette contours; intact fingers, ears, hair tips, and prop edges; zero accidental holes inside eyes or highlights.
3. **Furniture occlusion & parallax lock:** Forearms rest cleanly above tabletop edges; laps/hips tuck behind `L4`; `L2`/`L3`/`L4` occluder hold `1.00×` lock across pan/zoom (`L1` at `0.22×`).
4. **Chroma spill & `#3D2B1F` ink despill:** Zero `#FF00FF` fringe and zero purple halo around `#3D2B1F` outlines.
5. **Background cleanliness:** Zero erased character ghosts, smudges, or baked UI/watermarks in `L1`/`L2`; clean Window Alpha panes.
6. **Patch alignment, seams & lip-sync lock:** Zero rectangular boxes, nose/chin doubling, or color mismatch on `512×512` patches; character mouths strictly closed during narrator VO.

> **Hard Gate:** Final `video.mjs` / `build.sh` rendering is permitted **only after `VERDICT: PASS`**.

---

## Pixel-Locked `512×512` Head-Crop Variants + Foreground Alignment

Never regenerate full-body images per blink or mouth shape (full-body re-generation shifts hair, collars, and folds).

1. **Lock the Master Crop (`l3_char_<id>.png`):** Slice an exact **`512×512`** fixed bounding box `[bx0, by0, bx1, by1]` around the head on the clean despilled master character cutout and record `crop_box` + `char_size` in a shot manifest JSON.
2. **Generate 3 Tight In-Place Expression Variants** matching the master `512×512` crop geometry (unchanged hair silhouette, collar, ear position, lighting, and `#3D2B1F` strokes):
   - `face_blink.png` — eyes gently closed, mouth relaxed closed.
   - `face_talk_half.png` — eyes open, mouth half-open.
   - `face_talk_open.png` — eyes open, mouth wide-open vowel shape.
3. **Foreground L1 Face-Ring Alignment & Tight Feathered Compositing:**
   - Align generated variants back to the idle head crop by minimizing **L1 color error exclusively over non-background foreground pixels** in an outer face-anchor ring (hairline/temple/ear contour) — never use FFT phase correlation over uniform cream/magenta backgrounds, which drifts by several pixels.
   - Composite only tight localized `eyes` and `mouth` interior ROIs with an **`8–14 px` feathered alpha mask** at **`8 fps` (`0.125 s`)**: natural blinks every **`3.2–4.5 s`** and RMS-thresholded lip-sync driven strictly by character dialogue (locked `idle` during narrator VO).

---

## Copyright-Safe Prompt Templates (`L1`–`L4`, Negative Clause Mandatory)

### 1. `L1` — Exterior Sky & World (`l1_exterior.png` / `bg_sky.png`)
```text
Vertical 9:16 Pastoral Cel Anime — Limited Animation exterior background painting, traditional gouache and watercolor texture on cold-press paper. Luminous clear azure summer sky fading to warm cream horizon glow, towering sculpted cream-white cumulus clouds with cool periwinkle-lavender shadow undersides, distant misty slate-teal ridges, and sunlit green meadow slopes. Keep the upper-left sky corner bright, calm, and open without heavy dark branches. Warm nostalgic morning sunlight, painterly brush texture, no characters, no foreground room, no text, no letters, no logo, no watermark, no UI, no stamp, no border.
```

### 2. `L2` — Clean Interior Room with Window Key (`l2_room_bg.png`)
```text
Vertical 9:16 Pastoral Cel Anime — Limited Animation clean interior workshop or sunlit veranda architecture plate, hand-painted gouache background art. Warm cedar wood desk, timber beams, and quiet room details with soft morning dappled shadows. CRITICAL: The room is completely empty of any people or characters. The large window opening shows a completely flat solid #FF00FF pure magenta key color inside the glass frame for clean alpha window cutout, with clean crisp #3D2B1F espresso-brown window mullions. Painterly gouache texture, warm daylight harmony, no characters, no shoes, no text, no letters, no logo, no watermark, no UI, no stamp, no border.
```

### 3. `L3` — Isolated Character with Complete Lower Anatomy (`l3_char_<id>.png`)
```text
Isolated single character in Pastoral Cel Anime — Limited Animation style, standing or seated pose showing complete upper and lower torso, hips, and thighs extending generously (150-200 px) below the hip/lap line with ZERO cropped or sawed-off waist edges, centered cleanly on a completely flat uniform #FF00FF pure magenta chroma-key background (zero shadows or cast reflections on the magenta backdrop). Flat two-tone cel shading with crisp warm cream sunlight rim highlight from upper-right, soft warm-plum cel shadow, warm espresso-brown #3D2B1F hand-drawn ink outlines (never pure black), wearing olive-sage jacket and warm natural trousers. Calm relaxed neutral expression with eyes open and mouth closed (idle state). No furniture, no room background, no floor, no text, no letters, no logo, no watermark, no UI, no stamp, no border.
```

### 4. `L3` — Pixel-Locked `512×512` Face Variant (`face_blink.png` / `face_talk_half.png` / `face_talk_open.png`)
```text
Exact pixel-locked 512x512 tight head-crop edit of the reference Pastoral Cel Anime — Limited Animation character portrait. Preserve identical hair outline, ear position, lighting, skin tone, warm #3D2B1F espresso-brown ink strokes, collar, and background pixels with zero geometry shift. Change ONLY the facial expression to [eyes gently closed in a natural blink with relaxed closed mouth | eyes open and mouth half-open mid-speech | eyes open and mouth wide-open speaking vowel], maintaining consistent upper-right sunlit cel shading. No text, no letters, no logo, no watermark, no UI, no stamp, no border.
```

### 5. `L4` — Foreground Furniture Occluder / Hero Prop (`l4_fg_occluder.png` / `l4_fg_prop.png`)
```text
Isolated foreground running sneaker, craft prop, or clean cedar table-edge furniture occluder in Pastoral Cel Anime — Limited Animation style, resting cleanly on a completely flat uniform #FF00FF pure magenta chroma-key background (or true transparent background) with zero cast floor shadow. Flat two-tone cel shading with crisp warm cream sunlight rim highlight on the upper edge, warm espresso-brown #3D2B1F hand-drawn outlines (not pure black), preserving crisp terracotta-coral and warm cream accents without color shift. For furniture occluders, keep the upper tabletop silhouette clean and crisp so resting forearms remain visible above while seated laps/hips tuck cleanly behind at unified 1.00x interior parallax. No room, no floor, no stray character torso, no text, no letters, no logo, no watermark, no UI, no stamp, no border.
```
