# Asset Craft Guide — Creating & Extending Shared Assets (`disaster-cutaway`)

Authoritative agent specification for auditing, generating, extracting, testing, and registering reusable assets inside the **`disaster-cutaway`** Shared Asset Bank (`~/lemo-my-styles/disaster-cutaway/demo/assets/`).

> **Core Principle:** Build every generic human action, tool, vehicle, and rock texture **once**, save it permanently into `~/lemo-my-styles/disaster-cutaway/demo/assets/` + `catalog.json`, and multiply variations in code via **`asset_kit.js`** (fill/outline/neon tinting, selective HSL recoloring, mirroring, scaling, and staggered minimal-motion playback).

---

## 1. Asset Audit Gate (Always Run Before Generating Anything)

When starting a new accident episode from a topic, run this 3-step decision gate before calling `image-generator`:

1. **Read `~/lemo-my-styles/disaster-cutaway/demo/assets/catalog.json` first.**
2. **Check if existing assets + code parameters already cover the shot:**
   - Need multiple divers in different suits? → Reuse `diver_swim` with `targetHue: WETSUIT_HUES.blue | orange | red | green | teal | purple` + staggered `phaseOffset`.
   - Need multiple hikers, cavers, miners, or rescuers? → Reuse `human_walk`, `human_crawl`, `rescuer_stand`, `rescuer_kneel`, `human_drown`, `victim_trapped` with distinct `fillColor`, `outlineColor`, `glowColor`, `reflectiveStripes`, `flipX`, and `phaseOffset`.
   - Need duplicate tools for different people or low-air/danger callouts? → Reuse `oxygen_tank`, `backpack`, `trekking_pole`, `flashlight`, `caving_helmet`, `shovel`, `wheelbarrow`, `stretcher`, `boat_red` with different `targetHue` and/or `outlineColor` + `glowBlur`.
   - **If parameters cover it → DO NOT generate new images.**
3. **Generate ONLY truly missing assets** (a new action like rope climbing/falling, a new biome texture like glacier ice/coal mine, or a new vehicle/tool like rescue helicopter, mine cart, kayak, ice axe). Classify it into **Class A, B, C, or D** below and follow the exact contract.

---

## 2. The 4 Asset Classes & Exact Generation Contracts

### Mandatory Universal Negative Clause (Append to EVERY Prompt)
```text
no text, no letters, no numbers, no labels, no logo, no watermark, no border, no grid lines, no boxes, no drop shadows
```

---

### Class A — Tintable Silhouette Action Masks (`characters/*.png`, `mask: true`)

**Use for:** Any human action where actors are distinguished by **polarity** (black rescuer + white outline / white victim + black outline) or **color-coded neon outlines** (hikers, cavers, climbers, drowning victims, miners, falling/slipping figures).

**Minimal Motion Frame Budget:**
- Static pinned/stance pose (`rescuer_stand`, `victim_trapped`): **`1 frame`**.
- Rhythmic loop (`human_walk`, `human_crawl`, `human_drown`, `human_climb_rope`, `human_dig`, `human_wave_help`, `human_swim_surface`): **`3 frames`** (`pingPong: true`, `4–5.5 fps`).
- Short impact/transition (`human_slip_fall`, `human_pull_rope`): **`2–3 frames`**.

**Prompt Template (Generate Black-on-Green -> Extracted as Pure-White RGBA Mask):**
> *Why solid BLACK `#000000` on `#00FF00` green instead of white?* Pure black on pure chroma-green yields razor-sharp edge contrast with zero bloom/fringe in image generators; `extract_cutouts.py --as-mask` automatically converts the dark shape into a spotless pure-white (`#FFFFFF`) antialiased RGBA mask for infinite Canvas recoloring.

```text
Generate ONE clean 16:9 2D orthographic side-profile SILHOUETTE sprite sheet on a 100% solid flat pure chroma-green (#00FF00) background arranged in <ROWS> horizontal row(s) × <COLS> evenly spaced columns (<TOTAL> completely separated solid-black human silhouettes with generous empty #00FF00 green margin between every figure, zero overlap).

Style of ALL figures:
- 100% SOLID PURE BLACK (#000000) flat crisp anatomical human silhouettes (realistic human proportions: distinct head, neck, fingers/hands, torso, separated legs, identical human height across all frames, NO internal grey shading, NO white lines, NO outline, NO props unless requested).

Frames (left-to-right, top-to-bottom):
- [Row 1, Col 1]: <Action Pose 1 — extreme A, e.g., left hand reaching high on rope, right knee braced>
- [Row 1, Col 2]: <Action Pose 2 — mid transition, body pulling close>
- [Row 1, Col 3]: <Action Pose 3 — extreme B, opposite hand reaching high, opposite knee driving>

100% solid flat uniform #00FF00 chroma-green background ONLY. No ground lines, no rocks, no water, no ropes, no internal shading, no outline, no grid boxes, no shadows, no text, no letters, no numbers, no labels, no logo, no watermark, no border.
```

