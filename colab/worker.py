"""Remote worker executed on a Google Colab VM via `colab exec -f colab/worker.py`.

Reads job configuration from environment variables (injected via `colab exec --env KEY=VALUE`):
  BUNDLE_PATH       Path to uploaded zip bundle on the VM (default: /content/job.zip)
  OUT_ZIP_PATH      Path where output archive will be written (default: /content/out.zip)
  STAGE_OVERRIDE    auto | voice | render | all (default: auto, reads colab_job.json)
  REPO_URL          Lemo-Opuscar git repo URL (default: https://github.com/Thanhloi-lab/lemo-opuscar.git)
  WORKERS           Parallel browser workers for video.mjs (default: 2)
  USE_NVENC         1 to probe/use h264_nvenc on NVIDIA GPUs, 0 to force libx264 (default: 1)
  ANGLE_BACKEND     auto | egl | swiftshader (default: auto)
  FETCH_INSTRUMENTS Space-separated instrument libraries to prefetch (default: "")
  VIENEU_REPO       Fallback git URL for VieNeu-TTS if PyPI install fails
"""
from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import sys
import time
import zipfile
from pathlib import Path


def log(msg: str) -> None:
    print(f"[lemo-colab] {msg}", flush=True)


def run(cmd: str, cwd: Path | str | None = None, env: dict[str, str] | None = None, check: bool = True) -> int:
    log(f"$ {cmd}")
    merged_env = os.environ.copy()
    if env:
        merged_env.update(env)
    proc = subprocess.Popen(
        cmd,
        shell=True,
        cwd=str(cwd) if cwd else None,
        env=merged_env,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        encoding="utf-8",
        errors="replace",
        bufsize=1,
    )
    assert proc.stdout is not None
    for line in proc.stdout:
        s = line.rstrip("\r\n")
        if s:
            print(s, flush=True)
    proc.wait()
    if check and proc.returncode != 0:
        raise RuntimeError(f"Command failed (exit {proc.returncode}): {cmd}")
    return proc.returncode


