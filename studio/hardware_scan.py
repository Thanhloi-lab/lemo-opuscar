"""Cross-platform hardware scanner (CPU, RAM, GPU vendor, FFmpeg HW encoders, Playwright WebGL, Python venvs)."""
from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import platform
import shutil
import subprocess
import sys
from pathlib import Path

LIB_ROOT = Path(__file__).resolve().parent.parent


def _ensure_utf8() -> None:
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            try:
                stream.reconfigure(encoding="utf-8", errors="replace")
            except Exception:
                pass


def _run_ps_json(ps_script: str) -> object:
    proc = subprocess.run(
        ["powershell", "-NoProfile", "-Command", ps_script],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
    )
    if proc.returncode != 0 or not proc.stdout.strip():
        return None
    return json.loads(proc.stdout)


def _classify_vendor(name: str) -> str:
    low = name.lower()
    if any(k in low for k in ("nvidia", "geforce", "rtx", "gtx", "quadro", "tesla")):
        return "nvidia"
    if any(k in low for k in ("amd", "radeon", "ati")):
        return "amd"
    if any(k in low for k in ("apple", "m1", "m2", "m3", "m4", "m5")):
        return "apple"
    if "intel" in low:
        return "intel"
    return "unknown"


def _scan_windows() -> tuple[dict, float, list[dict]]:
    cpu_raw = _run_ps_json(
        "Get-CimInstance Win32_Processor | Select-Object -First 1 Name, NumberOfCores, NumberOfLogicalProcessors | ConvertTo-Json -Compress"
    ) or {}
    ram_raw = _run_ps_json(
        "[math]::Round((Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory / 1GB, 1)"
    )
    gpu_raw = _run_ps_json(
        "$reg = Get-ItemProperty 'HKLM:\\SYSTEM\\ControlSet001\\Control\\Class\\{4d36e968-e325-11ce-bfc1-08002be10318}\\0*' -ErrorAction SilentlyContinue; "
        "Get-CimInstance Win32_VideoController | ForEach-Object { "
        "$n = $_.Name; $r = $reg | Where-Object { $_.DriverDesc -eq $n } | Select-Object -First 1; "
        "$vram = if ($r -and $r.'HardwareInformation.qwMemorySize') { [math]::Round($r.'HardwareInformation.qwMemorySize' / 1GB, 2) } else { [math]::Round($_.AdapterRAM / 1GB, 2) }; "
        "[PSCustomObject]@{ name=$n; vram_gb=$vram; driver_version=$_.DriverVersion; discrete=($vram -ge 2.0) } "
        "} | ConvertTo-Json -Compress"
    )
    if isinstance(gpu_raw, dict):
        gpu_list = [gpu_raw]
    elif isinstance(gpu_raw, list):
        gpu_list = gpu_raw
    else:
        gpu_list = []

    for g in gpu_list:
        g["vendor"] = _classify_vendor(str(g.get("name", "")))

    cpu = {
        "name": str(cpu_raw.get("Name") or platform.processor() or "").strip(),
        "cores": int(cpu_raw.get("NumberOfCores") or 0),
        "threads": int(cpu_raw.get("NumberOfLogicalProcessors") or (os.cpu_count() or 1)),
    }
    return cpu, float(ram_raw or 0.0), gpu_list


