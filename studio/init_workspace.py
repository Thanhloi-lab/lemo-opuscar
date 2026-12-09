"""Bootstrap any new or existing video workspace directory on any machine from Lemo-Opuscar's studio/."""
from __future__ import annotations

import argparse
import json
import os
import platform
import shutil
import sys
from pathlib import Path

from hardware_scan import run_scan
from prepare_film import LOGO_EXTS

LIB_ROOT = Path(__file__).resolve().parent.parent


def _ensure_utf8() -> None:
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            try:
                stream.reconfigure(encoding="utf-8", errors="replace")
            except Exception:
                pass


def _lib_py_path(lib_root: Path) -> str:
    if platform.system().lower() == "windows":
        return str(lib_root / ".venv" / "Scripts" / "python.exe")
    return str(lib_root / ".venv" / "bin" / "python")


def _lib_bash_path(lib_root: Path) -> str:
    s = lib_root.as_posix()
    if len(s) >= 2 and s[1] == ":":
        return f"/{s[0].lower()}{s[2:]}"
    return s


def _build_agents_md(
    ws_name: str,
    ws_dir: Path,
    lib_root: Path,
    hw: dict,
    aspect: str,
    lang: str,
    voice_engine: str,
    voice: str,
) -> str:
    py_exe = _lib_py_path(lib_root)
    lib_sh = _lib_bash_path(lib_root)
    studio_dir = lib_root / "studio"
    cpu = hw.get("cpu") or {}
    rec = hw.get("recommendations") or {}
    gpus = hw.get("gpus") or []
    gpu_desc = ", ".join(f"{g.get('name')} ({g.get('vram_gb')} GB)" for g in gpus) or "CPU only"
    vendor = rec.get("gpu_vendor", "cpu").upper()
    pref_enc = rec.get("preferred_h264_encoder", "libx264")
    never_list = ", ".join(rec.get("never_install") or ["none"])
    prefer_list = ", ".join(f"`{x}`" for x in (rec.get("prefer_gpu_backends") or ["libx264"]))
    webgl = hw.get("playwright_webgl_renderer") or "not probed"
    size = "1080x1920" if aspect == "9:16" else "1920x1080"
    chunk = "45–75 s" if aspect == "9:16" else "60–90 s"
    srt_name = f"subtitles_{lang}.srt"

    is_win = platform.system().lower() == "windows"
    shell_hint = (
        '`& "C:\\Program Files\\Git\\bin\\sh.exe" ...`; run Python tools with `$env:PYTHONUTF8 = "1"` via `' + py_exe + "`."
        if is_win
        else f"`sh ...`; run Python tools via `{py_exe}`."
    )

    return f"""# {ws_name} — Studio Rulebook (Lemo-Opuscar)

This workspace stores videos directed and produced with **Lemo-Opuscar** (`lemo-opuscar`). Load the `opuscar-studio` skill for the detailed 7-step SOP whenever producing or editing a video.

---

## 1. Per-Video Folder, Flexible Duration & Multi-Part Layout

Every video lives in its own lowercase hyphenated folder `<workspace>/<slug>/` (e.g. `concurrency-error/`), initialized with:

```text
"{py_exe}" "{studio_dir / 'new_video.py'}" <slug> --title "<Title>" --dir "{ws_dir}"
```

- **Flexible duration (no hard 60–90 s cap):** Never truncate depth to fit 60–90 s. Let the script determine total length (`duration_policy: "flexible"`).
- **Multi-part structure for longer scripts:** When a script exceeds ~90–120 s or splits cleanly into chapters, use `--parts N` or `--add-part <part-slug> --parent <film_dir>`:
  - Parent folder `<slug>/` holds master `video.json` (`structure: "multi-part"`, `parts: [...]`), master `SCRIPT.md`, `style-options.jpg`, optional shared `logos/`, and merged outputs (`<slug>.mp4`, `{srt_name}`, `poster.jpg`, `CREDITS`).
  - **Each part lives in its own isolated subfolder** `<slug>/parts/part-01/`, `parts/part-02/`, ... (`{chunk}` chunk target) as a standalone Lemo-Opuscar project (`video.json`, `SCRIPT.md`, `TREATMENT.md`, `lines.json`, `voices/`, `timing.json`, `karaoke_cues.json`, `index.html`, `mix.py`, `build.sh`, `part-XX.mp4`, `{srt_name}`, `poster.jpg`, `CREDITS`).
  - Unset `style` / `subtitle.colors` in a part inherit from parent `<slug>/video.json` via `studio/prepare_film.py`.
  - **Standalone + continuous multi-part rule:**
    - *Standalone completeness:* Every part MUST work as a self-contained video on its own (≤ 3 s hook, complete core explanation, resolved closing takeaway—never cut off mid-thought).
    - *Seamless merged narrative:* Never use jarring meta-recaps (*"Chào mừng quay lại phần 2"*); close parts `1..N-1` with a natural conceptual bridge into the next part's opener.
    - *Visual/audio continuity & seam transitions:* Keep shared style, palette, voice, logo, and compatible musical energy across parts. Leave a **`0.5–0.8 s` speech-free visual/music hold** at the tail of parts `1..N-1` and head of parts `2..N` so `studio/merge_parts.py` blends parts cleanly (`xfade` + `acrossfade`, default `fade` `0.5 s`, configurable to `dissolve`/`smoothleft`/`cut`) while shifting `{srt_name}` timestamps accurately.

Workspace defaults in `video.json` (overridable per video):
- **Format:** `{aspect}` (`{size}`, `24 fps`, flexible length; `{chunk}` per-part chunk target).
- **Voice:** `{voice_engine}` (default voice `"{voice}"`, `lang: "{lang}"`).
- **Subtitles:** `karaoke-burnin` (3-state contrast-aware) + export `{srt_name}`.
- **Brand logo:** `top-left` corner (enabled automatically when logo files exist).

---

## 2. Mandatory 7-Step Pipeline & 3 User Checkpoints

Follow this exact order; **never skip Checkpoints 1, 2, or 3**:

1. **Idea → Brief:** Clarify angle, audience level, examples/logos, format, and **MANDATORY compute mode choice via `ask_question`** (`local` vs `hybrid-colab`: offload `render,mux`, `voice,asr`, or `all` to Google Colab); create `<slug>/` + `video.json` via `studio/new_video.py --compute ... --offload ...`.
2. **Script → Parallel Review → Revise:** Write `<slug>/SCRIPT.md`. Launch `opuscar-script-reviewer` and `opuscar-fact-checker` **in parallel**. Apply fixes. Split into `parts/part-XX/` if multi-part.
   - 🛑 **CHECKPOINT 1 (Script + Review Mode Choice):** Present the revised script, runtime estimate, proposed part split (if multi-part), and ask the user to approve the script AND pick the review mode for Steps 3–7:
     - `interactive` *(default)*: stop for user approval at Checkpoint 2 (Style) and Checkpoint 3 (Look Proof).
     - `autonomous-cross-model`: no user stops at Checkpoints 2–3; spawn an independent cross-model reviewer (`cross-reviewer` on a **different model**, e.g. Carbon reviewing Neon) to decide Gates 2, 3, and 4 autonomously, logging every round to `<slug>/REVIEW_LOG.md`.
3. **Style Analysis & Sample Board:** Invoke `opuscar-style-advisor` to pick 4 styles (`~/lemo-my-styles/` + 99 library styles) and render `<slug>/style-options.jpg`.
   - 🛑 **CHECKPOINT 2 (`interactive`) / Gate 2 (`autonomous-cross-model`):** In `interactive` mode, show `style-options.jpg` + pros/cons in an Artifact and wait for user choice. In `autonomous-cross-model`, let `cross-reviewer` lock the style. Update `video.json` and run `studio/prepare_film.py`.
4. **Treatment & Look Proof:** Write `TREATMENT.md` **before** opening the style's `DEMO.md` or demo code (Edit & Documentary exception applies). Render ≥ 3 style frames and verify against `STYLE.md`.
   - 🛑 **CHECKPOINT 3 (`interactive`) / Gate 3 (`autonomous-cross-model`):** In `interactive` mode, show style frames in an Artifact and wait for approval. In `autonomous-cross-model`, let `cross-reviewer` approve or request fixes (max 2 auto-revision rounds before escalating to the user).
5. **Voice, Pronunciation & Karaoke Timing:** Scan scripts (`vieneu-pronunciation` when using VieNeu-TTS). If `voice`/`asr` is offloaded in `video.json` (`compute.offload`), prepare `lines.json`, and run `studio/colab_run.py <slug>/ --stage voice --gpu T4` (`google-colab-cli` auto pack/upload/run/download/stop/unpack; browser fallback: `colab_pack.py` + `colab/render_on_colab.ipynb`) before `timing.json` + `studio/karaoke.py`. Otherwise run `voices/` + `asr_check.py` (`words.json`), lock `timing.json`, and run `studio/karaoke.py` → `karaoke_cues.json` + `{srt_name}`.
6. **Produce, Score, Mix & Render:** Compose animations (importing `./.runtime/overlay.js`), score music/SFX (`sampler.py`, `pluck.py`, `sfx.py`), verify stills + `readcheck.mjs` locally. If `render`/`mux` is offloaded in `compute.offload`, run `studio/colab_run.py <slug>/ --stage render --gpu T4` (`google-colab-cli` auto pack/upload/render/download/stop/unpack; browser fallback: `colab_pack.py` + `colab/render_on_colab.ipynb`) instead of running `video.mjs`/`mux.sh` locally. Otherwise run `build.sh` (`prepare_film.py --strict-contrast` → `karaoke.py` → `events.mjs` → `video.mjs` → `mix.py` → `mux.sh` at `-14 LUFS`), and run `studio/merge_parts.py <slug>/` (`--encoder auto` uses `{pref_enc}`) for multi-part projects (`RENDER_SLOTS={rec.get('parallel_render_slots', 2)}`).
7. **QA & Delivery:** Render contact sheet + 0.25s karaoke transition frames, run `opuscar-video-qa` (and Gate 4 of `cross-reviewer` when `autonomous-cross-model`), fix findings in one pass, verify deliverables, and update `{ws_dir / 'README.md'}`.

---

## 3. Studio Subagents

Subagents live in `{lib_root / 'plugin' / 'agents'}` (and the installed plugin):
`opuscar-script-reviewer`, `opuscar-fact-checker`, `opuscar-style-advisor`, `opuscar-video-qa`, `opuscar-cross-reviewer`.
If any is not pre-registered in the active session, read its `.md` file and register with `define_subagent` (`EnableWriteTools: true` only for `opuscar-style-advisor`) before `invoke_subagent`. Never use `scene-flow` subagents for Lemo-Opuscar films.

---

## 4. Contrast-Aware 3-State Karaoke Subtitles

- Burned in at the bottom safe zone (1–2 lines) and driven deterministically by `karaoke_cues.json` via `./.runtime/overlay.js`.
- **3-State progression:** `upcoming` → `active` (style-matched accent + `1.06×` scale) → `spoken`, inside a translucent backing pill.
- **No hardcoded colors:** Never put muted grey text on grey/mid-tone backgrounds. All 3 states MUST adapt to `style.background_tone` (`dark`/`light`/`mixed`) and pass `studio/prepare_film.py --strict-contrast` (**WCAG ≥ 4.5:1**).
- `studio/karaoke.py` aligns Whisper `words.json` back onto clean script `text` so technical terms retain exact spelling. Export external `{srt_name}` (never `<slug>.srt` when burned in).

---

## 5. Brand Logo Rule (`top-left` + 3-Tier Override)

- `studio/prepare_film.py` resolves logos in 3-tier order:
  1. `<part_dir>/logos/` (`part-override`, inside `parts/<part>/`)
  2. `<film_dir>/logos/` (`video-override`)
  3. `{ws_dir / 'assets' / 'logos'}` (`parent-default`)
- If no logo exists anywhere yet, logo rendering is cleanly disabled (`logo.enabled: false`).
- Always run `studio/prepare_film.py` before rendering so `.runtime/logo.*`, `.runtime/overlay.js`, and `.runtime/runtime_manifest.json` exist inside `<film_dir>/.runtime/` (required by `serve.mjs` `/@film/`).

---

## 6. Voice & Editorial Standards

- Default narration (`vi`): local `VieNeu-TTS` (`$LIB/core/tts/tts_vieneu.py`, default `"{voice}"`), scanned with `vieneu-pronunciation` (`tune.py --scan SCRIPT.md` → `~/.vieneu/glossary.json` or `say` in `lines.json`). For `en`/`zh`, use `tts.py` / `tts_zh.py`.
- **Hook in ≤ 3 s:** No slow greetings or logo intro animations. Resolve the hook cleanly at the end; no default "like/subscribe" CTA.
- **Code & diagrams:** Keep code snippets **≤ 10 lines**, highlight critical lines, and ensure mobile-legible font sizes.
- **Unified Self-Hosted Fonts (Zero Worker-Boundary Font Flicker):**
  - **Never** link live `https://fonts.googleapis.com/...` CDN URLs in film pages at render time.
  - Default unified font stack: link `<link rel="stylesheet" href="/core/fonts/studio.css">` (self-hosted OFL **`Be Vietnam Pro`** `300–800` + **`IBM Plex Mono`** `400–700`, full Vietnamese + Latin coverage; auto-loaded by `./.runtime/overlay.js`). Any style-specific extra font must also be self-hosted in `<film_dir>/fonts/` with `font-display: block`.
  - Always force-load every declared `FontFace` (`await Promise.all([...document.fonts].map(f => f.load().catch(() => {{}})))`) before setting `window.READY = true` (never rely on `document.fonts.ready` alone).

---

## 7. Machine Paths & Deliverables

- **Library root (`$LIB`):** `{lib_root}` (Git Bash `{lib_sh}`). Never modify `$LIB/core/` or `$LIB/styles/`.
- **Shell & Python:** {shell_hint}
- **Skill-mode URLs & `build.sh`:** Pages load `/core/lib.js`, `/node_modules/...`, and `./.runtime/overlay.js`. `build.sh` sets `LIB=${{LIB:-{lib_sh}}}` and runs `node core/render/...` from `$LIB`.
- **No LemoLab watermark/credit** in any user film.
- **Deliverables per `<slug>/` (`DIRECTOR.md` §11):** `<slug>.mp4` (~`-14 LUFS`), `poster.jpg`, `{srt_name}`, `TREATMENT.md`, `CREDITS`, `video.json`, `build.sh`, source code (plus `REVIEW_LOG.md` when `autonomous-cross-model` was used).

---

## 8. Hardware Profile & GPU-First Policy (`hardware.json`)

Machine hardware profile is cached in `{ws_dir / 'hardware.json'}` (refresh anytime via `studio/hardware_scan.py`):
- **CPU / RAM:** {cpu.get('name')} ({cpu.get('cores')}C/{cpu.get('threads')}T) · {hw.get('ram_gb')} GB RAM
- **GPU(s):** {gpu_desc} (Primary vendor: **{vendor}**)
- **Playwright WebGL2:** `{webgl}`
- **GPU-First Rule (never fall back blindly to CPU when CUDA is absent):**
  - **FFmpeg encoding/merging:** `studio/merge_parts.py --encoder auto` prefers **`{pref_enc}`** ({prefer_list}). Keep `$LIB/core/` untouched.
  - **WebGL2 / Three.js:** Never force `LEMO_ANGLE=swiftshader` when hardware WebGL is active.
  - **New custom ML/vision packages (project venvs only):** Prefer {prefer_list}. Never install incompatible backends (`{never_list}`).

---

## 9. Worker Spawning & Autonomous Cross-Model Review

- **Parallel subagents (`invoke_subagent`):** Run independent work in parallel (Step 2 review + fact-check, disjoint `parts/part-XX/` builds). Cap concurrent full `video.mjs` renders at `RENDER_SLOTS={rec.get('parallel_render_slots', 2)}` with `--workers {rec.get('parallel_render_workers', 3)}` (`--workers {rec.get('solo_render_workers', 6)}` for solo render). Never let two workers edit the same file.
- **Autonomous Cross-Model Reviewer (`swarm`):** Only when `review.mode == "autonomous-cross-model"` is selected by the user at Checkpoint 1 (or in `video.json`), follow `opuscar-studio` skill to spawn `cross-reviewer` via `swarm` pinned to a **distinct model** from the Producer (e.g., Carbon reviewing Neon), run Gates 2/3/4 (max 2 auto-revisions/gate), log to `<slug>/REVIEW_LOG.md`, and `kill` the worker after Gate 4 approves. Never spawn `swarm` when `review.mode == "interactive"`.
"""


