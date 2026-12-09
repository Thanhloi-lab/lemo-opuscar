---
name: lemo-opuscar
description: Direct and produce a short film made entirely in code, in one of the 99 styles of the Lemo-Opuscar library (plus saved custom styles in ~/lemo-my-styles/, e.g. Impasto Oil Painting 油画厚涂, Watercolor Brush 水彩笔刷, Ukiyo-e 浮世绘, Satellite Briefing 卫星简报, Exploded Teardown 产品拆解). Use when the user asks for a video, film, short, promo, explainer or animation (làm video, tạo phim, hoạt hình, 视频、短片、动画、宣传片) in a named style, including explainers built from real material such as satellite imagery, laser scans, CAD files or archive scans (数据解说、科普、产品拆解), and new films cut from real archive footage and documents (剪辑纪实); when they want a film about their own topic and haven't chosen a style (help them choose); when they want to change a style into their own, make their own style from a blank page, or use a style they saved (tạo style riêng, 改风格、从空白开始、我的风格); when they start the skill without saying what they want; or when they ask which film styles there are. Not for plain editing, trimming or converting the user's existing video files.
---

# Lemo-Opuscar (Antigravity)

The styles, guides and tools live in the Lemo-Opuscar library (`github.com/Thanhloi-lab/lemo-opuscar`, fork of `lemomo-ai/lemo-opuscar`). This skill locates or fetches it and hands you over to it. For structured multi-video or multi-part workspaces with hardware scan, 3-state karaoke subtitles, and cross-model review, also load the bundled `opuscar-studio` skill and run `studio/init_workspace.py`.

## Shell note on Windows

On macOS/Linux, run shell scripts with `sh "<path>"`.
On Windows (PowerShell), if `sh` is not on `PATH`, run `.sh` scripts via Git Bash:

```powershell
& "C:\Program Files\Git\bin\sh.exe" "<script-path>" <args>
```

For Python tools in the library's venv, use `"$LIB/.venv/bin/python"` inside Git Bash or `"$LIB\.venv\Scripts\python.exe"` from PowerShell (with `PYTHONUTF8=1`).

## Workflow

