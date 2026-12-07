# Production Guide — 1 Topic to Complete Multi-Chapter Film (`disaster-cutaway` v2.0)

Autonomous workflow for producing a complete `disaster-cutaway` documentary from **one incident topic** while reusing and growing the Shared Asset Bank (`~/lemo-my-styles/disaster-cutaway/demo/assets/`).

## Phase 1 — Research, Fact Lock & Script (`FACTS.md` + `SCRIPT.md`)

1. **Verify primary sources** via `search_web` / `browser` (NSS CIDB, rescue reports, geological surveys, news archives).
2. **Write `FACTS.md`** separating verified metrics (date, location, victim count, depths, squeeze width, rescue time, outcome) from schematic cross-section reconstructions.
3. **Write `SCRIPT.md`** (Vietnamese default, 1 spoken sentence per line, `<= 3 s` hook):
   - Split films `> 75 s` into **45–60 s chapters** (`parts/part-01/`, `part-02/`, ...).
   - Tag cast color IDs and visual cues inline (`[CAST: A=yellow, B=blue, C=orange]`, `[ACTION: human_drown]`, `[PROP: oxygen_tank alert]`, `[DEPTH: 45m]`).

## Phase 2 — Asset Audit First (Reuse -> Recolor -> Extend Only If Missing)

1. **Inspect `~/lemo-my-styles/disaster-cutaway/demo/assets/catalog.json` FIRST.**
   - **Already ready out of the box (ZERO generation needed):**
     - **Textures:** `darkSlate`, `warmLimestone`.
     - **Multi-frame actors:** `diver_swim` (3f kicking — recolors into yellow/blue/orange/red/green/teal/purple), `human_walk` (3f stride — any fill/outline/neon), `human_crawl` (3f cave crawl — any neon/polarity), `human_drown` (3f frantic waving/flailing), `rescuer_stand`, `rescuer_kneel` (with reflective bands), `victim_trapped`.
     - **Shared tools & props:** `oxygen_tank`, `trekking_pole`, `backpack`, `flashlight`, `caving_helmet`, `shovel`, `wheelbarrow`, `stretcher`, `boat_red`, `catfish_giant` (all recolorable via `targetHue` + highlightable via `outlineColor`/`glowBlur`).
2. **Differentiate duplicate people or tools in code (`asset_kit.js`), NOT by generating more images:**
   - Multiple divers → pass different `targetHue: WETSUIT_HUES.blue / orange / red` + staggered `phaseOffset`.
   - Multiple hikers/miners/explorers → pass different `outlineColor` / `glowColor` from `NEON_PALETTE` + attach recolored `backpack` / `trekking_pole` / `shovel` / `wheelbarrow`.
   - Critical prop callout (empty air tank, dropped torch) → pass `outlineColor: '#ff4d4f', glowBlur: 12`.
3. **Only if the incident requires an object NOT in `catalog.json`** (e.g., helicopter, mine cart, kayak, snowmobile, climbing harness):
   - Follow **[ASSET_CRAFT_GUIDE.md](ASSET_CRAFT_GUIDE.md)** strictly (Class A silhouette mask black-on-`#00FF00` → `--as-mask`; Class B HSL-recolorable yellow-suit cutout; Class C batched props with isolated body hue; Class D 1:1 seamless texture).
   - Extract via `demo/tools/extract_cutouts.py` with `--anchor feet|center` normalization and inspect `*_debug.jpg` with `read_file`.
   - **Save back into `~/lemo-my-styles/disaster-cutaway/demo/assets/` and register in `catalog.json`** so every future episode inherits it permanently!
4. **Copy shared engine & assets into `<project>/shared/`** (`asset_kit.js`, `disaster_engine.js`, `assets/`) and create **`<project>/shared/world.js`** defining one real-meter geological map & exact chapter handoff states (`CHAPTER[i].end === CHAPTER[i+1].start`).

## Phase 3 — Voiceover (`VieNeu-TTS`) & Word-Level Sync

1. Synthesize Vietnamese narration per chapter via local `C:\PersonalProject\VieNeu-TTS`:
   ```powershell
   $env:PYTHONUTF8="1"
   c:\PersonalProject\lemo-opuscar\.venv\Scripts\python.exe core\tts\tts_vieneu.py "<chapter>/lines.json" "<chapter>/voices" --voice "Thiện Minh"
   ```
2. Run `core/tts/asr_check.py "<chapter>/lines.json" "<chapter>/voices" --lang vi` → `voices/words.json`.
3. Lock `timing.json`, run `studio/karaoke.py` → `karaoke_cues.json` + `subtitles_vi.srt`, and align `timeline.js` beats (`human_drown` start, `silt_out` onset, depth labels) to exact spoken timestamps.

## Phase 4 — Style Frames, Score/Foley, Render & Multi-Chapter Assembly

1. Render 3 stills per chapter (`still.mjs --size 1920x1080` or `1080x1920`), inspect via `read_file`, run `readcheck.mjs`.
2. Score dark ambience + procedural foley in `mix.py` (`core/audio/sampler.py`, `sfx.py`) driven by `events.json`.
3. Render locally (`video.mjs` + `mux.sh`) or offload heavy stages to Google Colab (`studio/colab_pack.py`).
4. Merge multi-chapter parts via `studio/merge_parts.py` (or FFmpeg `concat`) + verify `-14 LUFS` (`ebur128`) and zero black frames (`blackdetect`).
