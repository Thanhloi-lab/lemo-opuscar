# Production Guide — 1 Topic to Complete Multi-Chapter Film (`disaster-cutaway` v2.2)

Autonomous workflow for producing a complete, story-driven `disaster-cutaway` documentary from **one incident topic** while reusing and growing the Shared Asset Bank (`~/lemo-my-styles/disaster-cutaway/demo/assets/`), baking real **georeferenced satellite + 3D shaded-relief location maps** (`<project>/shared/media/map/`), and weaving in rights-cleared archival photographs (`<project>/shared/media/`).

## Phase 1 — Research, Archival Media Hunt, Fact Lock & Story-Driven Script (`FACTS.md` + `SOURCES.md` + `SCRIPT.md`)

1. **Verify primary sources** via `search_web` / `browser` (NSS CIDB, rescue reports, geological surveys, medical/technical post-mortems, news archives). Go deeper than dates and headlines: dig up **pre-incident human context** (what ordinary activity preceded the trip, where the group started from, how they traveled there, whether they notified family/authorities or left a return plan, what gear/clues were left at the entrance, and whether anyone turned back early or narrowly avoided going in), **rescuer/specialist backgrounds** (who they were, where they flew in from), **physical/medical mechanisms of danger** (e.g., narrowest constriction width, water flow rate, CO₂ %, hypothermia, underwater sedation risks), and **failed plans / turning-point dilemmas**.
2. **Hunt for Rights-Cleared Real Media (`<project>/shared/media/` — Optional & Selective, Never a Mandatory Quota):**
   - **Ask the user first** if they already have cleared photos or short video clips (e.g., rescue aftermath footage) of the site or key figures.
   - Otherwise copy `$LIB/styles/visual-investigation/demo/tools/footage.py` into `<project>/tools/` and search openly licensed archives (**Wikimedia Commons, Internet Archive, NASA, official public-domain government/rescue releases**) ONLY for beats where real media adds genuine emotional or physical weight:
     - **Pivotal Public Figures (Cast Dossiers — optional/selective):** Only truly decisive figures (specialist divers, doctors, rescue leads — do NOT force dossier cards for every character; publicly available, rights-cleared portraits only, treating victims/minors with dignity and strict rights verification).
     - **Real Incident Site / Hazards (Real-Site Evidence Plates — optional):** Actual narrow squeeze, flooded cave entrance, rocky sump, rescue camp, or specialized equipment.
     - **Short Ending / Aftermath Clip (`~3–6 s`, optional):** Real rescue extraction or aftermath footage/photo suitable for a brief closing punctuation beat beneath the final voiceover.
   - **Mandatory Rights & Honesty Gate:**
     - Allowed: user-owned cleared photos/clips, Public Domain, CC0, CC BY (log every file in `SOURCES.jsonl` → `SOURCES.md` and `CREDITS` with URL, author, and license).
     - **FORBIDDEN:** Watermarked stock/wire media (Getty, AP, Reuters, Shutterstock, Alamy), unlicensed news channel clips/bugs, unclear-origin scrapes, or **AI-generated images labeled as real media** (`ẢNH THỰC TẾ` / `TƯ LIỆU THỰC TẾ`).
     - If no cleared real photo/clip exists or a beat works stronger purely in cutaway, **skip the insert cleanly** (never show a blank placeholder box).
