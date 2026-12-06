---
name: lemo-opuscar
description: Direct and produce a short film made entirely in code, in one of the 100 styles of the Lemo-Opuscar library (e.g. Impasto Oil Painting 油画厚涂, Watercolor Brush 水彩笔刷, Ukiyo-e 浮世绘, Satellite Briefing 卫星简报, Exploded Teardown 产品拆解). Use when the user asks for a video, film, short, promo, explainer or animation (làm video, tạo phim, hoạt hình, 视频、短片、动画、宣传片) in a named style, including explainers built from real material such as satellite imagery, laser scans, CAD files or archive scans (数据解说、科普、产品拆解), and new films cut from real archive footage and documents (剪辑纪实); when they want a film about their own topic and haven't chosen a style (help them choose); when they want to change a style into their own, make their own style from a blank page, or use a style they saved (tạo style riêng, 改风格、从空白开始、我的风格); when they start the skill without saying what they want; or when they ask which film styles there are. Not for plain editing, trimming or converting the user's existing video files.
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

## Antigravity tool conventions

- **Questions:** Use `ask_question` whenever the guides specify `ask_question` (or legacy `AskUserQuestion`). For the full 100-style list, print it in plain text and ask the user to type the style name (do not cram it into `ask_question`).
- **Visual inspection:** Use `read_file` to inspect rendered stills (`stills/t_*.jpg`), contact sheets (`sheet.py`), and style frames against `STYLE.md`.
- **Voiceover (default: local `D:\VieNeu-TTS`):** Unless the user supplies their own recording or asks for another TTS engine, generate narration with `$LIB/core/tts/tts_vieneu.py lines.json out_dir [--voice "Hải Đăng"] [--ref-audio clip.wav]` (it runs `D:\VieNeu-TTS\.venv` automatically, outputs 48 kHz mono `<id>.wav` + `dur.json`, supports 25 preset voices and voice cloning). Verify with `$LIB/core/tts/asr_check.py` (supports `--lang vi` and auto-detects Vietnamese).
- **Music & SFX (repo toolchain):** Score every film using the library's native audio stack — `$LIB/core/audio/sampler.py` (97 sampled instruments in `$LIB/core/audio/instruments/`, see `core/audio/INSTRUMENTS.md`), `$LIB/core/audio/pluck.py` (11 physically modelled plucked strings), and `$LIB/core/audio/sfx.py` (procedural foley & mixing at 48 kHz).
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
