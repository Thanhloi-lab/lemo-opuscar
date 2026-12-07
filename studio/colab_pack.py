"""Pack a Lemo-Opuscar film project for Google Colab offload and unpack Colab outputs back locally."""
from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import shutil
import sys
import zipfile
from pathlib import Path

DEFAULT_REPO = "https://github.com/Thanhloi-lab/lemo-opuscar.git"
DEFAULT_DRIVE_DIR = "MyDrive/lemo-opuscar-jobs"

SKIP_DIRS = {
    ".git",
    "node_modules",
    "__pycache__",
    ".venv",
    ".pytest_cache",
    ".mypy_cache",
}
SKIP_NAMES = {".DS_Store", "Thumbs.db"}
VOICE_EXACT_FILES = {"video.json", "SCRIPT.md", "lines.json", "timing.json"}


def _ensure_utf8() -> None:
    """Configure stdout/stderr as UTF-8 on Windows consoles."""
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            try:
                stream.reconfigure(encoding="utf-8", errors="replace")
            except Exception:
                pass


def _read_json(path: Path) -> dict:
    if not path.is_file():
        return {}
    return json.loads(path.read_text(encoding="utf-8-sig"))


def _is_skipped_rel(rel: Path, stage: str) -> bool:
    parts = rel.parts
    if not parts:
        return True
    name = parts[-1]
    if name in SKIP_NAMES:
        return True
    for p in parts[:-1]:
        if p in SKIP_DIRS or p.startswith(".") and p not in {".runtime"}:
            return True
    if name.endswith(".lock") or name.endswith(".pyc") or name.startswith(".segs-"):
        return True
    if any(p.startswith(".segs-") for p in parts):
        return True
    if len(parts) >= 2 and parts[0] == "out":
        if name.endswith(".zip") and "-colab-" in name:
            return True
        if name == "colab_job.json":
            return True
    if stage in {"render", "all"} and name in {".cache"}:
        return True
    if any(p == ".cache" for p in parts):
        return True
    return False


def _collect_voice_files(film_dir: Path, cfg: dict) -> list[Path]:
    """Collect minimal inputs needed for Voice/ASR offload."""
    chosen: set[Path] = set()
    roots = [film_dir]
    parts_dir = film_dir / "parts"
    if parts_dir.is_dir():
        for child in sorted(parts_dir.iterdir()):
            if child.is_dir():
                roots.append(child)

    for root in roots:
        for fname in VOICE_EXACT_FILES:
            fp = root / fname
            if fp.is_file():
                chosen.add(fp)
        logos_dir = root / "logos"
        if logos_dir.is_dir():
            for fp in logos_dir.rglob("*"):
                if fp.is_file():
                    chosen.add(fp)
        # Include any local ref_audio referenced in video.json or lines.json
        local_cfg = _read_json(root / "video.json") if (root / "video.json").is_file() else cfg
        ref_audio = ((local_cfg.get("voice") or {}).get("ref_audio")) or ""
        if ref_audio:
            rp = Path(ref_audio)
            if not rp.is_absolute():
                rp = (root / rp).resolve()
            if rp.is_file() and film_dir.resolve() in rp.parents:
                chosen.add(rp)
        lines_path = root / "lines.json"
        if lines_path.is_file():
            try:
                lines_data = json.loads(lines_path.read_text(encoding="utf-8-sig"))
                if isinstance(lines_data, list):
                    for item in lines_data:
                        ra = item.get("ref_audio") if isinstance(item, dict) else None
                        if ra:
                            rp = Path(ra)
                            if not rp.is_absolute():
                                rp = (root / rp).resolve()
                            if rp.is_file() and film_dir.resolve() in rp.parents:
                                chosen.add(rp)
            except Exception:
                pass
    return sorted(chosen)


def _collect_render_files(film_dir: Path, stage: str) -> list[Path]:
    """Collect project sources (and voices when stage == 'render') for Colab rendering."""
    chosen: list[Path] = []
    for fp in sorted(film_dir.rglob("*")):
        if not fp.is_file():
            continue
        rel = fp.relative_to(film_dir)
        if _is_skipped_rel(rel, stage):
            continue
        # Skip previously rendered heavy mp4s/stills in out/ or stills/ so upload stays lean
        if rel.parts[0] in {"stills", "out"} and fp.suffix.lower() in {".mp4", ".mov", ".jpg", ".png"}:
            continue
        if len(rel.parts) >= 3 and rel.parts[0] == "parts" and rel.parts[2] in {"stills", "out"}:
            if fp.suffix.lower() in {".mp4", ".mov", ".jpg", ".png"}:
                continue
        if stage == "all" and (rel.parts[0] == "voices" or (len(rel.parts) >= 3 and rel.parts[0] == "parts" and rel.parts[2] == "voices")):
            # Stage all synthesizes voices freshly on Colab (keep only if user placed custom pre-recorded files; skip generated wavs)
            if fp.suffix.lower() == ".wav" or fp.name in {"dur.json", "words.json"}:
                continue
        chosen.append(fp)
    return chosen