3. **Write `FACTS.md`** separating verified metrics (date, location, victim count, depths, squeeze width, rescue time, medical/technical risk factors, outcome) from schematic cross-section reconstructions (`MẶT CẮT MÔ PHỎNG`).
4. **Write a Cinematic, Anti-"News-Bulletin" `SCRIPT.md`** (Vietnamese default, 1 spoken sentence per line, `<= 3 s` hook):
   - **Mandatory 5-Beat Narrative Arc (Avoid Flat Chronological News-Report Recitation):**
     1. **Act 0 — Climax Cold Open (`0–15 s`, hook `<= 3 s`):** Start frame `t = 0` directly inside the **peak crisis / entrapment** in the cutaway (e.g., trapped students and coach huddled on a dark ledge behind miles of flooded tunnel). Voiceover immediately poses **how long they have been trapped, what stands between them and death, and the unanswered survival question** (*"Liệu họ có thể sống sót thoát ra ngoài không?"*) — never open with *"Ngày X tháng Y tại tỉnh Z..."*.
     2. **The Rewind Cut (`[REWIND: T-...]`):** Snap back in time (`drawTimeRewindStamp` + geological pull-back + audio reverse-sweep) to *before* the disaster began so the calm setup carries heavy dramatic irony.
     3. **Act 1 — Ordinary-World Prelude & Domino Setup (`[PRELUDE: ...]`):** Right after the Rewind, do NOT rush straight into entrapment. Build emotional contrast & foreshadowing using a **4-point human prelude checklist** (strictly verified in `FACTS.md`, never fabricated):
        - **Origin & Ordinary Moment:** What carefree everyday routine they just finished (e.g., after practice/class, weekend outing, fishing trip), *where* they departed from, and *how* they traveled to the site (bicycles, hike, boat, vehicle) — staged above the hidden dark cutaway (`Surface-Over-Abyss Prelude`).
        - **Communication, Intent & Light Gear:** Whether they told family/rangers or left an itinerary (explaining why nobody knew at first, or what delayed/triggered the search), what modest gear/supplies they carried, and any quiet warning sign missed at the mouth.
        - **Verified Near-Miss / Turning-Back Beat (if documented in real facts):** Mention anyone who parted ways early, stayed behind, or went home just before entry — creating a chilling *"what-if"* contrast between ordinary safety and the trap ahead.
        - **Entrance Clues (Visual Foreshadowing):** Plant concrete items left outside the entrance (parked bicycles, backpacks, boat, warning sign) that the camera can return to later under rain/nightfall when the alarm finally sounds.
     4. **Act 2 — Escalating Trap & Physical/Medical Reality:** Unfold step-by-step *how* the environment closed off every escape route — pair cutaway physics with **Real-Site Evidence Plates** (`[REAL_PHOTO: ...]`) introduced organically by voiceover (e.g., *"Đây là bức ảnh chụp thực tế tại khe đá hẹp nhất bên trong hang, để các bạn hình dung chỉ một cú mắc kẹt nhỏ cũng đủ trả giá bằng tính mạng..."* — adapt naturally to each story, never copy verbatim).
     5. **Act 3 — Turning-Point Specialists & Impossible Dilemmas:** When decisive rescuers/specialists enter, *optionally* trigger **Cast Dossier Cards** (`[DOSSIER: ...]`) only for truly pivotal figures who have rights-cleared portraits (never force cards onto minor characters). Tell *where* they were called from, *why* normal rescue failed, and explain the **exact physical/medical peril** of their plan (e.g., why anesthetizing trapped victims underwater in zero-visibility currents is an unprecedented tightrope between life and death).
     6. **Act 4 — Climax Return, Optional Short Ending Clip (`~3–6 s`) & Resonant Payoff:** Re-enter the opening crisis with full emotional & technical weight, resolve the central question, and—if a brief, verified, rights-cleared real rescue/aftermath clip or photo exists and genuinely lifts the ending—weave in a concise **`3–6 s`** beat (`[ENDING_CLIP: ...]`) beneath the closing voiceover before closing on a haunting or deeply human takeaway (never a flat news sign-off).
   - **Chapter Splitting:** Split films `> 75 s` into **45–75 s chapters** (`parts/part-01/`, `part-02/`, ...). Part 01 ALWAYS owns the Climax Cold Open → Rewind → Ordinary-World Prelude; Parts `02..N` open directly on their chapter's dramatic tension hook (`<= 3 s`) while honoring the exact `CHAPTER_HANDOFF` visual frame.
   - **Inline Production Tags:** Tag cast color IDs, visual actions, archival inserts, satellite map dives, prelude beats, and time jumps inline:
     - `[COLD_OPEN: climax]` · `[REWIND: 9 NGÀY TRƯỚC · 23/06/2018]`
     - `[MAP_DIVE: 20.3828, 99.8685 | 620km -> 7.5km | route=Mae Sai -> Tham Luang]` *(real satellite + 3D relief dive via `fetch_location_map.py`)*
     - `[PRELUDE: origin | transport | notice | near_miss | entrance_clues]`
     - `[CAST: A=yellow, B=blue, C=orange]` · `[ACTION: human_drown]` · `[PROP: oxygen_tank alert]` · `[DEPTH: 45m]`
     - `[DOSSIER: BS. Richard Harris | photo=shared/media/harris.jpg | color=#38BDF8 | credit=Wikimedia CC BY]` *(optional, pivotal figures only)*
     - `[REAL_PHOTO: shared/media/narrow_squeeze.jpg | tag=ẢNH THỰC TẾ · KHE HẸP | callout=38cm | credit=...]` *(optional)*
     - `[ENDING_CLIP: shared/media/rescue_exit_frames/ | dur=5s | tag=TƯ LIỆU THỰC TẾ · GIẢI CỨU | credit=...]` *(optional, concise 3–6 s)*