**Extraction Command:**
- **Grounded actions** (walking, standing, digging, carrying): use `--anchor feet` so feet lock to the ground line across frames with zero vertical hop:
  ```powershell
  c:\PersonalProject\lemo-opuscar\.venv\Scripts\python.exe `
    "$HOME\lemo-my-styles\disaster-cutaway\demo\tools\extract_cutouts.py" `
    raw_sheet.jpg "$HOME\lemo-my-styles\disaster-cutaway\demo\assets\characters" `
    --names human_dig_0 human_dig_1 human_dig_2 `
    --sort rowcol --rows 1 --key green --as-mask --anchor feet `
    --normalize-prefixes human_dig_ --dilate 10
  ```
- **Mid-air / floating / crawling / climbing / drowning / falling actions**: use `--anchor center`:
  ```powershell
  c:\PersonalProject\lemo-opuscar\.venv\Scripts\python.exe `
    "$HOME\lemo-my-styles\disaster-cutaway\demo\tools\extract_cutouts.py" `
    raw_sheet.jpg "$HOME\lemo-my-styles\disaster-cutaway\demo\assets\characters" `
    --names human_climb_0 human_climb_1 human_climb_2 `
    --sort rowcol --rows 1 --key green --as-mask --anchor center `
    --normalize-prefixes human_climb_ --dilate 10
  ```

---

### Class B — Full-Color HSL-Recolorable Cutout Actors (`characters/*.png`, `mask: false`)

**Use for:** Detailed geared actors where suit/jacket color differentiates individuals while gear remains dark and realistic (e.g., scuba divers, cave divers with sidemount tanks, alpine climbers in parkas, hazmat technicians, kayakers).

**CRITICAL Chromatic Isolation Rules (Makes 1 Asset → Infinite Colors Work):**
1. **Recolorable suit/jacket MUST use ONE bright saturated primary hue — default: bright yellow `#E6C229` (`sourceHueRange: [34, 72]`).** Yellow stays cleanly separated from both skin tones (`H ∈ [12°, 32°]`) and chroma-green (`H ∈ [95°, 145°]`).
2. **ALL non-recolorable gear** (oxygen tanks, hoods, masks, gloves, boots, harnesses, flashlights, ropes, ink lines) MUST stay **neutral black, charcoal, or silver (`S < 0.20`)** so `getStyledCutout()` shifts ONLY the suit color (`targetHue`) without ever tinting skin or hardware.
3. **Never put green on the actor when using `#00FF00` background.** If the asset inherently requires green pigment (e.g., olive-green military gear or foliage), generate on **solid pure chroma-magenta (`#FF00FF`)** and pass `--key magenta` to `extract_cutouts.py`.

**Prompt Template (3-Frame Minimal Cycle):**
```text
Generate ONE clean 16:9 2D orthographic side-profile cutout sprite sheet on a 100% solid flat pure chroma-green (#00FF00) background showing a 3-FRAME MINIMAL ACTION CYCLE of ONE identical <ACTOR> (identical proportions, outfit, and scale across all 3 frames, well separated with wide empty #00FF00 green space, zero overlap):

Design (identical in all 3 frames):
- Clean semi-realistic editorial 2D side-profile cutout style, crisp thin dark ink outlines, flat even studio lighting, zero cast shadows.
- Primary recolorable suit/jacket in bright saturated YELLOW (#E6C229).
- ALL gear (helmet/hood, harness, tank, boots, gloves, tools) strictly neutral BLACK / DARK CHARCOAL / SILVER (zero green accents).

3 frames (<stacked in 3 horizontal rows for swimmers/crawlers, OR 1 row × 3 columns for upright actors>):
- Frame 1: <Pose A>
- Frame 2: <Mid-transition pose>
- Frame 3: <Pose B>

100% solid flat uniform #00FF00 chroma-green background ONLY. No water, no rocks, no bubbles, no grid boxes, no shadows, no text, no letters, no numbers, no labels, no logo, no watermark, no border.
```

**Extraction Command:**
```powershell
c:\PersonalProject\lemo-opuscar\.venv\Scripts\python.exe `
  "$HOME\lemo-my-styles\disaster-cutaway\demo\tools\extract_cutouts.py" `
  raw_sheet.jpg "$HOME\lemo-my-styles\disaster-cutaway\demo\assets\characters" `
  --names climber_parka_0 climber_parka_1 climber_parka_2 `
  --sort rowcol --rows 1 --key green --anchor feet `
  --normalize-prefixes climber_parka_ --dilate 12