def _build_manifest(
    film_dir: Path,
    cfg: dict,
    stage: str,
    repo_url: str,
    drive_dir: str,
) -> dict:
    slug = cfg.get("slug") or film_dir.name
    structure = cfg.get("structure") or ("multi-part" if (film_dir / "parts").is_dir() else "single")
    parts = list(cfg.get("parts") or [])
    if structure == "multi-part" and not parts and (film_dir / "parts").is_dir():
        parts = [p.name for p in sorted((film_dir / "parts").iterdir()) if p.is_dir()]

    fmt = cfg.get("format") or {}
    voice = cfg.get("voice") or {}
    return {
        "version": 1,
        "slug": slug,
        "title": cfg.get("title") or slug,
        "stage": stage,
        "structure": structure,
        "parts": parts,
        "format": {
            "aspect": fmt.get("aspect", "16:9"),
            "size": fmt.get("size", "1920x1080"),
            "fps": int(fmt.get("fps", 24)),
        },
        "voice": {
            "engine": voice.get("engine", "vieneu"),
            "voice": voice.get("voice", "Hải Đăng"),
            "lang": voice.get("lang", "vi"),
            "precision": voice.get("precision", "fp32"),
            "ref_audio": voice.get("ref_audio"),
        },
        "repo_url": repo_url,
        "drive_dir": drive_dir,
        "created_at": dt.datetime.now(dt.timezone.utc).isoformat(),
    }