5. **Bake Real Satellite + 3D Relief Location Map (`<project>/shared/media/map/` — Zero-Key Free APIs):**
   - Once real site `(lat, lon)` and key journey waypoints are locked in `FACTS.md`, run `fetch_location_map.py` (uses free **EOX Sentinel-2 Cloudless 2016 (CC BY 4.0)** + **AWS Terrain Tiles** with zero API key; bakes 3 nested 3D-shaded relief plates `region → area → site` + `map_meta.json` + logs `SOURCES.jsonl`):
     ```powershell
     $env:PYTHONUTF8="1"
     "$LIB\.venv\Scripts\python.exe" "<project>/tools/fetch_location_map.py" `
       --lat 20.3828 --lon 99.8685 --name "Hang Tham Luang" `
       --route-points "99.8825,20.4335;99.8685,20.3828" `
       --out "<project>/shared/media/map" --sources-log "<project>/SOURCES.jsonl"
     ```
   - Optional flags: `--grade documentary|analyst|natural`, `--exaggeration 2.6`, `--region-km 720 --area-km 68 --site-km 9.5`, or `--export-dem` if an episode additionally wants a Three.js true-3D oblique terrain fly-around (`$LIB/styles/map-explainer/demo`).
   - **Licence Rule:** Never screenshot Google Earth/Maps, Bing, Esri, or Mapbox for video; always preserve the attribution line in `drawSatelliteLocationDive()` and cite EOX + AWS Terrain Tiles in `SOURCES.md` & `CREDITS`.

## Phase 2 — Asset Audit First (Reuse -> Recolor -> Extend Only If Missing)

1. **Inspect `~/lemo-my-styles/disaster-cutaway/demo/assets/catalog.json` FIRST.**
   - **Already ready out of the box (ZERO generation needed):**
     - **Textures:** `darkSlate`, `warmLimestone`, `iceGlacier`.
     - **Multi-frame actors & poses:** `diver_swim` (3f single tank), `diver_notank` (3f tankless for modular tank conservation), `diver_doubles` (3f twin tanks), `diver_stand_notank`, `diver_unconscious_notank`, `spearfisher_swim` (3f), `human_walk` (3f stride), `human_crawl` (3f cave crawl), `human_climb_rope` (3f vertical climb), `human_drown` (3f frantic waving/flailing), `human_huddle`, `human_raise_hand`, `rescuer_stand`, `rescuer_kneel` (with reflective bands), `victim_trapped`.
     - **Shared tools & props:** `oxygen_tank`, `scuba_tank_side`, `double_tanks`, `double_tanks_side`, `trekking_pole`, `backpack`, `flashlight`, `caving_helmet`, `shovel`, `wheelbarrow`, `stretcher`, `boat_red`, `underwater_camera`, `grim_reaper_sign`, `ice_axe`, `rope_coil`, `camp_tent`, `expedition_tent`, `sat_phone`, `helicopter_rescue`, `helicopter_as350`, `speargun`, `catfish_giant`, `fish_robalo` (all recolorable via `targetHue` + highlightable via `outlineColor`/`glowBlur`).
2. **Differentiate duplicate people or tools in code (`asset_kit.js`), NOT by generating more images:**
   - Multiple divers → pass different `targetHue: WETSUIT_HUES.blue / orange / red` + staggered `phaseOffset`.
   - Multiple hikers/miners/explorers → pass different `outlineColor` / `glowColor` from `NEON_PALETTE` + attach recolored `backpack` / `trekking_pole` / `shovel` / `wheelbarrow`.
   - Critical prop callout (empty air tank, dropped torch) → pass `outlineColor: '#ff4d4f', glowBlur: 12`.
3. **Only if the incident requires an object NOT in `catalog.json`** (e.g., helicopter, mine cart, kayak, snowmobile, climbing harness):
   - Follow **[ASSET_CRAFT_GUIDE.md](ASSET_CRAFT_GUIDE.md)** strictly (Class A silhouette mask black-on-`#00FF00` → `--as-mask`; Class B HSL-recolorable yellow-suit cutout; Class C batched props with isolated body hue; Class D 1:1 seamless texture).
   - Extract via `demo/tools/extract_cutouts.py` with `--anchor feet|center` normalization and inspect `*_debug.jpg` with `read_file`.
   - **Save back into `~/lemo-my-styles/disaster-cutaway/demo/assets/` and register in `catalog.json`** so every future episode inherits it permanently!