def _build_readme_md(ws_name: str, ws_dir: Path, lib_root: Path, hw: dict, catalog_rows: str) -> str:
    py_exe = _lib_py_path(lib_root)
    studio_dir = lib_root / "studio"
    rec = hw.get("recommendations") or {}
    gpus = hw.get("gpus") or []
    gpu_desc = ", ".join(f"{g.get('name')} ({g.get('vram_gb')} GB)" for g in gpus) or "CPU only"
    pref_enc = rec.get("preferred_h264_encoder", "libx264")
    is_win = platform.system().lower() == "windows"
    py_prefix = f'$env:PYTHONUTF8 = "1"\n$PY = "{py_exe}"\n$STUDIO = "{studio_dir}"' if is_win else f'PY="{py_exe}"\nSTUDIO="{studio_dir}"'
    var_py = "$PY"
    var_st = "$STUDIO"
    sh_cmd = (
        f'& "C:\\Program Files\\Git\\bin\\sh.exe" "{ws_dir}\\<slug>\\build.sh"'
        if is_win
        else f'sh "{ws_dir}/<slug>/build.sh"'
    )

    return f"""# {ws_name}

Workspace sản xuất video với **Lemo-Opuscar** (`{lib_root}`).

## Cấu trúc thư mục

- `<slug>/` — Thư mục riêng cho từng video (chữ thường, số, gạch ngang; ví dụ: `concurrency-error/`).
  - `video.json`: cấu hình định dạng, style, giọng đọc, karaoke, review mode và merge.
  - `parts/part-01/`, `parts/part-02/`, ... *(khi kịch bản dài > ~90–120 s)*: mỗi phần nằm trong folder độc lập (xem riêng lẻ vẫn trọn vẹn, giữ đệm `0.5–0.8 s` đầu/cuối để ghép qua `studio/merge_parts.py` có chuyển cảnh xuyên suốt).
  - `logos/` *(tùy chọn)*: đặt logo riêng nếu video/phần này không dùng logo mặc định ở thư mục cha (`parts/part-XX/logos/` → `<slug>/logos/` → `assets/logos/`).
- `assets/logos/` — Logo mặc định đặt ở góc trên-trái màn hình.
- `hardware.json` — Hồ sơ phần cứng máy hiện tại (**{gpu_desc}**, preferred encoder: `{pref_enc}`).

## Quy trình 7 bước & Chế độ Review

| Bước | Hoạt động | Subagent / Công cụ | Điểm dừng |
| :--- | :--- | :--- | :--- |
| **1. Ý tưởng → Brief** | Làm rõ góc tiếp cận, tạo `<slug>/` + `video.json` | `studio/new_video.py` | — |
| **2. Kịch bản & Phản biện** | Viết `SCRIPT.md` → Review & Fact-check song song → Sửa | `opuscar-script-reviewer` + `opuscar-fact-checker` | **Dừng 1: Duyệt kịch bản & chọn chế độ review** |
| **3. Phân tích & Chọn Style** | Gợi ý 4 style + ghép bảng ảnh mẫu 2×2 | `opuscar-style-advisor` + `studio/style_sheet.py` | **Dừng 2** (`interactive`) / **Gate 2** (`cross-reviewer`) |
| **4. Đạo diễn & Look** | Viết `TREATMENT.md` → Render style frames | `node core/render/still.mjs` | **Dừng 3** (`interactive`) / **Gate 3** (`cross-reviewer`) |
| **5. Voice & Karaoke Sync** | Quét phát âm → TTS → `asr_check` → Karaoke cues | `tts_vieneu.py` / `tts.py`, `studio/karaoke.py` | — |
| **6. Dựng phim & Mix** | Animation + `./.runtime/overlay.js` + Nhạc/SFX → `-14 LUFS` | `build.sh`, `studio/prepare_film.py`, `studio/merge_parts.py` | — |
| **7. QA & Bàn giao** | Kiểm tra contact sheet, tương phản karaoke, logo, SRT | `opuscar-video-qa` / **Gate 4** (`cross-reviewer`) | Bàn giao |

## Danh mục video

| Slug | Tiêu đề | Style | Tỉ lệ / FPS | Ngôn ngữ | Trạng thái |
| :--- | :--- | :--- | :--- | :--- | :--- |
{catalog_rows}

## Lệnh nhanh

```text
{py_prefix}
```

- **Khởi tạo video mới (hoặc chia sẵn `N` phần):**
  ```text
  {var_py} "{var_st}/new_video.py" concurrency-error --title "Concurrency Error" --dir "{ws_dir}"
  {var_py} "{var_st}/new_video.py" concurrency-error --title "Concurrency Error" --parts 3 --dir "{ws_dir}"
  {var_py} "{var_st}/new_video.py" --add-part part-04 --parent "{ws_dir}/concurrency-error"
  ```
- **Gộp các phần có chuyển cảnh (`--encoder auto` dùng `{pref_enc}`):**
  ```text
  {var_py} "{var_st}/merge_parts.py" "{ws_dir}/concurrency-error"
  ```
- **Chuẩn bị logo & kiểm tra tương phản karaoke:**
  ```text
  {var_py} "{var_st}/prepare_film.py" "{ws_dir}/concurrency-error" --strict-contrast
  ```
- **Ghép bảng ảnh mẫu 2×2 từ các style:**
  ```text
  {var_py} "{var_st}/style_sheet.py" dark-keynote blueprint chalkboard watercolor --out "{ws_dir}/concurrency-error/style-options.jpg"
  ```
- **Quét lại phần cứng máy (`hardware.json`):**
  ```text
  {var_py} "{var_st}/hardware_scan.py" --out "{ws_dir}/hardware.json"
  ```
- **Render toàn bộ một video:**
  ```text
  {sh_cmd}
  ```
"""