```

---

### Class C — Shared Modular Tools, Vehicles & Wildlife (`props/*.png`)

**Use for:** Equipment, vehicles, hazards, and wildlife reused across scenes or episodes (`oxygen_tank`, `rope_coil`, `helicopter_rescue`, `mine_cart`, `kayak`, `ice_axe`, `gas_mask`, `submarine`, `debris_boulder`).

**Rules:**
- **Batch 4 (`1×4`) or 8 (`2×4`) props on one `16:9` `#00FF00` sheet** to keep line weight and editorial style uniform across every tool.
- **Give each recolorable prop ONE clean primary chromatic body hue** + neutral black/silver frames/straps:
  - Yellow body → `sourceHueRange: [34, 72]`
  - Orange / Red body → `sourceHueRange: [342, 38]` *(handled cleanly by circular hue-wrap math in `asset_kit.js`!)*
  - Cyan / Blue body → `sourceHueRange: [165, 225]`
- **Multi-frame animated props** (e.g., helicopter spinning rotor `2 frames`, flickering lantern `2 frames`, swinging crane hook) are also supported: register them under `characters` with `mask: false` and `defaultFps: 6–12`, or under `props` if static and rotated in code (`angle`).
- **Orientation convention:** Horizontal tools/vehicles (`flashlight`, `wheelbarrow`, `boat_red`, `helicopter`) point **RIGHT** by default (`flipX: true` flips left). Upright tools (`oxygen_tank`, `trekking_pole`, `shovel`, `ice_axe`) stand **VERTICAL**.

**Extraction Command:**
```powershell
c:\PersonalProject\lemo-opuscar\.venv\Scripts\python.exe `
  "$HOME\lemo-my-styles\disaster-cutaway\demo\tools\extract_cutouts.py" `
  raw_props.jpg "$HOME\lemo-my-styles\disaster-cutaway\demo\assets\props" `
  --names mine_cart ice_axe rope_coil kayak `
  --sort rowcol --rows 1 --key green --dilate 12
```

---

### Class D — Seamless Biome / Geological Textures (`textures/*.jpg`)

**Use for:** New geological cross-section materials beyond `darkSlate` and `warmLimestone` (e.g., `ice_glacier.jpg`, `coal_seam.jpg`, `mud_clay.jpg`, `concrete_wall.jpg`).

**Prompt Template (1:1 Square Seamless):**
```text
Seamless tileable 1:1 orthographic top-down flat-lit macro photograph of <MATERIAL, e.g., fractured blue-grey glacial ice / dark coal mine strata / wet reddish clay earth> (<3 exact hex anchors for shadows, midtones, highlights>). Coarse authentic geological grain filling 100% of the frame edge-to-edge with uniform even ambient lighting. No vignette, no perspective horizon, no sky, no cave tunnel, no water surface, no text, no letters, no logo, no watermark, no border.
```

---

## 3. Mandatory Visual QA Gate (Before Registering to `catalog.json`)

NEVER skip visual inspection after running `extract_cutouts.py`:

1. **Open `<sheet>_debug.jpg` with `read_file`.**
2. Verify all **5 checkpoints**:
   - [ ] **Exact box count & order:** Number of blue bounding boxes equals `--names` count and matches `1:name`, `2:name`, ... in exact left-to-right, top-to-bottom order. *(If thin parts like straps/whiskers split off, increase `--dilate` from `10` to `14–18`; if background specks appeared, increase `--min-area`.)*
   - [ ] **Zero chroma fringe:** No green/magenta rim against the dark navy debug background; no accidental holes eaten inside yellow/cyan/orange parts.
   - [ ] **Consistent scale & anatomy:** Across `f0 / f1 / f2`, head size, torso length, and limb count remain consistent with no mutated fingers or missing feet.
   - [ ] **Zero stray text/grid artifacts.**
   - [ ] **Live Recolor Smoke Test:** Before full production, render one quick test frame (`still.mjs`) with a shifted `targetHue` (e.g., `208` blue or `22` orange) to confirm hardware/skin stay untouched and color wraps smoothly across `360°→0°`.

---

## 4. Naming, Registration (`catalog.json`) & Auto-Grow Persistence

### Naming Convention (Strictly `snake_case`)
- **Multi-frame character cycles:** `<actor>_<action>_0.png`, `<actor>_<action>_1.png`, `<actor>_<action>_2.png` → catalog key `<actor>_<action>`.
- **Single character pose:** `<role>_<pose>.png` → catalog key `<role>_<pose>`.
- **Props / tools:** `<object_name>.png` → catalog key `<object_name>`.
- **Textures:** `<biome>_<material>.jpg` → catalog key `camelCase` (e.g. `iceGlacier`).

### Persistence Order (So Future Episodes Inherit New Assets Automatically!)
1. Save raw source sheet to `~/lemo-my-styles/disaster-cutaway/demo/assets/raw/<sheet>.jpg`.
2. Save extracted PNGs into `~/lemo-my-styles/disaster-cutaway/demo/assets/{characters|props|textures}/`.
3. Add the entry to **`~/lemo-my-styles/disaster-cutaway/demo/assets/catalog.json`**:

```json
// Example 1: New tintable silhouette cycle (Class A)
"human_climb_rope": {
  "type": "silhouette_mask",
  "mask": true,
  "frames": [
    "characters/human_climb_rope_0.png",
    "characters/human_climb_rope_1.png",
    "characters/human_climb_rope_2.png"
  ],
  "defaultFps": 4.5,
  "pingPong": true,
  "anchor": "center",
  "notes": "3-frame vertical rope climbing silhouette mask; pair with procedural rope line and neon/polarity outline."
}

// Example 2: New HSL-recolorable prop (Class C)
"kayak": {
  "file": "props/kayak.png",
  "anchor": "center",
  "sourceHueRange": [34, 72],
  "notes": "Yellow river kayak side profile; shift hull color via targetHue while keeping black cockpit rim neutral."
}
```

4. Append provenance line to `~/lemo-my-styles/disaster-cutaway/demo/CREDITS`.
5. Copy the updated `assets/` folder into your active episode `<film_dir>/shared/assets/`.

---

## 5. Runtime Composition Cheat Sheet (`asset_kit.js`)

```js
import {
  loadSharedAssetBank,
  drawAnimatedCharacter,
  drawSharedProp,
  WETSUIT_HUES,
  NEON_PALETTE,
} from './asset_kit.js';

const bank = await loadSharedAssetBank('./assets');

// 1. Two divers from ONE shared 3-frame `diver_swim` asset (different wetsuit colors & kick phases)
drawAnimatedCharacter(ctx, bank, 'diver_swim', x1, y1, {
  t, fps: 5, phaseOffset: 0.0, height: 84, angle: 0.45, targetHue: WETSUIT_HUES.yellow,
});
drawAnimatedCharacter(ctx, bank, 'diver_swim', x2, y2, {
  t, fps: 5, phaseOffset: 0.48, height: 80, angle: -0.2, targetHue: WETSUIT_HUES.blue,
});

// 2. Hiker with neon outline + attached recolored backpack & trekking pole
drawSharedProp(ctx, bank, 'backpack', hx - 20, hy - 86, {
  height: 52, targetHue: 212, outlineColor: NEON_PALETTE[0], outlinePx: 2,
});
drawAnimatedCharacter(ctx, bank, 'human_walk', hx, hy, {
  t, fps: 4.5, height: 150, anchor: 'feet',
  fillColor: '#ffffff', outlineColor: NEON_PALETTE[0], outlinePx: 5, glowColor: NEON_PALETTE[0], glowBlur: 14,
});
drawSharedProp(ctx, bank, 'trekking_pole', hx + 34, hy, { height: 92, anchor: 'feet', angle: 0.14 });

// 3. Frantic drowning victim waving arms + distress red glow
drawAnimatedCharacter(ctx, bank, 'human_drown', dx, dy, {
  t, fps: 4.5, height: 165,
  fillColor: '#ffffff', outlineColor: '#ff5a5f', outlinePx: 5, glowColor: '#ff5a5f', glowBlur: 18,
  bobAmp: 6, bobFreq: 5.5,
});

// 4. Dropped empty oxygen tank pulsing crimson alert outline
drawSharedProp(ctx, bank, 'oxygen_tank', tx, ty, {
  height: 58, angle: 1.1, targetHue: WETSUIT_HUES.orange,
  outlineColor: '#ff4d4f', outlinePx: 4, glowColor: '#ff4d4f', glowBlur: 10 + 6 * Math.sin(t * 6),
});
```

---

## 6. Recommended Future Expansion Backlog (Add On-Demand When First Needed)

Generate these cleanly under the exact rules above the first time an incident needs them:
- **Characters (Class A Masks):** `human_climb_rope` (3f), `human_fall` (2f slipping/tumbling), `human_wave_help` (2f standing waving both arms), `human_carry_stretcher` (3f pair), `human_swim_surface` (3f freestyle/treading), `human_dig` (3f shoveling).
- **Vehicles & Props (Class C):** `helicopter_rescue` (2f rotor blur + winch), `rope_coil`, `mine_cart`, `kayak`, `ice_axe`, `life_ring`, `lantern_mining`, `gas_mask`, `submersible`.
- **Biome Textures (Class D):** `ice_glacier.jpg`, `coal_strata.jpg`, `wet_clay_soil.jpg`, `concrete_tunnel.jpg`.