def _scan_macos() -> tuple[dict, float, list[dict]]:
    def _sysctl(key: str, default: str = "") -> str:
        p = subprocess.run(["sysctl", "-n", key], capture_output=True, text=True)
        return p.stdout.strip() if p.returncode == 0 else default

    threads = int(_sysctl("hw.logicalcpu", str(os.cpu_count() or 1)) or 1)
    cores = int(_sysctl("hw.physicalcpu", str(threads)) or threads)
    mem_bytes = int(_sysctl("hw.memsize", "0") or 0)
    cpu = {
        "name": _sysctl("machdep.cpu.brand_string", platform.processor() or "Apple Silicon"),
        "cores": cores,
        "threads": threads,
    }
    ram_gb = round(mem_bytes / (1024 ** 3), 1) if mem_bytes else 0.0

    gpus: list[dict] = []
    sp = subprocess.run(["system_profiler", "SPDisplaysDataType", "-json"], capture_output=True, text=True)
    if sp.returncode == 0 and sp.stdout.strip():
        try:
            items = json.loads(sp.stdout).get("SPDisplaysDataType") or []
            for item in items:
                name = str(item.get("sppci_model") or "GPU")
                vram_raw = str(item.get("spdisplays_vram") or item.get("spdisplays_vram_shared") or "0")
                vram_gb = 0.0
                for tok in vram_raw.split():
                    if tok.isdigit():
                        vram_gb = float(tok) / (1024.0 if "MB" in vram_raw else 1.0)
                        break
                gpus.append({
                    "name": name,
                    "vendor": _classify_vendor(name),
                    "vram_gb": round(vram_gb, 2),
                    "driver_version": str(item.get("spdisplays_metal") or ""),
                    "discrete": "apple" in name.lower() or vram_gb >= 2.0,
                })
        except Exception:
            pass
    return cpu, ram_gb, gpus


def _scan_linux() -> tuple[dict, float, list[dict]]:
    threads = os.cpu_count() or 1
    cpu_name = platform.processor() or "Linux CPU"
    try:
        for ln in Path("/proc/cpuinfo").read_text(encoding="utf-8", errors="ignore").splitlines():
            if ln.lower().startswith("model name"):
                cpu_name = ln.split(":", 1)[1].strip()
                break
    except OSError:
        pass

    ram_gb = 0.0
    try:
        for ln in Path("/proc/meminfo").read_text(encoding="utf-8", errors="ignore").splitlines():
            if ln.startswith("MemTotal:"):
                kb = int(ln.split()[1])
                ram_gb = round(kb / (1024 * 1024), 1)
                break
    except OSError:
        pass

    gpus: list[dict] = []
    if shutil.which("nvidia-smi"):
        p = subprocess.run(
            ["nvidia-smi", "--query-gpu=name,memory.total,driver_version", "--format=csv,noheader,nounits"],
            capture_output=True,
            text=True,
        )
        if p.returncode == 0:
            for ln in p.stdout.splitlines():
                parts = [x.strip() for x in ln.split(",")]
                if len(parts) >= 3:
                    vram_gb = round(float(parts[1]) / 1024.0, 2)
                    gpus.append({
                        "name": parts[0],
                        "vendor": "nvidia",
                        "vram_gb": vram_gb,
                        "driver_version": parts[2],
                        "discrete": True,
                    })
    if not gpus and shutil.which("lspci"):
        p = subprocess.run(["lspci"], capture_output=True, text=True)
        for ln in p.stdout.splitlines():
            if any(k in ln.lower() for k in ("vga", "3d controller", "display controller")):
                name = ln.split(":", 2)[-1].strip()
                gpus.append({
                    "name": name,
                    "vendor": _classify_vendor(name),
                    "vram_gb": 0.0,
                    "driver_version": "",
                    "discrete": "nvidia" in name.lower() or "radeon" in name.lower(),
                })
    return {"name": cpu_name, "cores": threads, "threads": threads}, ram_gb, gpus


def scan_cpu_ram_gpus() -> tuple[dict, float, list[dict]]:
    sys_name = platform.system().lower()
    if sys_name == "windows":
        return _scan_windows()
    if sys_name == "darwin":
        return _scan_macos()
    return _scan_linux()


