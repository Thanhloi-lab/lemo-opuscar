"""One-command Google Colab offload orchestrator using official `google-colab-cli` (`colab`).

Packs a local Lemo-Opuscar film project (or uses an existing bundle zip), provisions a Colab VM,
uploads the bundle, runs `colab/worker.py` with live streaming logs, downloads outputs, tears down
the VM cleanly, and unpacks results back into the local film folder.

Example:
    python studio/colab_run.py films/my-film --stage render --gpu T4
    python studio/colab_run.py D:/Videos/erasto-mexico-cave --bundle erasto-mexico-cave-colab-render.zip --gpu T4
    python studio/colab_run.py --check-auth
"""
from __future__ import annotations

import argparse
import json
import os
import re
import secrets
import shutil
import subprocess
import sys
from pathlib import Path

LIB_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_REPO = "https://github.com/Thanhloi-lab/lemo-opuscar.git"


def _ensure_utf8() -> None:
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            try:
                stream.reconfigure(encoding="utf-8", errors="replace")
            except Exception:
                pass


def _resolve_colab_cmd() -> list[str]:
    colab_exe = shutil.which("colab")
    if colab_exe:
        return [colab_exe]
    uvx_exe = shutil.which("uvx")
    if uvx_exe:
        return [uvx_exe, "--from", "google-colab-cli", "colab"]
    sys.exit(
        "colab_run.py: 'colab' CLI not found on PATH (and 'uvx' is unavailable).\n"
        "Install official Google Colab CLI first:\n"
        "  uv tool install google-colab-cli   (or: pip install google-colab-cli)"
    )


def _colab_base(colab_cmd: list[str], auth: str, config_path: str) -> list[str]:
    cmd = list(colab_cmd)
    if auth:
        cmd.append(f"--auth={auth}")
    if config_path:
        cmd.extend(["--config", config_path])
    return cmd


def _run_cmd(cmd: list[str], cwd: Path | None = None, check: bool = True) -> int:
    shown = " ".join(f'"{c}"' if " " in c else c for c in cmd)
    print(f"$ {shown}", flush=True)
    proc = subprocess.run(cmd, cwd=str(cwd) if cwd else None)
    if check and proc.returncode != 0:
        raise RuntimeError(f"Command failed (exit {proc.returncode}): {shown}")
    return proc.returncode


def _sanitize_session(slug: str) -> str:
    clean = re.sub(r"[^a-z0-9-]+", "-", slug.lower()).strip("-")[:16] or "film"
    return f"lemo-{clean}-{secrets.token_hex(2)}"


def _check_auth(base_cmd: list[str], auth: str) -> int:
    print("Checking Google Colab CLI authentication (`colab sessions`)...", flush=True)
    rc = _run_cmd([*base_cmd, "sessions"], check=False)
    if rc == 0:
        print("Colab CLI authentication OK.")
        return 0
    print(
        "\nColab CLI is not authenticated yet.\n"
        + (
            "Run once with ADC scopes:\n"
            "  gcloud auth application-default login "
            "--scopes=openid,https://www.googleapis.com/auth/cloud-platform,"
            "https://www.googleapis.com/auth/userinfo.email,"
            "https://www.googleapis.com/auth/colaboratory\n"
            if auth == "adc"
            else "Run `colab sessions` in your terminal to complete the one-time browser OAuth2 login "
            "(or pass `--auth adc` after `gcloud auth application-default login`).\n"
        ),
        file=sys.stderr,
    )
    return rc


