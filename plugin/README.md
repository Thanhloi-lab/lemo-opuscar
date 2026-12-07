# Lemo-Opuscar Plugin for Antigravity

This directory is the native Antigravity plugin bundle for **Lemo-Opuscar** (`github.com/Thanhloi-lab/lemo-opuscar`, fork of `lemomo-ai/lemo-opuscar`) — 101 code-rendered film styles plus the portable **Studio** workflow (`studio/`), 6 specialized subagents (`plugin/agents/`), hardware GPU scanner, contrast-aware 3-state karaoke subtitles, and autonomous cross-model review.

## Contents

- `plugin.json` — Antigravity plugin manifest
- `agents/` — 6 studio subagents (`opuscar-script-reviewer`, `opuscar-fact-checker`, `opuscar-style-advisor`, `opuscar-visual-reviewer`, `opuscar-video-qa`, `opuscar-cross-reviewer`)
- `skills/lemo-opuscar/` — Core Lemo-Opuscar skill & `scripts/setup.sh` (with mandatory Local vs Hybrid Google Colab CLI compute-mode selection via `google-colab-cli` & `studio/colab_run.py`)
- `skills/opuscar-studio/` — 7-step studio SOP (`init_workspace.py`, multi-part standalone + continuous merging, GPU-first, automated Hybrid Colab offload via `studio/colab_run.py` + `colab/worker.py`, `swarm` cross-model review)
- `install.ps1` / `install.sh` — One-command installer for Windows / macOS / Linux

## Fresh-Machine Setup (2 Steps)

### 1. Clone & install plugin + core deps

- **Windows (PowerShell):**
  ```powershell
  git clone https://github.com/Thanhloi-lab/lemo-opuscar.git
  cd lemo-opuscar
  .\plugin\install.ps1
  & "C:\Program Files\Git\bin\sh.exe" plugin/skills/lemo-opuscar/scripts/setup.sh deps
  ```
- **macOS / Linux:**
  ```sh
  git clone https://github.com/Thanhloi-lab/lemo-opuscar.git
  cd lemo-opuscar
  sh plugin/install.sh
  sh plugin/skills/lemo-opuscar/scripts/setup.sh deps
  ```

### 2. Bootstrap any video workspace folder (with hardware scan)

- **Windows (PowerShell):**
  ```powershell
  .\.venv\Scripts\python.exe studio\init_workspace.py D:\MyVideos --logos D:\MyBrand\logos
  ```
- **macOS / Linux:**
  ```sh
  ./.venv/bin/python studio/init_workspace.py ~/Videos/MyStudio --logos ~/Brand/logos
  ```

`init_workspace.py` scans the machine's CPU/GPU/FFmpeg/WebGL (`hardware.json`) and writes `AGENTS.md`, `README.md`, and `.gitignore` into your chosen folder automatically.