def scan_ffmpeg() -> dict:
    if not shutil.which("ffmpeg"):
        return {
            "present": False,
            "hwaccels": [],
            "working_gpu_encoders": [],
            "preferred_h264_encoder": "libx264",
        }

    hw_proc = subprocess.run(
        ["ffmpeg", "-hide_banner", "-hwaccels"],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
    )
    hwaccels = [
        ln.strip() for ln in hw_proc.stdout.splitlines()[1:]
        if ln.strip() and not ln.lower().startswith("hardware")
    ]

    candidates = (
        "h264_amf", "hevc_amf", "av1_amf",
        "h264_nvenc", "hevc_nvenc", "av1_nvenc",
        "h264_qsv", "hevc_qsv",
        "h264_videotoolbox", "hevc_videotoolbox",
    )
    working: list[str] = []
    for enc in candidates:
        p = subprocess.run(
            [
                "ffmpeg", "-y", "-v", "error",
                "-f", "lavfi", "-i", "color=c=black:s=1280x720:r=24:d=0.1",
                "-c:v", enc, "-pix_fmt", "yuv420p", "-f", "null", "-",
            ],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
        )
        if p.returncode == 0:
            working.append(enc)

    preferred = "libx264"
    for h264_enc in ("h264_amf", "h264_nvenc", "h264_videotoolbox", "h264_qsv"):
        if h264_enc in working:
            preferred = h264_enc
            break

    return {
        "present": True,
        "hwaccels": hwaccels,
        "working_gpu_encoders": working,
        "preferred_h264_encoder": preferred,
    }


def scan_playwright_webgl(lib_dir: Path) -> str | None:
    if not (lib_dir / "node_modules" / "playwright-core").exists() or not shutil.which("node"):
        return None
    js = (
        "import('playwright-core').then(async ({chromium}) => {"
        "  const b = await chromium.launch({ args: ['--enable-gpu', '--ignore-gpu-blocklist'] });"
        "  const p = await b.newPage();"
        "  const gl = await p.evaluate(() => {"
        "    const c = document.createElement('canvas');"
        "    const g = c.getContext('webgl2') || c.getContext('webgl');"
        "    if (!g) return 'NO_WEBGL';"
        "    const e = g.getExtension('WEBGL_debug_renderer_info');"
        "    return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER);"
        "  });"
        "  console.log(gl);"
        "  await b.close();"
        "});"
    )
    proc = subprocess.run(
        ["node", "-e", js],
        cwd=str(lib_dir),
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
    )
    if proc.returncode != 0:
        return None
    lines = [ln.strip() for ln in proc.stdout.splitlines() if ln.strip()]
    return lines[-1] if lines else None


def _venv_python(venv_dir: Path) -> Path | None:
    for rel in (Path("Scripts") / "python.exe", Path("bin") / "python"):
        cand = venv_dir / rel
        if cand.is_file():
            return cand
    return None


def scan_python_venv(venv_dir: Path) -> dict:
    py_exe = _venv_python(venv_dir)
    if py_exe is None:
        return {"present": False}
    probe = "\n".join([
        "import importlib, importlib.util, json",
        "out = {}",
        "for m in ['onnxruntime', 'ctranslate2', 'faster_whisper', 'numba', 'torch', 'vieneu']:",
        "    if not importlib.util.find_spec(m):",
        "        continue",
        "    mod = importlib.import_module(m)",
        "    info = {'version': getattr(mod, '__version__', 'ok')}",
        "    if m == 'onnxruntime':",
        "        info['providers'] = mod.get_available_providers()",
        "    if m == 'ctranslate2':",
        "        info['cuda_devices'] = mod.get_cuda_device_count()",
        "    if m == 'torch':",
        "        info['cuda'] = bool(mod.cuda.is_available())",
        "    out[m] = info",
        "print(json.dumps(out))",
    ])
    proc = subprocess.run(
        [str(py_exe), "-c", probe],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
    )
    if proc.returncode != 0 or not proc.stdout.strip():
        return {"present": True, "error": proc.stderr.strip()}
    return {"present": True, "packages": json.loads(proc.stdout.strip())}


