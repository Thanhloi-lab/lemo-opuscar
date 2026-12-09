---
name: opuscar-studio
description: Complete portable 7-step studio SOP for Lemo-Opuscar workspaces — workspace bootstrap + hardware scan (init_workspace.py), flexible duration & standalone/continuous multi-part videos, contrast-aware 3-state karaoke subtitles, 3-tier logo fallback, GPU-first rendering, and autonomous cross-model review via swarm. Activate when initializing a video workspace or producing a film under a studio workspace.
---

# Lemo-Opuscar Studio Workflow (Portable SOP)

Follow `<workspace>/AGENTS.md` (if present) and `$LIB/{AGENTS,DIRECTOR,TECHNIQUE}.md`.

## Locating `$LIB` & Subagents

1. **Resolve `$LIB`:** Check `$LEMO_OPUSCAR_HOME`, `~/.lemo-opuscar-home`, or run `setup.sh` (`scripts/setup.sh` inside the `lemo-opuscar` skill).
2. **Bootstrap a new machine / video folder (once per workspace):**
   ```sh
   "$LIB/.venv/bin/python" "$LIB/studio/init_workspace.py" "<workspace_dir>" [--logos "<logos_dir>"]
   ```
   This scans the current machine's CPU/GPU/FFmpeg/WebGL (`hardware.json`) and generates `AGENTS.md`, `README.md`, `.gitignore`, and `assets/logos/`.
