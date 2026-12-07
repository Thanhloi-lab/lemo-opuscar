"""Chroma-key, silhouette-mask & multi-frame cycle extractor for Disaster Cutaway Documentary.

Features:
  1. Pure chroma-green (#00FF00) or chroma-magenta (#FF00FF) keying + strong edge despill.
  2. `--as-mask`: converts solid black silhouettes on chroma-green into pure white (#FFFFFF)
     antialiased RGBA masks so Canvas 2D can tint ANY fill color, outline color, reflective
     stripes, or neon glow at runtime with zero regeneration.
  3. `--sort y | x | rowcol` (with `--rows N`): deterministic left-to-right row-major ordering
     for 1x3, 3x1, 2x3, and 2x4 sprite sheets.
  4. `--anchor feet|center`: optional uniform-canvas alignment across a multi-frame animation
     cycle so stepped 4-8 fps swaps have zero vertical bounce or drift.
  5. Writes tight RGBA PNGs, dark-background verification sheet (*_debug.jpg), and updates
     `index.json`.

Usage:
  python extract_cutouts.py sheet.jpg out_dir --names a b c --sort rowcol --rows 2 [--as-mask] [--anchor feet]
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi


def chroma_key(img: Image.Image, key_mode: str = "green", as_mask: bool = False) -> tuple[np.ndarray, np.ndarray]:
    arr = np.asarray(img.convert("RGB"), dtype=np.float32)
    r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]

    if key_mode == "green":
        dom = g - np.maximum(r, b)
        lo, hi = (22.0, 68.0) if as_mask else (26.0, 74.0)
        t = np.clip((dom - lo) / (hi - lo), 0.0, 1.0)
        alpha = 1.0 - t * t * (3.0 - 2.0 * t)
        if as_mask:
            # Pure white RGBA mask preserving smooth antialiased silhouette alpha
            white = np.full_like(r, 255.0)
            rgba = np.dstack([white, white, white, alpha * 255.0]).clip(0, 255).astype(np.uint8)
            return rgba, alpha

        spill = np.clip((dom - 4.0) / 36.0, 0.0, 1.0)
        g2 = g - spill * np.maximum(dom - 2.0, 0.0)
        rim = (alpha > 0.05) & (alpha < 0.92)
        g2 = np.where(rim, np.minimum(g2, np.maximum(r, b) * 0.92), g2)
        rgba = np.dstack([r, g2, b, alpha * 255.0]).clip(0, 255).astype(np.uint8)
        return rgba, alpha

    if key_mode == "magenta":
        dom = np.minimum(r, b) - g
        lo, hi = 26.0, 74.0
        t = np.clip((dom - lo) / (hi - lo), 0.0, 1.0)
        alpha = 1.0 - t * t * (3.0 - 2.0 * t)
        if as_mask:
            white = np.full_like(r, 255.0)
            rgba = np.dstack([white, white, white, alpha * 255.0]).clip(0, 255).astype(np.uint8)
            return rgba, alpha

        spill = np.clip((dom - 4.0) / 36.0, 0.0, 1.0)
        r2 = r - spill * np.maximum(r - g - 2.0, 0.0) * 0.85
        b2 = b - spill * np.maximum(b - g - 2.0, 0.0) * 0.85
        rgba = np.dstack([r2, g, b2, alpha * 255.0]).clip(0, 255).astype(np.uint8)
        return rgba, alpha

    raise ValueError(f"Unsupported key_mode: {key_mode!r}")


def _sort_items(items: list[dict], sort_mode: str, rows: int, img_h: int) -> list[dict]:
    if sort_mode == "x":
        return sorted(items, key=lambda d: (d["cx"], d["cy"]))
    if sort_mode == "y":
        return sorted(items, key=lambda d: (d["cy"], d["cx"]))
    if sort_mode == "rowcol":
        r = max(1, rows)
        band = img_h / r
        return sorted(items, key=lambda d: (min(r - 1, int(d["cy"] // band)), d["cx"]))
    return items


def _normalize_group_crops(crops: list[tuple[str, np.ndarray]], anchor: str) -> list[tuple[str, np.ndarray]]:
    """Pad all frames of a multi-frame cycle to the same canvas size aligned by anchor."""
    if len(crops) <= 1 or anchor == "none":
        return crops
    max_w = max(c.shape[1] for _, c in crops)
    max_h = max(c.shape[0] for _, c in crops)
    aligned = []
    for name, c in crops:
        h, w = c.shape[:2]
        canvas = np.zeros((max_h, max_w, 4), dtype=np.uint8)
        ox = (max_w - w) // 2
        if anchor == "feet":
            oy = max_h - h
        else:
            oy = (max_h - h) // 2
        canvas[oy : oy + h, ox : ox + w] = c
        aligned.append((name, canvas))
    return aligned


def extract_sheet(
    sheet_path: Path,
    out_dir: Path,
    names: list[str] | None = None,
    sort_mode: str = "y",
    rows: int = 1,
    key_mode: str = "green",
    as_mask: bool = False,
    anchor: str = "none",
    normalize_prefixes: list[str] | None = None,
    dilate_px: int = 12,
    min_area: int = 2200,
    pad: int = 10,
) -> dict:
    out_dir.mkdir(parents=True, exist_ok=True)
    img = Image.open(sheet_path).convert("RGB")
    rgba, alpha = chroma_key(img, key_mode=key_mode, as_mask=as_mask)

    solid = alpha > 0.45
    solid = ndi.binary_opening(solid, iterations=1)
    grown = ndi.binary_dilation(solid, iterations=dilate_px)
    labeled, _ = ndi.label(grown)
    slices = ndi.find_objects(labeled)

    items = []
    for idx, sl in enumerate(slices):
        if sl is None:
            continue
        ys, xs = sl
        comp_mask = (labeled[sl] == (idx + 1)) & solid[sl]
        area = int(comp_mask.sum())
        if area < min_area:
            continue
        py, px = np.where(comp_mask)
        y0 = max(0, ys.start + int(py.min()) - pad)
        y1 = min(rgba.shape[0], ys.start + int(py.max()) + 1 + pad)
        x0 = max(0, xs.start + int(px.min()) - pad)
        x1 = min(rgba.shape[1], xs.start + int(px.max()) + 1 + pad)
        items.append({
            "label": idx + 1,
            "bbox": [x0, y0, x1, y1],
            "cx": (x0 + x1) * 0.5,
            "cy": (y0 + y1) * 0.5,
            "area": area,
        })

    items = _sort_items(items, sort_mode=sort_mode, rows=rows, img_h=rgba.shape[0])

    # Build raw crops + dark-background verification image
    dbg_bg = Image.new("RGB", (rgba.shape[1], rgba.shape[0]), (22, 34, 48))
    rgba_pil = Image.fromarray(rgba, mode="RGBA")
    dbg_bg.paste(rgba_pil, (0, 0), rgba_pil)
    draw = ImageDraw.Draw(dbg_bg)

    raw_crops: list[tuple[str, np.ndarray, list[int]]] = []
    for i, item in enumerate(items):
        name = names[i] if names and i < len(names) else f"{sheet_path.stem}_{i + 1:02d}"
        x0, y0, x1, y1 = item["bbox"]
        crop = rgba[y0:y1, x0:x1].copy()
        keep = labeled[y0:y1, x0:x1] == item["label"]
        crop[..., 3] = np.where(keep, crop[..., 3], 0)
        crop[..., 3] = np.where(crop[..., 3] < 8, 0, crop[..., 3])
        raw_crops.append((name, crop, item["bbox"]))
        draw.rectangle([x0, y0, x1, y1], outline=(56, 189, 248), width=3)
        draw.text((x0 + 8, max(4, y0 - 20)), f"{i + 1}:{name}", fill=(255, 255, 255))

    # Optional frame normalization per animation prefix
    crop_map = {n: c for n, c, _ in raw_crops}
    if normalize_prefixes and anchor != "none":
        for pref in normalize_prefixes:
            grp = [(n, crop_map[n]) for n, _, _ in raw_crops if n.startswith(pref)]
            for n, aligned in _normalize_group_crops(grp, anchor=anchor):
                crop_map[n] = aligned
    elif anchor != "none" and not normalize_prefixes:
        grp = [(n, crop_map[n]) for n, _, _ in raw_crops]
        for n, aligned in _normalize_group_crops(grp, anchor=anchor):
            crop_map[n] = aligned

    entries = {}
    for name, _, bbox in raw_crops:
        crop = crop_map[name]
        out_png = out_dir / f"{name}.png"
        Image.fromarray(crop, mode="RGBA").save(out_png, optimize=True)
        entries[name] = {
            "file": out_png.name,
            "width": int(crop.shape[1]),
            "height": int(crop.shape[0]),
            "mask": bool(as_mask),
            "anchor": anchor,
            "bbox": bbox,
        }

    dbg_path = out_dir / f"{sheet_path.stem}_debug.jpg"
    dbg_bg.save(dbg_path, format="JPEG", quality=88)

    index_path = out_dir / "index.json"
    existing = {}
    if index_path.is_file():
        try:
            existing = json.loads(index_path.read_text(encoding="utf-8"))
        except Exception:
            existing = {}
    existing.update(entries)
    index_path.write_text(json.dumps(existing, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    return entries


def main() -> int:
    ap = argparse.ArgumentParser(description="Extract chroma-keyed cutouts & silhouette masks.")
    ap.add_argument("sheet", type=Path)
    ap.add_argument("out_dir", type=Path)
    ap.add_argument("--names", nargs="*", default=None)
    ap.add_argument("--sort", choices=("x", "y", "rowcol"), default="y")
    ap.add_argument("--rows", type=int, default=1)
    ap.add_argument("--key", choices=("green", "magenta"), default="green")
    ap.add_argument("--as-mask", action="store_true", help="Output pure-white tintable silhouette RGBA masks")
    ap.add_argument("--anchor", choices=("none", "feet", "center"), default="none")
    ap.add_argument("--normalize-prefixes", nargs="*", default=None)
    ap.add_argument("--dilate", type=int, default=12)
    ap.add_argument("--min-area", type=int, default=2200)
    args = ap.parse_args()

    entries = extract_sheet(
        args.sheet,
        args.out_dir,
        names=args.names,
        sort_mode=args.sort,
        rows=args.rows,
        key_mode=args.key,
        as_mask=args.as_mask,
        anchor=args.anchor,
        normalize_prefixes=args.normalize_prefixes,
        dilate_px=args.dilate,
        min_area=args.min_area,
    )
    print(f"Extracted {len(entries)} items from {args.sheet.name}: {list(entries.keys())}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
