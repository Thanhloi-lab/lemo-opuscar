"""Generate a labeled 2x2 comparison board from Lemo-Opuscar & ~/lemo-my-styles posters."""
from __future__ import annotations

import argparse
import json
import math
import os
import shutil
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

LIB_ROOT = Path(__file__).resolve().parent.parent


def _ensure_utf8() -> None:
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            try:
                stream.reconfigure(encoding="utf-8", errors="replace")
            except Exception:
                pass


def _load_font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    candidates = (
        [
            r"C:\Windows\Fonts\segoeuib.ttf",
            r"C:\Windows\Fonts\arialbd.ttf",
            "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        ]
        if bold
        else [
            r"C:\Windows\Fonts\segoeui.ttf",
            r"C:\Windows\Fonts\arial.ttf",
            "/System/Library/Fonts/Supplemental/Arial.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        ]
    )
    for path in candidates:
        if Path(path).is_file():
            try:
                return ImageFont.truetype(path, size=size)
            except OSError:
                pass
    return ImageFont.load_default()


def resolve_style_entry(slug: str, lib_dir: Path, my_styles_dir: Path) -> dict:
    """Look up a style in ~/lemo-my-styles, then $LIB/my-styles/, then $LIB/styles/."""
    for custom_root in (my_styles_dir, lib_dir / "my-styles"):
        custom_dir = custom_root / slug
        if custom_dir.is_dir():
            meta_path = custom_dir / "style.json"
            meta = json.loads(meta_path.read_text(encoding="utf-8-sig")) if meta_path.is_file() else {}
            poster = next((custom_dir / n for n in ("styleframe.jpg", "test.jpg", "poster.jpg") if (custom_dir / n).is_file()), None)
            if poster is None:
                raise FileNotFoundError(f"Custom style {slug!r} has no sample image in {custom_dir}")
            based_on = meta.get("based_on") or "custom"
            return {
                "slug": slug,
                "name": meta.get("en") or slug,
                "category": f"My Style (based on {based_on})",
                "source": "my-styles",
                "needs_image_gen": "image-generation" in (meta.get("needs") or []),
                "poster": poster,
            }

    lib_style_dir = lib_dir / "styles" / slug
    if lib_style_dir.is_dir():
        meta_path = lib_style_dir / "style.json"
        meta = json.loads(meta_path.read_text(encoding="utf-8-sig")) if meta_path.is_file() else {}
        poster = lib_style_dir / "poster.jpg"
        if not poster.is_file():
            raise FileNotFoundError(f"Library style {slug!r} missing poster.jpg at {poster}")
        return {
            "slug": slug,
            "name": meta.get("en") or slug,
            "category": meta.get("category_en") or "Library",
            "source": "library",
            "needs_image_gen": "image-generation" in (meta.get("needs") or []),
            "poster": poster,
        }

    raise FileNotFoundError(f"Style {slug!r} not found in {my_styles_dir} or {lib_dir / 'styles'}")


def render_board(entries: list[dict], out_path: Path, cols: int = 2, tile_w: int = 920) -> Path:
    img_h = round(tile_w * 9 / 16)
    header_h = 88
    tile_h = header_h + img_h
    pad = 28
    gap = 24
    rows = math.ceil(len(entries) / cols)

    canvas_w = pad * 2 + cols * tile_w + (cols - 1) * gap
    canvas_h = pad * 2 + rows * tile_h + (rows - 1) * gap
    board = Image.new("RGB", (canvas_w, canvas_h), (15, 23, 42))
    draw = ImageDraw.Draw(board)

    font_title = _load_font(28, bold=True)
    font_sub = _load_font(19, bold=False)

    for idx, entry in enumerate(entries):
        col = idx % cols
        row = idx // cols
        x0 = pad + col * (tile_w + gap)
        y0 = pad + row * (tile_h + gap)

        draw.rounded_rectangle(
            [x0, y0, x0 + tile_w, y0 + tile_h],
            radius=16,
            fill=(24, 34, 56),
            outline=(56, 189, 248) if idx == 0 else (71, 85, 105),
            width=3 if idx == 0 else 2,
        )

        tag = f"#{idx + 1} · {entry['name']}  [{entry['slug']}]"
        if idx == 0:
            tag += "  ★ Recommended"
        draw.text((x0 + 20, y0 + 14), tag, font=font_title, fill=(248, 250, 252))

        source_label = "My Style" if entry["source"] == "my-styles" else "Library"
        sub = f"{entry['category']} · {source_label}"
        if entry["needs_image_gen"]:
            sub += " · ✦ Image-Gen"
        draw.text((x0 + 20, y0 + 50), sub, font=font_sub, fill=(148, 163, 184))

        with Image.open(entry["poster"]) as src:
            im = src.convert("RGB")
            scale = min(tile_w / im.width, img_h / im.height)
            nw, nh = round(im.width * scale), round(im.height * scale)
            resized = im.resize((nw, nh), Image.Resampling.LANCZOS)
            px = x0 + (tile_w - nw) // 2
            py = y0 + header_h + (img_h - nh) // 2
            board.paste(resized, (px, py))

    out_path.parent.mkdir(parents=True, exist_ok=True)
    board.save(out_path, format="JPEG", quality=92, optimize=True)
    return out_path


def main() -> int:
    _ensure_utf8()
    default_lib = os.environ.get("LEMO_OPUSCAR_HOME") or str(LIB_ROOT)
    default_my = os.environ.get("LEMO_MY_STYLES") or str(Path.home() / "lemo-my-styles")

    ap = argparse.ArgumentParser(description="Build a labeled comparison image of candidate styles.")
    ap.add_argument("slugs", nargs="+", help="Style slugs (e.g. dark-keynote blueprint chalkboard)")
    ap.add_argument("--out", required=True, help="Output JPEG path")
    ap.add_argument("--lib", default=default_lib, help="Path to Lemo-Opuscar library")
    ap.add_argument("--my-styles", default=default_my, help="Path to ~/lemo-my-styles")
    ap.add_argument("--cols", type=int, default=2)
    ap.add_argument("--copy-singles", help="Optional directory to copy individual poster files into")
    args = ap.parse_args()

    entries = [resolve_style_entry(s, Path(args.lib), Path(args.my_styles)) for s in args.slugs]
    out_path = render_board(entries, Path(args.out), cols=max(1, args.cols))

    if args.copy_singles:
        singles_dir = Path(args.copy_singles)
        singles_dir.mkdir(parents=True, exist_ok=True)
        for i, entry in enumerate(entries, start=1):
            shutil.copy2(entry["poster"], singles_dir / f"{i:02d}_{entry['slug']}{entry['poster'].suffix}")

    print(f"Style board written: {out_path} ({len(entries)} styles)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