def main() -> int:
    _ensure_utf8()
    ap = argparse.ArgumentParser(description="Run Lemo-Opuscar voice/render jobs on Google Colab via `colab` CLI.")
    ap.add_argument("film_dir", nargs="?", help="Local film project folder (e.g. films/my-film or workspace/my-film)")
    ap.add_argument("--stage", choices=("voice", "render", "all"), default="render", help="Offload stage (default: render)")
    ap.add_argument("--bundle", default="", help="Optional pre-packed .zip bundle (skips running colab_pack.py pack)")
    ap.add_argument("--gpu", default="T4", choices=("T4", "L4", "G4", "A100", "H100", "none"), help="Colab GPU type or 'none' for CPU (default: T4)")
    ap.add_argument("--high-mem", action="store_true", help="Request high-RAM shape (Colab Pro/Pro+)")
    ap.add_argument("--workers", type=int, default=2, help="Parallel Chromium workers for video.mjs (default: 2)")
    ap.add_argument("--angle", choices=("auto", "egl", "swiftshader"), default="auto", help="WebGL ANGLE backend probe mode (default: auto)")
    ap.add_argument("--no-nvenc", action="store_true", help="Disable h264_nvenc probe and force libx264")
    ap.add_argument("--instruments", default="", help="Optional space-separated instrument libraries to fetch on Colab")
    ap.add_argument("--repo", default=DEFAULT_REPO, help=f"Git repo URL cloned on Colab (default: {DEFAULT_REPO})")
    ap.add_argument("--auth", choices=("oauth2", "adc"), default="oauth2", help="Colab CLI auth strategy (default: oauth2)")
    ap.add_argument("--config", default="", help="Optional isolated colab-cli session state JSON path")
    ap.add_argument("--session", default="", help="Explicit Colab session name (auto-generated if omitted)")
    ap.add_argument("--reuse-session", action="store_true", help="Attach to existing --session instead of creating a new VM")
    ap.add_argument("--keep-session", action="store_true", help="Keep Colab VM alive after finishing (remember to `colab stop` later)")
    ap.add_argument("--no-unpack", action="store_true", help="Download output zip without unpacking into film_dir")
    ap.add_argument("--check-auth", action="store_true", help="Verify Colab CLI authentication and exit")
    args = ap.parse_args()

    colab_cmd = _resolve_colab_cmd()
    base_cmd = _colab_base(colab_cmd, args.auth, args.config)

    if args.check_auth:
        return _check_auth(base_cmd, args.auth)

    if not args.film_dir:
        ap.error("film_dir is required unless --check-auth is passed")

    film_dir = Path(args.film_dir).resolve()
    if not film_dir.is_dir():
        print(f"colab_run.py: film_dir not found: {film_dir}", file=sys.stderr)
        return 2

    worker_py = LIB_ROOT / "colab" / "worker.py"
    pack_py = LIB_ROOT / "studio" / "colab_pack.py"
    if not worker_py.is_file():
        print(f"colab_run.py: worker script missing: {worker_py}", file=sys.stderr)
        return 2

    cfg_path = film_dir / "video.json"
    cfg = json.loads(cfg_path.read_text(encoding="utf-8-sig")) if cfg_path.is_file() else {}
    slug = cfg.get("slug") or film_dir.name

    # 1. Pack bundle (unless --bundle was supplied)
    if args.bundle:
        bundle_zip = Path(args.bundle).resolve()
        if not bundle_zip.is_file():
            print(f"colab_run.py: bundle not found: {bundle_zip}", file=sys.stderr)
            return 2
    else:
        bundle_zip = film_dir / "out" / f"{slug}-colab-{args.stage}.zip"
        _run_cmd(
            [
                sys.executable,
                str(pack_py),
                "pack",
                str(film_dir),
                "--stage",
                args.stage,
                "--out",
                str(bundle_zip),
                "--repo",
                args.repo,
            ]
        )

    if args.reuse_session and not args.session:
        print("colab_run.py: --reuse-session requires --session <name>", file=sys.stderr)
        return 2

    session_name = args.session.strip() or _sanitize_session(slug)
    out_zip_local = film_dir / "out" / f"{slug}-colab-out-{args.stage}.zip"
    out_zip_local.parent.mkdir(parents=True, exist_ok=True)

    created_session = False
    try:
        # 2. Provision VM
        if not args.reuse_session:
            new_cmd = [*base_cmd, "new", "-s", session_name]
            if args.gpu != "none":
                new_cmd.extend(["--gpu", args.gpu])
            if args.high_mem:
                new_cmd.append("--high-mem")
            _run_cmd(new_cmd)
            created_session = True
            print(f"Provisioned Colab session: {session_name} (gpu={args.gpu})", flush=True)
        else:
            print(f"Reusing Colab session: {session_name}", flush=True)

        # 3. Upload bundle
        _run_cmd([*base_cmd, "upload", "-s", session_name, str(bundle_zip), "/content/job.zip"])

        # 4. Execute remote worker script with live streaming (--timeout 0 avoids idle timeout on long renders)
        exec_cmd = [
            *base_cmd,
            "exec",
            "-s",
            session_name,
            "--timeout",
            "0",
            "--env",
            "BUNDLE_PATH=/content/job.zip",
            "--env",
            "OUT_ZIP_PATH=/content/out.zip",
            "--env",
            f"STAGE_OVERRIDE={args.stage}",
            "--env",
            f"REPO_URL={args.repo}",
            "--env",
            f"WORKERS={args.workers}",
            "--env",
            f"USE_NVENC={'0' if args.no_nvenc else '1'}",
            "--env",
            f"ANGLE_BACKEND={args.angle}",
            "--env",
            f"FETCH_INSTRUMENTS={args.instruments}",
            "-f",
            str(worker_py),
        ]
        _run_cmd(exec_cmd)

        # 5. Download output archive
        _run_cmd([*base_cmd, "download", "-s", session_name, "/content/out.zip", str(out_zip_local)])
        print(f"Downloaded Colab outputs -> {out_zip_local}", flush=True)
    finally:
        # 6. Always release VM unless --keep-session was explicitly requested
        if created_session and not args.keep_session:
            print(f"Stopping Colab session '{session_name}' to prevent idle compute drain...", flush=True)
            _run_cmd([*base_cmd, "stop", "-s", session_name], check=False)
        elif args.keep_session:
            print(f"Session '{session_name}' kept alive. Remember to run: colab stop -s {session_name}", flush=True)

    # 7. Unpack locally
    if not args.no_unpack:
        _run_cmd([sys.executable, str(pack_py), "unpack", str(out_zip_local), "--into", str(film_dir)])

    print(f"Colab offload complete for '{slug}' (stage={args.stage}).", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