def _build_recommendations(cpu: dict, gpus: list[dict], ffmpeg_info: dict) -> dict:
    threads = cpu["threads"] or 8
    solo_workers = min(6, max(2, threads // 2))
    primary = next((g for g in gpus if g.get("discrete")), gpus[0] if gpus else None)
    vendor = primary.get("vendor", "cpu") if primary else "cpu"

    if vendor == "amd":
        prefer = ["h264_amf", "hevc_amf", "av1_amf", "d3d11va", "vulkan", "onnxruntime-directml"]
        never = ["cuda", "xpu"]
    elif vendor == "nvidia":
        prefer = ["h264_nvenc", "hevc_nvenc", "av1_nvenc", "cuda", "onnxruntime-gpu"]
        never = ["xpu"]
    elif vendor == "apple":
        prefer = ["h264_videotoolbox", "hevc_videotoolbox", "metal", "mps"]
        never = ["cuda", "xpu"]
    elif vendor == "intel":
        prefer = ["h264_qsv", "hevc_qsv", "d3d11va", "vulkan", "onnxruntime-directml"]
        never = ["cuda"]
    else:
        prefer = ["libx264"]
        never = []

    return {
        "gpu_vendor": vendor,
        "solo_render_workers": solo_workers,
        "parallel_render_slots": 2,
        "parallel_render_workers": max(2, solo_workers // 2),
        "preferred_h264_encoder": ffmpeg_info.get("preferred_h264_encoder", "libx264"),
        "prefer_gpu_backends": prefer,
        "never_install": never,
    }


def run_scan(
    lib_dir: Path | None = None,
    vieneu_dir: Path | None = None,
    skip_playwright: bool = False,
) -> dict:
    lib_root = (lib_dir or LIB_ROOT).resolve()
    env_vieneu = os.environ.get("VIENEU_TTS_DIR", "").strip()
    if not vieneu_dir and not env_vieneu:
        for cand in (Path(r"C:\PersonalProject\VieNeu-TTS"), Path(r"D:\VieNeu-TTS")):
            if cand.is_dir():
                vieneu_dir = cand
                break
    vieneu_root = vieneu_dir or (Path(env_vieneu).resolve() if env_vieneu else None)

    cpu, ram_gb, gpus = scan_cpu_ram_gpus()
    ffmpeg_info = scan_ffmpeg()
    webgl = None if skip_playwright else scan_playwright_webgl(lib_root)

    py_backends = {"lemo_opuscar": scan_python_venv(lib_root / ".venv")}
    if vieneu_root and vieneu_root.is_dir():
        py_backends["vieneu_tts"] = scan_python_venv(vieneu_root / ".venv")

    return {
        "scanned_at": dt.datetime.now(dt.timezone.utc).astimezone().isoformat(timespec="seconds"),
        "os": platform.system(),
        "cpu": cpu,
        "ram_gb": ram_gb,
        "gpus": gpus,
        "ffmpeg": ffmpeg_info,
        "playwright_webgl_renderer": webgl,
        "python_backends": py_backends,
        "recommendations": _build_recommendations(cpu, gpus, ffmpeg_info),
    }


def main() -> int:
    _ensure_utf8()
    ap = argparse.ArgumentParser(description="Scan local CPU/GPU/FFmpeg/Playwright hardware profile.")
    ap.add_argument("--out", default=str(Path.cwd() / "hardware.json"), help="Output JSON path")
    ap.add_argument("--lib", default=str(LIB_ROOT), help="Path to Lemo-Opuscar library")
    ap.add_argument("--vieneu", default=os.environ.get("VIENEU_TTS_DIR", ""), help="Optional path to VieNeu-TTS repo")
    ap.add_argument("--skip-playwright", action="store_true", help="Skip headless browser WebGL check")
    args = ap.parse_args()

    vieneu_path = Path(args.vieneu).resolve() if args.vieneu else None
    report = run_scan(Path(args.lib), vieneu_path, skip_playwright=args.skip_playwright)
    out_path = Path(args.out).resolve()
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    gpu_names = ", ".join(f"{g['name']} ({g['vram_gb']} GB)" for g in report["gpus"]) or "CPU only"
    print(f"Hardware profile saved: {out_path}")
    print(f"CPU: {report['cpu']['name']} ({report['cpu']['cores']}C/{report['cpu']['threads']}T) · RAM: {report['ram_gb']} GB")
    print(f"GPU: {gpu_names} (vendor={report['recommendations']['gpu_vendor']})")
    print(f"FFmpeg GPU encoders: {report['ffmpeg']['working_gpu_encoders']} (preferred: {report['ffmpeg']['preferred_h264_encoder']})")
    if report["playwright_webgl_renderer"]:
        print(f"Playwright WebGL: {report['playwright_webgl_renderer']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