def main() -> None:
    t_total = time.time()

    bundle_path = Path(os.environ.get("BUNDLE_PATH", "/content/job.zip"))
    out_zip_path = Path(os.environ.get("OUT_ZIP_PATH", "/content/out.zip"))
    stage_override = os.environ.get("STAGE_OVERRIDE", "auto").strip().lower() or "auto"
    default_repo = os.environ.get("REPO_URL", "https://github.com/Thanhloi-lab/lemo-opuscar.git").strip()
    workers = max(1, int(os.environ.get("WORKERS", "2")))
    use_nvenc = os.environ.get("USE_NVENC", "1").strip().lower() not in {"0", "false", "no"}
    angle_backend = os.environ.get("ANGLE_BACKEND", "auto").strip().lower() or "auto"
    fetch_instruments = os.environ.get("FETCH_INSTRUMENTS", "").strip()
    vieneu_repo = os.environ.get("VIENEU_REPO", "https://github.com/pnnbao97/VieNeu-TTS.git").strip()

    lib_dir = Path("/content/lemo-opuscar")
    work_root = Path("/content/work")

    # 1. Extract bundle
    if not bundle_path.exists():
        raise FileNotFoundError(f"Job bundle not found at {bundle_path}")
    if work_root.exists():
        shutil.rmtree(work_root)
    work_root.mkdir(parents=True, exist_ok=True)

    log(f"Extracting bundle {bundle_path} -> {work_root}")
    if bundle_path.is_file() and bundle_path.suffix.lower() == ".zip":
        with zipfile.ZipFile(bundle_path, "r") as zf:
            zf.extractall(work_root)
        manifest_files = list(work_root.rglob("colab_job.json"))
        if manifest_files:
            project_dir = manifest_files[0].parent
        else:
            children = [d for d in work_root.iterdir() if d.is_dir()]
            project_dir = children[0] if len(children) == 1 else work_root
    elif bundle_path.is_dir():
        project_dir = work_root / bundle_path.name
        shutil.copytree(bundle_path, project_dir)
    else:
        raise ValueError(f"Unsupported bundle path: {bundle_path}")

    job: dict = {}
    if (project_dir / "colab_job.json").is_file():
        job = json.loads((project_dir / "colab_job.json").read_text(encoding="utf-8-sig"))

    slug = job.get("slug") or project_dir.name
    stage = job.get("stage", "render") if stage_override == "auto" else stage_override
    structure = job.get("structure") or ("multi-part" if (project_dir / "parts").is_dir() else "single")
    parts = job.get("parts") or (
        [p.name for p in sorted((project_dir / "parts").iterdir()) if p.is_dir()]
        if (project_dir / "parts").is_dir()
        else []
    )
    log(f"Project: {slug} | structure={structure} | parts={parts} | stage={stage}")

    # 2. Check GPU, Node 20+, FFmpeg 7+, repo & deps
    has_gpu = subprocess.run("nvidia-smi", shell=True).returncode == 0
    if not has_gpu:
        log("Warning: no NVIDIA CUDA GPU detected (CPU runtime).")

    node_ver = subprocess.getoutput("node -v 2>/dev/null").strip()
    nm = re.match(r"v(\d+)", node_ver)
    if not nm or int(nm.group(1)) < 20:
        run("curl -fsSL https://deb.nodesource.com/setup_22.x | bash - && apt-get install -y -qq nodejs")
    log(f"Node: {subprocess.getoutput('node -v').strip()}")

    ff_ver = subprocess.getoutput("ffmpeg -version 2>/dev/null | head -n 1").strip()
    fm = re.search(r"version (?:n)?(\d+)\.", ff_ver)
    if not fm or int(fm.group(1)) < 7:
        log("Installing FFmpeg 7.1 static build (Colab driver-compatible NVENC)...")
        rc = run(
            "wget -qO /tmp/ffmpeg.tar.xz https://github.com/BtbN/FFmpeg-Builds/releases/download/latest/ffmpeg-n7.1-latest-linux64-gpl.tar.xz && "
            "tar -xf /tmp/ffmpeg.tar.xz -C /tmp && "
            "cp /tmp/ffmpeg-n7.1-latest-linux64-gpl/bin/ffmpeg /usr/local/bin/ffmpeg && "
            "cp /tmp/ffmpeg-n7.1-latest-linux64-gpl/bin/ffprobe /usr/local/bin/ffprobe && "
            "chmod +x /usr/local/bin/ffmpeg /usr/local/bin/ffprobe",
            check=False,
        )
        if rc != 0:
            rc = run(
                "wget -qO /tmp/ffmpeg.tar.xz https://github.com/BtbN/FFmpeg-Builds/releases/download/latest/ffmpeg-master-latest-linux64-gpl.tar.xz && "
                "tar -xf /tmp/ffmpeg.tar.xz -C /tmp && "
                "cp /tmp/ffmpeg-master-latest-linux64-gpl/bin/ffmpeg /usr/local/bin/ffmpeg && "
                "cp /tmp/ffmpeg-master-latest-linux64-gpl/bin/ffprobe /usr/local/bin/ffprobe && "
                "chmod +x /usr/local/bin/ffmpeg /usr/local/bin/ffprobe",
                check=False,
            )
        if rc != 0:
            run(
                "wget -qO /tmp/ffmpeg-js.tar.xz https://johnvansickle.com/ffmpeg/releases/ffmpeg-release-amd64-static.tar.xz && "
                "mkdir -p /tmp/ffjs && tar -xf /tmp/ffmpeg-js.tar.xz -C /tmp/ffjs --strip-components=1 && "
                "cp /tmp/ffjs/ffmpeg /tmp/ffjs/ffprobe /usr/local/bin/ && chmod +x /usr/local/bin/ffmpeg /usr/local/bin/ffprobe"
            )
    log(f"FFmpeg: {subprocess.getoutput('ffmpeg -version | head -n 1').strip()}")

    target_repo = (job.get("repo_url") or default_repo).strip()
    if not (lib_dir / ".git").is_dir():
        run(f'git clone --depth 1 "{target_repo}" "{lib_dir}"')
    else:
        run("git pull --ff-only", cwd=lib_dir, check=False)

    tiers = ["deps"]
    if stage in ("voice", "all"):
        tiers.append("voice")
    uses_pluck = any("pluck" in p.read_text(encoding="utf-8", errors="ignore") for p in project_dir.rglob("mix.py"))
    if stage in ("render", "all") and uses_pluck:
        tiers.append("music")
    run("sh plugin/skills/lemo-opuscar/scripts/setup.sh " + " ".join(tiers), cwd=lib_dir)

    if stage in ("render", "all"):
        run("node node_modules/playwright-core/cli.js install-deps chromium-headless-shell", cwd=lib_dir, check=False)

    if fetch_instruments:
        for lib_name in fetch_instruments.split():
            run(f"sh tools/fetch.sh instruments {lib_name}", cwd=lib_dir)

    py_bin = str(lib_dir / ".venv" / "bin" / "python")

    # Probe NVENC
    encoder = "libx264"
    if use_nvenc and has_gpu:
        rc = subprocess.run(
            "ffmpeg -y -loglevel error -f lavfi -i color=c=black:s=320x240:d=0.1 -c:v h264_nvenc -f null -",
            shell=True,
        ).returncode
        if rc == 0:
            encoder = "h264_nvenc"
    log(f"Selected video encoder: {encoder}")

    # Probe WebGL ANGLE backend (egl vs swiftshader)
    selected_angle = angle_backend
    if selected_angle == "auto":
        if has_gpu and stage in ("render", "all"):
            probe_js = (
                "import { chromium } from 'playwright-core';"
                "const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=egl','--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage','--enable-gpu','--ignore-gpu-blocklist'] });"
                "const p = await b.newPage();"
                "const r = await p.evaluate(() => { const c = document.createElement('canvas'); const g = c.getContext('webgl2')||c.getContext('webgl'); if (!g) return 'none'; const e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'webgl-ok'; });"
                "await b.close(); console.log(r);"
            )
            out = subprocess.getoutput(f'cd "{lib_dir}" && node --input-type=module -e "{probe_js}"').strip()
            log(f"EGL WebGL probe: {out}")
            if out and "none" not in out.lower() and "error" not in out.lower() and "swiftshader" not in out.lower():
                selected_angle = "egl"
            else:
                selected_angle = "swiftshader"
        else:
            selected_angle = "swiftshader"
    log(f"Selected LEMO_ANGLE: {selected_angle}")

    # 3. Stage A — Voice & ASR
    def run_voice_target(target_dir: Path, cfg: dict) -> None:
        lines_path = target_dir / "lines.json"
        if not lines_path.is_file():
            log(f"Skip voice for {target_dir.name}: no lines.json")
            return
        voices_dir = target_dir / "voices"
        voices_dir.mkdir(parents=True, exist_ok=True)

        vcfg = cfg.get("voice") or (job.get("voice") or {})
        engine = (vcfg.get("engine") or "vieneu").lower()
        voice_name = vcfg.get("voice") or "Hải Đăng"
        lang = vcfg.get("lang") or "vi"
        ref_audio = vcfg.get("ref_audio")

        if engine == "vieneu":
            has_vn = subprocess.run(f'"{py_bin}" -c "import vieneu"', shell=True).returncode == 0
            if not has_vn:
                run(f'"{py_bin}" -m pip install -q vieneu', check=False)
                has_vn = subprocess.run(f'"{py_bin}" -c "import vieneu"', shell=True).returncode == 0
            if not has_vn:
                vn_dir = Path("/content/VieNeu-TTS")
                if not vn_dir.is_dir():
                    run(f'git clone --depth 1 "{vieneu_repo}" "{vn_dir}"')
                run(f'"{py_bin}" -m pip install -q -e "{vn_dir}"', check=False)
                has_vn = subprocess.run(f'"{py_bin}" -c "import vieneu"', shell=True).returncode == 0
                if not has_vn:
                    run(
                        f'"{py_bin}" -m pip install -q -r "{vn_dir}/requirements.txt" && '
                        f'"{py_bin}" -m pip install -q --no-deps -e "{vn_dir}"'
                    )
            cmd = f'"{py_bin}" core/tts/tts_vieneu.py "{lines_path}" "{voices_dir}" --voice "{voice_name}"'
            if ref_audio:
                ra = Path(ref_audio)
                if not ra.is_absolute():
                    ra = target_dir / ra
                if ra.is_file():
                    cmd += f' --ref-audio "{ra}"'
            run(cmd, cwd=lib_dir, env={"VIENEU_TTS_DIR": "/content/VieNeu-TTS"})
        elif engine == "kokoro":
            run(f'"{py_bin}" core/tts/tts.py "{lines_path}" "{voices_dir}"', cwd=lib_dir)
        elif engine == "edge-tts":
            run(f'"{py_bin}" core/tts/tts_zh.py "{lines_path}" "{voices_dir}" --voice "{voice_name}"', cwd=lib_dir)
        else:
            raise ValueError(f"Unknown voice engine: {engine}")

        asr_lang = lang if lang in ("en", "vi", "zh", "ja", "ko") else "auto"
        run(f'"{py_bin}" core/tts/asr_check.py "{lines_path}" "{voices_dir}" --lang {asr_lang}', cwd=lib_dir)

    if stage in ("voice", "all"):
        if structure == "multi-part" and parts:
            for p in parts:
                pdir = project_dir / "parts" / p
                pcfg = json.loads((pdir / "video.json").read_text(encoding="utf-8-sig")) if (pdir / "video.json").is_file() else {}
                run_voice_target(pdir, pcfg)
        else:
            cfg = json.loads((project_dir / "video.json").read_text(encoding="utf-8-sig")) if (project_dir / "video.json").is_file() else {}
            run_voice_target(project_dir, cfg)
    else:
        log(f"Skipping Stage A (stage={stage})")

    # 4. Stage B — Render, Score/Mix & Mux
    render_env = {
        "LIB": str(lib_dir),
        "LEMO_NO_SANDBOX": "1",
        "LEMO_ANGLE": selected_angle,
        "LEMO_ENCODER": encoder,
        "PYTHONUTF8": "1",
    }

    def render_target(target_dir: Path, out_name: str) -> None:
        vjson = target_dir / "video.json"
        cfg = json.loads(vjson.read_text(encoding="utf-8-sig")) if vjson.is_file() else {}
        fmt = cfg.get("format") or (job.get("format") or {})
        size = fmt.get("size", "1920x1080")
        fps = int(fmt.get("fps", 24))

        if vjson.is_file():
            run(f'"{py_bin}" studio/prepare_film.py "{target_dir}" --strict-contrast', cwd=lib_dir, env=render_env)
            if (target_dir / "lines.json").is_file() and (target_dir / "voices" / "words.json").is_file() and (target_dir / "timing.json").is_file():
                lang = (cfg.get("voice") or {}).get("lang", "vi")
                run(
                    f'"{py_bin}" studio/karaoke.py "{target_dir}/lines.json" "{target_dir}/voices/words.json" "{target_dir}/timing.json" '
                    f'--out-cues "{target_dir}/karaoke_cues.json" --out-srt "{target_dir}/subtitles_{lang}.srt"',
                    cwd=lib_dir,
                    env=render_env,
                )

        build_sh = target_dir / "build.sh"
        if build_sh.is_file():
            txt = build_sh.read_text(encoding="utf-8-sig").replace("\r\n", "\n")
            txt = re.sub(r"^LIB=.*$", f'LIB="{lib_dir}"', txt, flags=re.M)
            txt = re.sub(r"--workers\s+\d+", f"--workers {workers}", txt)
            build_sh.write_text(txt, encoding="utf-8", newline="\n")
            run(f'bash "{build_sh}"', cwd=target_dir, env=render_env)
        else:
            out_dir = target_dir / "out"
            out_dir.mkdir(parents=True, exist_ok=True)
            raw_mp4 = out_dir / "video.mp4"
            final_mp4 = target_dir / f"{out_name}.mp4"
            run(f'node core/render/events.mjs "{target_dir}"', cwd=lib_dir, env=render_env)
            run(
                f'node core/render/video.mjs "{target_dir}" --fps {fps} --workers {workers} --size {size} --out "{raw_mp4}"',
                cwd=lib_dir,
                env=render_env,
            )
            mix_py = target_dir / "mix.py"
            mix_wav = out_dir / "mix.wav"
            if mix_py.is_file():
                run(f'"{py_bin}" "{mix_py}"', cwd=target_dir, env=render_env)
            if mix_wav.is_file():
                run(f'sh core/render/mux.sh "{raw_mp4}" "{mix_wav}" "{final_mp4}" {fps}', cwd=lib_dir, env=render_env)
            else:
                shutil.copy2(raw_mp4, final_mp4)
            run(
                f'node core/render/still.mjs "{target_dir}" 3 --size {size} --out "{target_dir}" --prefix poster',
                cwd=lib_dir,
                env=render_env,
            )
            poster_cand = target_dir / "poster3.jpg"
            if poster_cand.is_file():
                poster_cand.rename(target_dir / "poster.jpg")

        if (target_dir / "index.html").is_file():
            rc = run(f'node core/render/readcheck.mjs "{target_dir}" --size {size}', cwd=lib_dir, env=render_env, check=False)
            log(f"readcheck ({target_dir.name}) exit code: {rc}")

    t_render = time.time()
    if stage in ("render", "all"):
        if structure == "multi-part" and parts:
            for p in parts:
                log(f"=== Rendering part: {p} ===")
                render_target(project_dir / "parts" / p, p)
            log("=== Merging parts ===")
            merge_enc = "nvenc" if encoder == "h264_nvenc" else "cpu"
            run(f'"{py_bin}" studio/merge_parts.py "{project_dir}" --encoder {merge_enc}', cwd=lib_dir, env=render_env)
        else:
            render_target(project_dir, slug)
    else:
        log(f"Skipping Stage B (stage={stage})")
    render_elapsed = round(time.time() - t_render, 2)

    # 5. Collect outputs & create OUT_ZIP_PATH
    export_files: list[Path] = []

    def collect_outputs(root: Path) -> None:
        for sub in ("voices", "out", "stills"):
            sd = root / sub
            if sd.is_dir():
                for fp in sorted(sd.rglob("*")):
                    if fp.is_file() and ".cache" not in fp.parts and "-colab-" not in fp.name:
                        export_files.append(fp)
        for fp in sorted(root.iterdir()):
            if fp.is_file() and (
                fp.suffix.lower() in (".mp4", ".srt")
                or fp.name in ("poster.jpg", "events.json", "karaoke_cues.json", "CREDITS")
            ):
                export_files.append(fp)

    collect_outputs(project_dir)
    if (project_dir / "parts").is_dir():
        for pdir in sorted((project_dir / "parts").iterdir()):
            if pdir.is_dir():
                collect_outputs(pdir)

    result_meta = {
        "slug": slug,
        "stage": stage,
        "angle": selected_angle,
        "encoder": encoder,
        "workers": workers,
        "render_elapsed_sec": render_elapsed,
        "total_elapsed_sec": round(time.time() - t_total, 2),
        "files": sorted({f.relative_to(project_dir).as_posix() for f in export_files}),
    }
    res_path = project_dir / "colab_result.json"
    res_path.write_text(json.dumps(result_meta, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    export_files.append(res_path)

    out_zip_path.parent.mkdir(parents=True, exist_ok=True)
    tmp_zip = out_zip_path.with_suffix(".zip.part")
    seen: set[str] = set()
    with zipfile.ZipFile(tmp_zip, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for fp in export_files:
            rel = fp.relative_to(project_dir).as_posix()
            if rel in seen:
                continue
            seen.add(rel)
            zf.write(fp, arcname=f"{slug}/{rel}")
    os.replace(tmp_zip, out_zip_path)
    mb = out_zip_path.stat().st_size / (1024 * 1024)
    log(f"DONE: {out_zip_path} ({len(seen)} files, {mb:.2f} MB, total={result_meta['total_elapsed_sec']}s)")


main()