3. **Subagent registration:** Check if `opuscar-script-reviewer`, `opuscar-fact-checker`, `opuscar-style-advisor`, `opuscar-visual-reviewer`, `opuscar-video-qa`, and `opuscar-cross-reviewer` appear in your active subagent list. If not, read their `.md` files from `$LIB/plugin/agents/` (or the installed plugin's `agents/` folder) and register them with `define_subagent` (`EnableWriteTools: true` only for `opuscar-style-advisor`) before calling `invoke_subagent`. Never use `scene-flow` subagents for Lemo-Opuscar films.

---

## Step 1 — Idea -> Brief & Folder Setup

1. Ask 1 concise round of clarifying questions — **MANDATORY: use `ask_question` to let the user choose the compute mode** (unless already stated in the request), alongside angle, audience level, custom examples/code/logos, `16:9` vs `9:16`, and language:
   - Compute mode options:
     1. `(Recommended) Hybrid — Local code/preview + Offload Render & Mux sang Google Colab` (`--compute hybrid-colab --offload render,mux`)
     2. `Local hoàn toàn` (`--compute local`)
     3. `Hybrid — Offload Voice/ASR (TTS + Whisper) sang Google Colab` (`--compute hybrid-colab --offload voice,asr`)
     4. `Hybrid — Offload cả Voice/ASR và Render/Mux sang Google Colab` (`--compute hybrid-colab --offload voice,asr,render,mux`)
2. Create `<slug>/` and `video.json`:
   ```sh
   "$LIB/.venv/bin/python" "$LIB/studio/new_video.py" <slug> --title "<Title>" --dir "<workspace_dir>" [--aspect 9:16] [--lang vi|en|zh] [--compute local|hybrid-colab] [--offload voice,asr,render,mux] [--parts N]
   ```

## Step 2 — Script -> Parallel Review -> Revise -> [CHECKPOINT 1]

1. Write `<slug>/SCRIPT.md` (1 sentence per spoken line + `# Structure` beat outline; `<= 3s` hook, no slow intro, code `<= 10` lines, clean payoff ending, no default CTA). Keep exact technical terms in `text` for karaoke.
2. Launch **in parallel**:
   - `opuscar-script-reviewer`
   - `opuscar-fact-checker`
3. Revise `<slug>/SCRIPT.md`. If total estimated runtime exceeds ~90–120 s or splits cleanly into chapters, organize into `parts/part-01/`, `parts/part-02/`, ... (`--parts N` or `--add-part`).
4. **CHECKPOINT 1 (Stop & Wait):** Present the revised script, runtime estimate, proposed part split (if multi-part), and ask the user to:
   - Approve the script, AND
   - Choose the review mode for Steps 3–7:
     - `interactive` *(default)*: user approves Style (Checkpoint 2) and Style Frames (Checkpoint 3).
     - `autonomous-cross-model`: autonomous Gatekeeper (`cross-reviewer` on a distinct model, e.g. Carbon reviewing Neon) decides Gates 2, 3, and 4 and logs to `<slug>/REVIEW_LOG.md`.

## Step 3 — Style Analysis & Sample Board -> [CHECKPOINT 2 / Gate 2]

1. Update `video.json` `status = "style_selection"` (and `review.mode`).
2. Invoke `opuscar-style-advisor` on `<slug>/SCRIPT.md`. It runs `$LIB/studio/style_sheet.py` to generate `<slug>/style-options.jpg` (2x2 labeled board) and returns a 4-style comparison.
3. **If `interactive`:** Copy `<slug>/style-options.jpg` into `<Artifact Directory Path>`, present the 2x2 image + pros/cons table in a user-facing Artifact, and wait for the user's pick.
   **If `autonomous-cross-model`:** Send `<slug>/style-options.jpg` + advisor report to `@cross-reviewer` (Gate 2) and log the locked pick to `<slug>/REVIEW_LOG.md`.
4. Update `<slug>/video.json` (`style.slug`, `style.source`, `style.background_tone`) and run:
   ```sh
   "$LIB/.venv/bin/python" "$LIB/studio/prepare_film.py" "<workspace_dir>/<slug>" --strict-contrast
   ```

## Step 4 — Treatment & Look Proof -> [CHECKPOINT 3 / Gate 3]

1. Read `STYLE.md` of the chosen style (`~/lemo-my-styles/<style>/STYLE.md` or `$LIB/styles/<style>/STYLE.md`).
2. Write `TREATMENT.md` (per film or per part) **before** opening `DEMO.md` or demo source (Edit & Documentary exception applies).
3. Fetch demo source on demand if needed (`sh <setup.sh> demo <style_slug>`).
4. Build initial `index.html` using `/core/lib.js`, `<link rel="stylesheet" href="/core/fonts/studio.css">` (self-hosted **`Be Vietnam Pro`** 300–800 + **`IBM Plex Mono`** 400–700 — **never** link live Google Fonts CDN URLs at render time, and eagerly load every `document.fonts` `FontFace` before setting `window.READY = true`), and `./.runtime/overlay.js` (`initOverlay()`). Render 3+ style frames via `node core/render/still.mjs`, inspect with `read_file`. For Hybrid `✦` or multiplane Limited Animation scenes, run `opuscar-visual-reviewer` at **Gate A** (cutouts/occluders/alpha plates) and **Gate B** (composite stills) and require `VERDICT: PASS` before full video rendering.
5. **CHECKPOINT 3 / Gate 3:**
   - **If `interactive`:** Show rendered style frames in an Artifact and wait for user approval.
   - **If `autonomous-cross-model`:** Submit `TREATMENT.md` + rendered frames to `@cross-reviewer` (Gate 3). Fix if `REVISE` (max `review.max_auto_revisions = 2` rounds), log to `REVIEW_LOG.md`, and escalate to user only on `ESCALATE`.

## Step 5 — Voice, Pronunciation & Karaoke Timing

Check `video.json`'s `compute.offload`:
- **If `voice` or `asr` is in `compute.offload`:**
  1. Scan `SCRIPT.md` (`tune.py --scan` when using VieNeu-TTS) and prepare `lines.json` locally.
  2. Run voice synthesis + ASR directly on Colab GPU via `google-colab-cli` (`studio/colab_run.py` packs, provisions VM, uploads, runs `colab/worker.py`, downloads, stops VM, and unpacks automatically):
     ```sh
     "$LIB/.venv/bin/python" "$LIB/studio/colab_run.py" "<film_dir>" --stage voice --gpu T4
     ```
     *(If `colab` CLI is not authenticated yet, ask the user to complete one-time login via `colab sessions` or `--auth adc`. Only fall back to `studio/colab_pack.py` + `colab/render_on_colab.ipynb` if CLI auth is unavailable.)*
  3. Once unpacked into `<film_dir>/voices/`, lock `timing.json` and run `studio/karaoke.py`.
- **Otherwise (local):**
  1. If using Vietnamese with local `VieNeu-TTS` (and `vieneu-pronunciation` skill is installed), scan `SCRIPT.md` with `tune.py --scan` and add confirmed phonetic fixes to `~/.vieneu/glossary.json` or per-line `say` in `lines.json` (never alter `text`).
  2. Create `lines.json` and synthesize `voices/`:
     - Vietnamese (`vieneu`): `tts_vieneu.py`
     - English (`kokoro`): `tts.py`
     - Chinese (`edge-tts`): `tts_zh.py`
  3. Verify every line and generate `voices/words.json`:
     ```sh
     "$LIB/.venv/bin/python" "$LIB/core/tts/asr_check.py" "<film_dir>/lines.json" "<film_dir>/voices"
     ```
  4. Lock sentence placement in `timing.json`, then generate `karaoke_cues.json` + `subtitles_<lang>.srt`:
     ```sh
     "$LIB/.venv/bin/python" "$LIB/studio/karaoke.py" "<film_dir>/lines.json" "<film_dir>/voices/words.json" "<film_dir>/timing.json" --out-cues "<film_dir>/karaoke_cues.json" --out-srt "<film_dir>/subtitles_<lang>.srt"
     ```

## Step 6 — Produce, Score, Mix & Render

1. Score music & foley (`core/audio/sampler.py`, `pluck.py`, `sfx.py`) in `mix.py` aligned to `timeline.js` / `events.json`.
2. Ensure `build.sh` sets `LIB=${LIB:-...}`, runs `studio/prepare_film.py --strict-contrast` and `studio/karaoke.py`, then `events.mjs`, `video.mjs`, `mix.py`, `mux.sh` (`-14 LUFS`), and `poster.jpg` capture.
3. Verify code & stills locally (`studio/prepare_film.py --strict-contrast`, `still.mjs` key frames, `events.mjs`, `node core/render/readcheck.mjs`).
4. Check `video.json`'s `compute.offload`:
   - **If `render` or `mux` is in `compute.offload`:** Do **not** run `video.mjs`, `mux.sh`, or `merge_parts.py` locally. Execute the full Colab render + mux + merge pipeline directly via `google-colab-cli`:
     ```sh
     "$LIB/.venv/bin/python" "$LIB/studio/colab_run.py" "<film_dir>" --stage render --gpu T4
     ```
     *(Automatically packs `<film_dir>`, uploads to Colab VM, runs `colab/worker.py`, downloads `<slug>-colab-out-render.zip`, stops the VM, and unpacks results back into `<film_dir>`. Only fall back to `studio/colab_pack.py` + `colab/render_on_colab.ipynb` if `colab` CLI cannot authenticate.)*
     Once unpacked, continue directly to Step 7.
   - **Otherwise (local):** Run `build.sh` and `node core/render/readcheck.mjs` locally (for multi-part, run `studio/merge_parts.py`).

## Step 7 — QA & Delivery

1. Render contact sheet (`still.mjs --range` + `sheet.py`) plus 3 stills `0.25s` apart inside a karaoke sentence to prove 3-state transitions.
2. Run `opuscar-video-qa` (and Gate 4 on `@cross-reviewer` if `autonomous-cross-model`), fix findings in 1 pass, verify deliverables (`<slug>.mp4`, `poster.jpg`, `subtitles_<lang>.srt`, `TREATMENT.md`, `CREDITS`, `video.json`, `build.sh`, source, zero LemoLab credit), and update `<workspace>/README.md`.

---

## Multi-Part Standalone + Continuous Workflow

- **Standalone completeness:** Every `parts/part-XX/` must stand on its own (`<= 3s` hook, complete core takeaway, resolved ending—never cut off mid-thought).
- **Continuous narrative:** No jarring meta-recaps; close parts `1..N-1` with a natural conceptual bridge into the next part's opener.
- **Seam transitions (`0.5–0.8 s` hold):** Keep shared style, palette, voice, logo, and compatible musical key/energy. Leave `0.5–0.8 s` speech-free visual/music hold at the tail of parts `1..N-1` and head of parts `2..N`, then merge cleanly:
  ```sh
  "$LIB/.venv/bin/python" "$LIB/studio/merge_parts.py" "<workspace_dir>/<slug>" [--transition fade|dissolve|smoothleft|cut] [--encoder auto]
  ```

## Autonomous Cross-Model Review (`swarm`)

Authorized whenever the user chooses `autonomous-cross-model` at Checkpoint 1 (or sets `review.mode = "autonomous-cross-model"` in `video.json`):
1. Call `swarm{action:"models", all:true}` to inspect models and live `quota_remaining`.
2. Select a **distinct model** from the Producer (honoring any user preference, e.g. Carbon reviewing Neon). Record `review.producer_model` & `review.cross_reviewer_model` in `video.json`.
3. Spawn `swarm{action:"add", name:"cross-reviewer", model:"<reviewer_model>", workspace:"inherit", brief:"<opuscar-cross-reviewer.md prompt + film_dir>"}` (fall back to `invoke_subagent(Model="pro")` only if `swarm` is unavailable).
4. Run Gates 2, 3, and 4 via `@cross-reviewer`, logging every round to `<slug>/REVIEW_LOG.md`, and `swarm{action:"kill", name:"cross-reviewer"}` once Gate 4 approves.

## Hardware Profile & GPU-First Concurrency

- Consult `<workspace>/hardware.json` (generated by `studio/hardware_scan.py`) and `video.json`'s `compute.mode` / `compute.offload` (`local` vs `hybrid-colab` via `$LIB/studio/colab_run.py` + `google-colab-cli`, with `$LIB/colab/render_on_colab.ipynb` as browser fallback).
- **GPU-first (when running local):** Never fall back blindly to CPU just because CUDA is absent. Use the detected GPU encoder (`h264_amf` / `h264_nvenc` / `h264_videotoolbox` / `h264_qsv` in `studio/merge_parts.py --encoder auto`), keep hardware WebGL active (never force `LEMO_ANGLE=swiftshader`), and prefer GPU-compatible packages (`onnxruntime-directml` / Vulkan on AMD, CUDA on NVIDIA, MPS/Metal on Apple) for any new ML/vision dependency.
- **Parallel workers:** Run disjoint `parts/part-XX/` builds in parallel (`RENDER_SLOTS=2`, `--workers 3` each; `--workers 6` for a solo render).