def cmd_pack(args: argparse.Namespace) -> int:
    film_dir = Path(args.film_dir).resolve()
    if not film_dir.is_dir():
        print(f"pack error: film folder not found: {film_dir}", file=sys.stderr)
        return 2

    cfg = _read_json(film_dir / "video.json")
    slug = cfg.get("slug") or film_dir.name
    manifest = _build_manifest(film_dir, cfg, args.stage, args.repo, args.drive_dir)

    if args.stage == "voice":
        files = _collect_voice_files(film_dir, cfg)
    else:
        files = _collect_render_files(film_dir, args.stage)

    if not files:
        print(f"pack error: no eligible files found in {film_dir} for stage '{args.stage}'.", file=sys.stderr)
        return 1

    out_dir = film_dir / "out"
    out_dir.mkdir(parents=True, exist_ok=True)
    local_manifest = out_dir / "colab_job.json"
    manifest_text = json.dumps(manifest, indent=2, ensure_ascii=False) + "\n"
    local_manifest.write_text(manifest_text, encoding="utf-8")

    out_target = Path(args.out).resolve() if args.out else (out_dir / f"{slug}-colab-{args.stage}.zip")
    total_bytes = 0

    if out_target.suffix.lower() == ".zip":
        out_target.parent.mkdir(parents=True, exist_ok=True)
        tmp_zip = out_target.with_suffix(".zip.part")
        with zipfile.ZipFile(tmp_zip, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
            zf.writestr(f"{slug}/colab_job.json", manifest_text.encode("utf-8"))
            total_bytes += len(manifest_text.encode("utf-8"))
            for fp in files:
                rel = fp.relative_to(film_dir).as_posix()
                zf.write(fp, arcname=f"{slug}/{rel}")
                total_bytes += fp.stat().st_size
        os.replace(tmp_zip, out_target)
    else:
        dest_root = out_target / slug
        if dest_root.exists():
            shutil.rmtree(dest_root)
        dest_root.mkdir(parents=True, exist_ok=True)
        (dest_root / "colab_job.json").write_text(manifest_text, encoding="utf-8")
        total_bytes += len(manifest_text.encode("utf-8"))
        for fp in files:
            rel = fp.relative_to(film_dir)
            dst = dest_root / rel
            dst.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(fp, dst)
            total_bytes += fp.stat().st_size

    mb = total_bytes / (1024 * 1024)
    bundle_size_mb = (out_target.stat().st_size / (1024 * 1024)) if out_target.is_file() else mb
    print(f"Packed '{slug}' (stage={args.stage}, files={len(files)}, raw={mb:.2f} MB, bundle={bundle_size_mb:.2f} MB)")
    print(f"Bundle: {out_target}")
    print(f"Target Google Drive folder: {args.drive_dir}")
    print("Next steps:")
    print(f"  1. Upload/sync {out_target.name} to Google Drive ({args.drive_dir}) or upload directly in Colab.")
    print("  2. Open colab/render_on_colab.ipynb on Google Colab (GPU runtime recommended) and Run All.")
    print(f"  3. Download the Colab output zip/folder and run:")
    print(f"     python studio/colab_pack.py unpack <colab-output.zip> --into \"{film_dir}\"")
    return 0


def _strip_single_root(rel_parts: tuple[str, ...], root_hint: str | None) -> Path | None:
    if not rel_parts:
        return None
    if root_hint and rel_parts[0] == root_hint:
        rel_parts = rel_parts[1:]
    if not rel_parts:
        return None
    if any(p in {"..", ""} or ":" in p for p in rel_parts):
        return None
    return Path(*rel_parts)


def cmd_unpack(args: argparse.Namespace) -> int:
    src = Path(args.colab_output).resolve()
    film_dir = Path(args.into).resolve()
    if not src.exists():
        print(f"unpack error: source not found: {src}", file=sys.stderr)
        return 2
    film_dir.mkdir(parents=True, exist_ok=True)

    restored: list[str] = []
    if src.is_file() and src.suffix.lower() == ".zip":
        with zipfile.ZipFile(src, "r") as zf:
            names = [n for n in zf.namelist() if not n.endswith("/")]
            top_dirs = {Path(n).parts[0] for n in names if len(Path(n).parts) >= 2}
            root_hint = next(iter(top_dirs)) if len(top_dirs) == 1 else None
            for info in zf.infolist():
                if info.is_dir():
                    continue
                rel = _strip_single_root(Path(info.filename).parts, root_hint)
                if rel is None:
                    continue
                dst = (film_dir / rel).resolve()
                if film_dir not in dst.parents and dst != film_dir:
                    continue
                dst.parent.mkdir(parents=True, exist_ok=True)
                with zf.open(info, "r") as fin, open(dst, "wb") as fout:
                    shutil.copyfileobj(fin, fout)
                restored.append(rel.as_posix())
    elif src.is_dir():
        for fp in sorted(src.rglob("*")):
            if not fp.is_file():
                continue
            rel = fp.relative_to(src)
            dst = (film_dir / rel).resolve()
            dst.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(fp, dst)
            restored.append(rel.as_posix())
    else:
        print(f"unpack error: expected a .zip file or directory, got: {src}", file=sys.stderr)
        return 2

    print(f"Restored {len(restored)} file(s) into {film_dir}:")
    for r in restored[:40]:
        print(f"  - {r}")
    if len(restored) > 40:
        print(f"  ... (+{len(restored) - 40} more)")
    return 0


def main() -> int:
    _ensure_utf8()
    ap = argparse.ArgumentParser(description="Pack/unpack Lemo-Opuscar film projects for Google Colab offload.")
    sub = ap.add_subparsers(dest="cmd", required=True)

    p_pack = sub.add_parser("pack", help="Package a film folder into a Colab job zip/folder.")
    p_pack.add_argument("film_dir", help="Path to film project folder (e.g. films/my-film or workspace/my-film)")
    p_pack.add_argument("--stage", choices=("voice", "render", "all"), default="render")
    p_pack.add_argument("--out", default="", help="Output .zip path or directory (default: <film_dir>/out/<slug>-colab-<stage>.zip)")
    p_pack.add_argument("--drive-dir", default=DEFAULT_DRIVE_DIR, help=f"Target Google Drive folder (default: {DEFAULT_DRIVE_DIR})")
    p_pack.add_argument("--repo", default=DEFAULT_REPO, help=f"Git repo URL to clone on Colab (default: {DEFAULT_REPO})")

    p_unpack = sub.add_parser("unpack", help="Unpack Colab outputs (.zip or folder) back into local film folder.")
    p_unpack.add_argument("colab_output", help="Path to Colab output .zip or extracted folder")
    p_unpack.add_argument("--into", required=True, help="Local film project folder to restore outputs into")

    args = ap.parse_args()
    if args.cmd == "pack":
        return cmd_pack(args)
    return cmd_unpack(args)


if __name__ == "__main__":
    raise SystemExit(main())
