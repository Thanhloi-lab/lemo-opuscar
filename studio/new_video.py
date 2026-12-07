"""Initialize a film folder (single or multi-part) or add a part subfolder."""
from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import re
import sys
from pathlib import Path

from prepare_film import prepare_film

SLUG_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")


def _ensure_utf8() -> None:
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            try:
                stream.reconfigure(encoding="utf-8", errors="replace")
            except Exception:
                pass


def _default_voice_for_lang(lang: str) -> tuple[str, str]:
    if lang == "vi":
        return "vieneu", "Hải Đăng"
    if lang == "zh":
        return "edge-tts", "zh-CN-XiaoxiaoNeural"
    return "kokoro", "af_bella"


def build_video_config(
    slug: str,
    title: str,
    aspect: str,
    fps: int,
    lang: str,
    voice_engine: str,
    voice: str,
    style_slug: str | None,
    style_source: str | None,
    bg_tone: str,
    structure: str = "single",
    parts: list[str] | None = None,
    parent_slug: str | None = None,
    part_index: int | None = None,
    target_duration_sec: list[int] | None = None,
    compute_mode: str = "local",
    offload_steps: list[str] | None = None,
) -> dict:
    if aspect == "9:16":
        size = "1080x1920"
        chunk_target = [45, 75]
        logo_h, mx, my = 46, 32, 44
        max_words = 7
    else:
        aspect = "16:9"
        size = "1920x1080"
        chunk_target = [60, 90]
        logo_h, mx, my = 54, 40, 34
        max_words = 11

    srt_name = f"subtitles_{lang}.srt" if lang else "subtitles.srt"

    cfg: dict = {
        "slug": slug,
        "title": title,
        "created": dt.date.today().isoformat(),
        "status": "brief",
        "structure": structure,
        "format": {
            "aspect": aspect,
            "size": size,
            "fps": fps,
            "duration_policy": "flexible",
            "part_chunk_target_sec": chunk_target,
            "target_duration_sec": target_duration_sec,
        },
        "style": {
            "slug": style_slug or None,
            "source": style_source or None,
            "background_tone": bg_tone,
        },
        "voice": {
            "engine": voice_engine,
            "voice": voice,
            "ref_audio": None,
            "lang": lang,
            "precision": "fp32",
        },
        "subtitle": {
            "mode": "karaoke-burnin",
            "style": "3-state-contrast-aware",
            "export_srt": True,
            "srt_filename": srt_name,
            "max_lines": 2,
            "max_words_per_cue": max_words,
            "position": "bottom",
            "colors": {
                "preset": "auto",
                "bg": None,
                "border": None,
                "upcoming": None,
                "active": None,
                "spoken": None,
            },
        },
        "brand": {
            "logo": {
                "enabled": True,
                "position": "top-left",
                "variant": "auto",
                "height_px": logo_h,
                "margin_x": mx,
                "margin_y": my,
                "opacity": 0.92,
            }
        },
        "editorial": {
            "hook_within_sec": 3,
            "no_slow_intro": True,
            "no_default_cta": True,
            "max_code_lines": 10,
        },
        "review": {
            "mode": "interactive",
            "producer_model": None,
            "cross_reviewer_model": None,
            "max_auto_revisions": 2,
            "escalate_on_blocker": True,
        },
        "compute": {
            "mode": compute_mode,
            "offload": list(offload_steps or []),
            "colab_drive_dir": "MyDrive/lemo-opuscar-jobs",
        },
    }

    if structure == "multi-part":
        cfg["parts"] = list(parts or [])
        cfg["merge"] = {
            "enabled": True,
            "transition": "fade",
            "transition_dur": 0.5,
            "encoder": "auto",
            "reencode": False,
        }
    elif structure == "part":
        cfg["parent_slug"] = parent_slug
        cfg["part_index"] = part_index
    return cfg