1. **Get the library.** Run `sh "<skill base directory>/scripts/setup.sh"` (via Git Bash on Windows). It locates a local clone (checking `$LEMO_OPUSCAR_HOME`, the current git repo, `~/.lemo-opuscar-home`, or default `~/lemo-opuscar`), lists any missing system tools (Node 20+, ffmpeg 7+, Python 3.11+/uv) and prints `LIB=<path>` on its last line.
2. **Install the core tools early.** Start `sh "<skill base directory>/scripts/setup.sh" deps` right away in the background (`run_command` with `WaitMsBeforeAsync: 500`, `NotificationTimeoutSeconds: 300`): it takes a few minutes the first time. Add `deps voice` or `deps music` later, only if the film needs them (`$LIB/TECHNIQUE.md` §1). Report missing system tools in your one round of questions; don't install system software yourself. Packages a style needs (its `STYLE.md` lists them) you install yourself into the project folder.
3. **Follow the library.** Read `$LIB/AGENTS.md` and do what it says, starting with **Start** (the user's own styles in `~/lemo-my-styles/`; when they started the skill without writing anything, ask the language question first, then the ways in): finding the style or making their own, the one round of questions, the treatment, production and delivery.

## Compute Mode Choice (Mandatory)

Before executing any heavy stage (`tts_vieneu.py` / `asr_check.py` or `video.mjs` / `mux.sh`), **ALWAYS ask the user via `ask_question`** (unless they explicitly specified local vs Colab in their prompt) which execution mode they want for the film:

1. `Hybrid — Local code/preview + Offload Render & Mux to Google Colab` *(Recommended when saving local CPU/GPU)*
2. `Full Local — Run everything (Voice/ASR, Render, Mux) locally`
3. `Hybrid — Offload Voice & ASR (TTS + Whisper) to Google Colab, render locally`
4. `Hybrid — Offload both Voice/ASR and Render/Mux to Google Colab`

- **When Full Local:** Run everything locally as normal (`tts_vieneu.py`, `asr_check.py`, `video.mjs`, `mux.sh`).
- **When Hybrid Colab:** Never run the offloaded heavy CLI steps locally. Instead:
  1. Keep script writing, `TREATMENT.md`, scene code (`index.html`), `mix.py`/`build.sh`, and quick still checks (`node core/render/still.mjs ...`) local.
  2. **Run end-to-end via official `google-colab-cli` (`studio/colab_run.py`):**
     - Ensure `colab` CLI is installed (`uv tool install google-colab-cli` — `colab_run.py` also falls back to `uvx --from google-colab-cli colab`) and authenticated (`colab sessions` or `studio/colab_run.py --check-auth`; supports `--auth oauth2` or `--auth adc`). If not yet signed in, ask the user to complete the one-time login (`colab sessions` or `gcloud auth application-default login` with `colaboratory` scope).
     - Execute one command that packs, creates a named Colab GPU session, uploads `/content/job.zip`, runs `$LIB/colab/worker.py` with live streaming logs (`--timeout 0`), downloads `/content/out.zip`, stops the VM cleanly, and unpacks outputs into `<project_dir>`:
       ```sh
       "$LIB/.venv/bin/python" "$LIB/studio/colab_run.py" "<project_dir>" --stage <voice|render|all> --gpu T4
       ```
       *(On Windows PowerShell use `"$LIB\.venv\Scripts\python.exe"`. Pass `--gpu L4` / `A100` / `none` if needed, or `--bundle <existing.zip>` if already packed.)*
  3. Resume local verification (`readcheck.mjs`, QA, delivery).
  *(Browser fallback: only if `colab` CLI cannot authenticate or the user prefers the web UI, pack with `studio/colab_pack.py pack` and run `$LIB/colab/render_on_colab.ipynb` via Google Drive, then `studio/colab_pack.py unpack`.)*

## Antigravity tool conventions

- **Questions:** Use `ask_question` whenever the guides specify `ask_question` (or legacy `AskUserQuestion`). For the full 99-style list, print it in plain text and ask the user to type the style name (do not cram it into `ask_question`).
- **Visual inspection:** Use `read_file` to inspect rendered stills (`stills/t_*.jpg`), contact sheets (`sheet.py`), and style frames against `STYLE.md`.
- **Voiceover (default: local `C:\PersonalProject\VieNeu-TTS`):** Unless the user supplies their own recording or asks for another TTS engine, generate narration with `$LIB/core/tts/tts_vieneu.py lines.json out_dir [--voice "Hải Đăng"] [--ref-audio clip.wav]` (it runs `C:\PersonalProject\VieNeu-TTS\.venv` automatically, outputs 48 kHz mono `<id>.wav` + `dur.json`, supports 25 preset voices and voice cloning). Verify with `$LIB/core/tts/asr_check.py` (supports `--lang vi` and auto-detects Vietnamese).
- **Music & SFX (repo toolchain):** Score every film using the library's native audio stack — `$LIB/core/audio/sampler.py` (97 sampled instruments in `$LIB/core/audio/instruments/`, see `core/audio/INSTRUMENTS.md`), `$LIB/core/audio/pluck.py` (11 physically modelled plucked strings), and `$LIB/core/audio/sfx.py` (procedural foley & mixing at 48 kHz).
- **Unified self-hosted fonts (no CDN / no worker-boundary flicker):** Never link live `fonts.googleapis.com` stylesheets in `index.html` at render time. Use `/core/fonts/studio.css` (self-hosted OFL `Be Vietnam Pro` 300–800 + `IBM Plex Mono` 400–700 with complete Vietnamese + Latin subsets) by default, or self-host style-specific OFL `.woff2` files in `<project>/fonts/` with `font-display: block`. Always eagerly call `face.load()` on every entry in `document.fonts` before `window.READY = true` (`core/render/page.mjs` also enforces this barrier automatically).
- **Image generation (✦ styles):** For styles marked ✦ (`"needs": ["image-generation"]` in `style.json`), you can generate or edit the required character/prop sheets directly using Antigravity's built-in `image-generator` subagent (`invoke_subagent` with `TypeName: "image-generator"`), or use `core/image/gen_image.py` (Codex CLI) / the user's own image tool. Always tell the user how many images and of what before generating, and never draw stand-in characters in code.

## What changes in skill mode

| | |
|---|---|
| Project folder | `<name>/` in the folder the user started from (lowercase letters, digits, hyphens; avoid `#` and `?` in the path). Wherever the guides say `films/<name>/`, read this folder |
| Running tools | from `$LIB`, with the project's absolute path: `cd "$LIB" && node core/render/still.mjs "<project>" 1.5 3` |
| Library files in pages | absolute URLs: `/core/lib.js`, `/node_modules/three/…` (the project is served at `/@film/`) |
| Library files in scripts and `build.sh` | `$LIB/…`, with `LIB=<path>` at the top of `build.sh`; never `../..` |
| Demo source | if `$LIB` is a sparse clone, fetch on demand with `sh "<skill base directory>/scripts/setup.sh" demo <slug>` only after `TREATMENT.md` is written, to read its techniques; it is not meant to be rendered. An Edit & Documentary style is the exception: fetch it before the treatment to use the material tools its `STYLE.md` names in `demo/tools/` (`$LIB/AGENTS.md`, "Treatment first") |

Deliver what `$LIB/DIRECTOR.md` §11 lists, in the project folder, and tell the user where it is.