4. **Copy shared engine & assets into `<project>/shared/`** (`asset_kit.js`, `disaster_engine.js`, `assets/`) and place episode-specific rights-cleared real photographs in **`<project>/shared/media/`** (keeping them separate from the reusable `assets/` bank). Create **`<project>/shared/world.js`** defining one real-meter geological map & exact chapter handoff states (`CHAPTER[i].end === CHAPTER[i+1].start`).
   - **World-Space Rock Lock (Mandatory):** Render zoomed geological rock masses with `fillWorldRockMultiScale()` from `disaster_engine.js` (constant world-space Macro/Mid/Micro octaves crossfading via opacity). **NEVER** pass `cam.zoom` into `pat.setTransform(m.scaleSelf(...))` — dynamic pattern scaling causes rock textures to swim/slide across the cave walls during zoom moves.
   - **Physical Flood & Gear Conservation:** When animating rising floodwaters during victim retreats, rise water across horizontal gravity basins leaving clear air pockets overhead (never draw people crawling underwater in a ceiling-flooded tunnel). Strictly attach/detach carried gear (`oxygen_tank`, `backpack`, `flashlight`, `diver_notank` + modular tank) whenever actors put on, unclip, or drop items.
   - **Archival Inserts, Satellite Location Dives, Ending Clips & Rewind Grammar:** Render georeferenced Google-Earth-style location dives via `loadLocationMapPack('../../shared/media/map/map_meta.json')` + `drawSatelliteLocationDive()` (continuous log zoom through nested feathered plates, glowing cased routes, altitude-gated labels, lock-on reticle, Haversine range line, live scale bar & `cutawayDive` transition into `world.js`). Render selective real-person cards via `drawCastDossierCard()` (matching the actor's cutaway color), real-site photos via `drawRealEvidencePlate()` (with honest `ẢNH THỰC TẾ` credit + gentle `<= 1.06×` push), and the Cold-Open Rewind stamp via `drawTimeRewindStamp()` from `disaster_engine.js`. For an optional `3–6 s` ending real video clip, pre-extract clean frames via `ffmpeg -i clip.mp4 -vf "fps=24,scale=1440:-2" -q:v 3 shared/media/ending_frames/f_%04d.jpg` (cropping out any channel logo/borders) and draw frame `Math.floor((t - clipStart) * 24)` inside `drawRealEvidencePlate(..., { tag: 'TƯ LIỆU THỰC TẾ · ...', zoom: 1.0 })` so `video.mjs` stays 100% deterministic across parallel workers & Colab.

## Phase 3 — Voiceover (`VieNeu-TTS`) & Word-Level Sync

1. Synthesize Vietnamese narration per chapter via local VieNeu-TTS:
   ```powershell
   $env:PYTHONUTF8="1"
   .venv\Scripts\python.exe core\tts\tts_vieneu.py "<chapter>/lines.json" "<chapter>/voices" --voice "Thiện Minh"
   ```
2. Run `core/tts/asr_check.py "<chapter>/lines.json" "<chapter>/voices" --lang vi` → `voices/words.json`.
3. Lock `timing.json`, run `studio/karaoke.py` → `karaoke_cues.json` + `subtitles_vi.srt`, and align `timeline.js` beats (`human_drown` start, `silt_out` onset, depth labels) to exact spoken timestamps.

## Phase 4 — Style Frames, Score/Foley, Render & Multi-Chapter Assembly

1. Render ≥ 3 stills per chapter (`still.mjs --size 1920x1080` or `1080x1920`, including at least 1 Cold-Open climax frame, 1 Satellite Location Dive frame when used, and 1 frame per archival Dossier / Real-Site Plate if used), inspect via `read_file`, run `readcheck.mjs`, and verify all **5 hard invariants** before full render:
   - **Climax Cold-Open, Rewind & Prelude Check:** Confirm Part 01 opens at `t = 0` inside the peak crisis with ticking-clock stakes, rewinds cleanly (`drawTimeRewindStamp`), and lands in a grounded Ordinary-World Prelude (origin/journey, communication/gear context, verified near-miss if applicable, and entrance clues staged above the hidden cutaway) — never a dry chronological news bulletin.
   - **Archival Insert & Satellite Map Rights / Safe-Zone Check:** Confirm every `drawCastDossierCard()`, `drawRealEvidencePlate()` (including any optional `3–6 s` ending clip frames), and `drawSatelliteLocationDive()` uses verified rights-cleared media/tiles logged in `SOURCES.md` + `CREDITS` (zero AI-faked "real" media, zero watermarked press/TV bugs, zero Google Earth/Esri screenshots), keeps seamless plate blending & natural aspect ratio, displays an honest source/credit tag, and stays clear of both the top-left brand logo and bottom karaoke subtitles (`16:9` & `9:16`).
   - **Zoom-Lock Check:** Compare paired frames across wide→tight camera zooms (`0.6x -> 5x+`) to confirm rock textures stay 100% locked to cave walls with zero sliding (`fillWorldRockMultiScale`).
   - **Flood Physics Check:** Confirm retreating victims wade/crawl beneath open air pockets rather than inside ceiling-flooded water.
   - **Gear Conservation Check:** Confirm carried props (`oxygen_tank`, `backpack`, `flashlight`) appear cleanly while carried and vanish off the actor the instant they are unclipped/dropped.
2. Score dark ambience + procedural foley in `mix.py` (`core/audio/sampler.py`, `sfx.py`) driven by `events.json` (include a reverse-sweep / sub-bass drop on the Cold-Open Rewind and subtle archival shutter/paper ticks on photo inserts, with genuine near-silences before turns).
3. Render locally (`video.mjs` + `mux.sh`) or offload heavy stages to Google Colab (`studio/colab_run.py` via `google-colab-cli`; `studio/colab_pack.py` fallback).
4. Merge multi-chapter parts via `studio/merge_parts.py` (or FFmpeg `concat`) + verify `-14 LUFS` (`ebur128`) and zero black frames (`blackdetect`).