def create_part_from_parent(
    parent_dir: Path,
    part_slug: str,
    part_title: str,
    part_index: int | None,
    workspace_root: Path,
    force: bool = False,
) -> Path:
    parent_json = parent_dir / "video.json"
    if not parent_json.is_file():
        raise FileNotFoundError(f"Parent video.json not found in {parent_dir}")
    parent_cfg = json.loads(parent_json.read_text(encoding="utf-8-sig"))

    parts_list = list(parent_cfg.get("parts") or [])
    if part_slug not in parts_list:
        parts_list.append(part_slug)
    parent_cfg["structure"] = "multi-part"
    parent_cfg["parts"] = parts_list
    parent_cfg.setdefault("merge", {
        "enabled": True,
        "transition": "fade",
        "transition_dur": 0.5,
        "encoder": "auto",
        "reencode": False,
    })
    parent_json.write_text(json.dumps(parent_cfg, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    if part_index is None:
        part_index = parts_list.index(part_slug) + 1

    part_dir = parent_dir / "parts" / part_slug
    part_dir.mkdir(parents=True, exist_ok=True)
    part_json = part_dir / "video.json"
    if part_json.exists() and not force:
        raise FileExistsError(f"Part video.json already exists at {part_json} (pass --force to overwrite)")

    fmt = parent_cfg.get("format") or {}
    style = parent_cfg.get("style") or {}
    voice = parent_cfg.get("voice") or {}
    compute = parent_cfg.get("compute") or {}

    part_cfg = build_video_config(
        slug=part_slug,
        title=part_title or f"{parent_cfg.get('title', parent_dir.name)} — Part {part_index}",
        aspect=fmt.get("aspect", "16:9"),
        fps=int(fmt.get("fps", 24)),
        lang=voice.get("lang", "vi"),
        voice_engine=voice.get("engine", "vieneu"),
        voice=voice.get("voice", "Hải Đăng"),
        style_slug=None,
        style_source=None,
        bg_tone=style.get("background_tone", "dark"),
        structure="part",
        parent_slug=parent_cfg.get("slug", parent_dir.name),
        part_index=part_index,
        target_duration_sec=fmt.get("part_chunk_target_sec"),
        compute_mode=compute.get("mode", "local"),
        offload_steps=list(compute.get("offload") or []),
    )
    part_json.write_text(json.dumps(part_cfg, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    prepare_film(part_dir, workspace_root)
    return part_dir


def main() -> int:
    _ensure_utf8()
    default_ws = os.environ.get("LEMO_WORKSPACE") or str(Path.cwd())

    ap = argparse.ArgumentParser(description="Create a Lemo-Opuscar film folder (single or multi-part) or add a part.")
    ap.add_argument("slug", nargs="?", help="Lowercase hyphenated folder name (e.g. concurrency-error)")
    ap.add_argument("--title", default="", help="Human-readable video or part title")
    ap.add_argument("--aspect", choices=("16:9", "9:16"), default="16:9")
    ap.add_argument("--fps", type=int, default=24)
    ap.add_argument("--lang", default="vi", help="Film language code (vi, en, zh, ...)")
    ap.add_argument("--engine", default="", help="Voice engine override (vieneu, kokoro, edge-tts)")
    ap.add_argument("--voice", default="", help="Narrator voice name")
    ap.add_argument("--style", default="", help="Optional style slug if already chosen")
    ap.add_argument("--style-source", choices=("library", "my-styles", ""), default="")
    ap.add_argument("--bg-tone", choices=("dark", "light", "mixed"), default="dark")
    ap.add_argument("--target-sec", nargs=2, type=int, metavar=("MIN", "MAX"), help="Optional explicit duration range")
    ap.add_argument("--parts", type=int, default=0, help="Initialize N independent part folders under <slug>/parts/part-XX/")
    ap.add_argument("--add-part", default="", help="Add a part subfolder (e.g. part-01) under --parent <film_dir>")
    ap.add_argument("--parent", default="", help="Parent film directory when using --add-part")
    ap.add_argument("--dir", default=default_ws, help="Parent workspace directory (default: $LEMO_WORKSPACE or cwd)")
    ap.add_argument("--compute", choices=("local", "hybrid-colab"), default="local", help="Execution mode (local vs hybrid-colab)")
    ap.add_argument("--offload", default="", help="Comma-separated stages to offload to Colab: voice,asr,render,mux")
    ap.add_argument("--force", action="store_true", help="Overwrite existing video.json if present")
    args = ap.parse_args()

    if args.add_part:
        if not args.parent:
            print("--add-part requires --parent <film_dir>.", file=sys.stderr)
            return 2
        if not SLUG_RE.match(args.add_part):
            print(f"Invalid part slug {args.add_part!r}: use lowercase letters, digits, and hyphens.", file=sys.stderr)
            return 2
        parent_dir = Path(args.parent).resolve()
        ws_root = Path(args.dir).resolve() if args.dir != default_ws else parent_dir.parent
        part_dir = create_part_from_parent(
            parent_dir=parent_dir,
            part_slug=args.add_part,
            part_title=args.title.strip(),
            part_index=None,
            workspace_root=ws_root,
            force=args.force,
        )
        print(f"Added part folder: {part_dir}")
        return 0

    if not args.slug or not SLUG_RE.match(args.slug):
        print(f"Invalid or missing slug {args.slug!r}: use lowercase letters, digits, and hyphens.", file=sys.stderr)
        return 2

    parent_dir = Path(args.dir).resolve()
    film_dir = parent_dir / args.slug
    film_dir.mkdir(parents=True, exist_ok=True)
    cfg_path = film_dir / "video.json"
    if cfg_path.exists() and not args.force:
        print(f"video.json already exists at {cfg_path} (pass --force to overwrite).", file=sys.stderr)
        return 2

    def_engine, def_voice = _default_voice_for_lang(args.lang)
    voice_engine = args.engine.strip() or def_engine
    voice_name = args.voice.strip() or def_voice
    title = args.title.strip() or args.slug.replace("-", " ").title()
    part_slugs = [f"part-{i:02d}" for i in range(1, args.parts + 1)] if args.parts > 0 else []
    structure = "multi-part" if part_slugs else "single"

    valid_offload = {"voice", "asr", "render", "mux"}
    offload_steps = [s.strip().lower() for s in args.offload.split(",") if s.strip()]
    bad_offload = [s for s in offload_steps if s not in valid_offload]
    if bad_offload:
        print(f"Invalid --offload stage(s) {bad_offload}: choose from voice,asr,render,mux.", file=sys.stderr)
        return 2
    compute_mode = "hybrid-colab" if offload_steps and args.compute == "local" else args.compute

    cfg = build_video_config(
        slug=args.slug,
        title=title,
        aspect=args.aspect,
        fps=args.fps,
        lang=args.lang,
        voice_engine=voice_engine,
        voice=voice_name,
        style_slug=args.style.strip() or None,
        style_source=args.style_source.strip() or None,
        bg_tone=args.bg_tone,
        structure=structure,
        parts=part_slugs,
        target_duration_sec=list(args.target_sec) if args.target_sec else None,
        compute_mode=compute_mode,
        offload_steps=offload_steps,
    )
    cfg_path.write_text(json.dumps(cfg, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    manifest = prepare_film(film_dir, parent_dir)
    print(f"Created film folder: {film_dir} (structure={structure})")
    print(f"Config: {cfg_path}")
    print(f"Logo status: {manifest['logo']['source']} -> {manifest['logo']['url'] or 'disabled'}")

    for idx, pslug in enumerate(part_slugs, start=1):
        pdir = create_part_from_parent(
            parent_dir=film_dir,
            part_slug=pslug,
            part_title=f"{title} — Part {idx}",
            part_index=idx,
            workspace_root=parent_dir,
            force=args.force,
        )
        print(f"  Initialized part: {pdir}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