def _extract_existing_catalog(readme_path: Path) -> str:
    default_row = "| — | — | — | — | — | Chưa có video |"
    if not readme_path.is_file():
        return default_row
    lines = readme_path.read_text(encoding="utf-8-sig").splitlines()
    rows: list[str] = []
    in_table = False
    for ln in lines:
        if ln.strip().startswith("| Slug |"):
            in_table = True
            continue
        if in_table:
            if ln.strip().startswith("| :---"):
                continue
            if ln.strip().startswith("|"):
                rows.append(ln)
            elif rows:
                break
    return "\n".join(rows) if rows else default_row


def init_workspace(
    ws_dir: Path,
    name: str = "",
    logos_dir: Path | None = None,
    aspect: str = "16:9",
    lang: str = "vi",
    voice: str = "",
    skip_playwright: bool = False,
    force: bool = False,
) -> dict:
    ws_dir = ws_dir.resolve()
    ws_dir.mkdir(parents=True, exist_ok=True)
    ws_name = name.strip() or ws_dir.name

    assets_logos = ws_dir / "assets" / "logos"
    assets_logos.mkdir(parents=True, exist_ok=True)
    copied_logos = 0
    if logos_dir is not None:
        if not logos_dir.is_dir():
            raise FileNotFoundError(f"Logos source folder not found: {logos_dir}")
        for p in sorted(logos_dir.iterdir()):
            if p.is_file() and p.suffix.lower() in LOGO_EXTS:
                shutil.copy2(p, assets_logos / p.name)
                copied_logos += 1

    hw = run_scan(lib_dir=LIB_ROOT, skip_playwright=skip_playwright)
    hw_path = ws_dir / "hardware.json"
    hw_path.write_text(json.dumps(hw, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    def_engine = "vieneu" if lang == "vi" else ("edge-tts" if lang == "zh" else "kokoro")
    def_voice = voice.strip() or ("Hải Đăng" if lang == "vi" else ("zh-CN-XiaoxiaoNeural" if lang == "zh" else "af_bella"))

    agents_path = ws_dir / "AGENTS.md"
    readme_path = ws_dir / "README.md"
    gitignore_path = ws_dir / ".gitignore"
    assets_readme = ws_dir / "assets" / "README.md"

    catalog_rows = _extract_existing_catalog(readme_path)

    if force or not agents_path.exists():
        agents_path.write_text(
            _build_agents_md(ws_name, ws_dir, LIB_ROOT, hw, aspect, lang, def_engine, def_voice),
            encoding="utf-8",
        )
    if force or not readme_path.exists():
        readme_path.write_text(
            _build_readme_md(ws_name, ws_dir, LIB_ROOT, hw, catalog_rows),
            encoding="utf-8",
        )
    if force or not gitignore_path.exists():
        gitignore_path.write_text(
            "# Machine-local hardware profile & staging\nhardware.json\n**/.runtime/\n\n"
            "# Render & intermediate outputs\n**/out/\n**/stills/\n**/.cache/\n\n"
            "# Local caches & dependencies\n**/__pycache__/\n*.pyc\n**/node_modules/\n**/.venv/\n*.tmp\n\n"
            "# OS files\n.DS_Store\nThumbs.db\n",
            encoding="utf-8",
        )
    if force or not assets_readme.exists():
        assets_readme.write_text(
            "# Shared Assets (`assets/`)\n\n"
            "- `logos/`: Place default brand logos here (`*-transparent.svg` for dark backgrounds, "
            "`*-dark-ink.svg` for light backgrounds, or a badge `logo.svg` for mixed backgrounds).\n"
            "- Per-video overrides go in `<slug>/logos/` or `<slug>/parts/part-XX/logos/`.\n"
            "- If no logo exists anywhere, `studio/prepare_film.py` disables the logo cleanly.\n",
            encoding="utf-8",
        )

    return {
        "workspace": str(ws_dir),
        "hardware_json": str(hw_path),
        "copied_logos": copied_logos,
        "gpu_vendor": (hw.get("recommendations") or {}).get("gpu_vendor"),
        "preferred_h264_encoder": (hw.get("ffmpeg") or {}).get("preferred_h264_encoder"),
    }


def main() -> int:
    _ensure_utf8()
    ap = argparse.ArgumentParser(description="Bootstrap a Lemo-Opuscar video workspace on this machine.")
    ap.add_argument("workspace_dir", help="Target directory for storing videos")
    ap.add_argument("--name", default="", help="Workspace display name (default: folder name)")
    ap.add_argument("--logos", default="", help="Optional folder containing default channel logos to copy")
    ap.add_argument("--aspect", choices=("16:9", "9:16"), default="16:9")
    ap.add_argument("--lang", default="vi")
    ap.add_argument("--voice", default="")
    ap.add_argument("--skip-playwright", action="store_true")
    ap.add_argument("--force", action="store_true", help="Overwrite AGENTS.md / README.md / .gitignore if present")
    args = ap.parse_args()

    res = init_workspace(
        Path(args.workspace_dir),
        name=args.name,
        logos_dir=Path(args.logos).resolve() if args.logos else None,
        aspect=args.aspect,
        lang=args.lang,
        voice=args.voice,
        skip_playwright=args.skip_playwright,
        force=args.force,
    )
    print(f"Workspace initialized: {res['workspace']}")
    print(f"Hardware profile: {res['hardware_json']} (gpu={res['gpu_vendor']}, h264={res['preferred_h264_encoder']})")
    if res["copied_logos"]:
        print(f"Copied {res['copied_logos']} default logos into assets/logos/")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
