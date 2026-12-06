"""Stage film runtime assets (.runtime/logo.*, .runtime/overlay.js, .runtime/runtime_manifest.json).

Resolves:
1. Parent config inheritance: when <film_dir> is inside <parent>/parts/<part_slug>/, unset style/subtitle/brand
   settings inherit from <parent>/video.json without mutating the part's video.json on disk.
2. 3-tier brand logo priority:
   <film_dir>/logos/ (part-override / video-override)
   -> <parent_film_dir>/logos/ (video-override, when running inside parts/)
   -> <workspace>/assets/logos/ (parent-default)
   If no logo exists anywhere (e.g. a brand-new workspace without logos yet), logo is gracefully disabled.
3. Contrast-aware 3-state karaoke palette (upcoming, active, spoken) with WCAG 2.1 contrast check (>= 4.5:1).
4. Stages assets inside <film_dir>/.runtime/ so Lemo-Opuscar's serve.mjs (/@film/ jail) can load them safely.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import sys
from pathlib import Path

LOGO_EXTS = (".svg", ".png", ".webp", ".jpg", ".jpeg")

SCENE_BACKGROUNDS = {
    "dark": (15, 23, 42),      # #0F172A
    "light": (248, 250, 252),  # #F8FAFC
    "mixed": (107, 114, 128),  # #6B7280 (mid-tone/grey worst case)
}

KARAOKE_PRESETS = {
    "dark": {
        "bg": "rgba(10, 15, 28, 0.82)",
        "border": "rgba(148, 163, 184, 0.28)",
        "upcoming": "#CBD5E1",
        "active": "#FF9900",
        "spoken": "#FFFFFF",
    },
    "light": {
        "bg": "rgba(250, 248, 242, 0.92)",
        "border": "rgba(15, 23, 42, 0.18)",
        "upcoming": "#334155",
        "active": "#B45309",
        "spoken": "#0F172A",
    },
    "mixed": {
        "bg": "rgba(12, 16, 26, 0.88)",
        "border": "rgba(226, 232, 240, 0.24)",
        "upcoming": "#E2E8F0",
        "active": "#38BDF8",
        "spoken": "#FFFFFF",
    },
}


def _ensure_utf8() -> None:
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            try:
                stream.reconfigure(encoding="utf-8", errors="replace")
            except Exception:
                pass


def parse_color(spec: str) -> tuple[int, int, int, float]:
    """Parse #RGB, #RRGGBB, rgb(...), or rgba(...) into (r, g, b, a)."""
    s = spec.strip()
    if s.startswith("#"):
        h = s[1:]
        if len(h) == 3:
            r, g, b = (int(c * 2, 16) for c in h)
            return r, g, b, 1.0
        if len(h) == 6:
            return int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 1.0
        if len(h) == 8:
            return int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), int(h[6:8], 16) / 255.0
    m = re.match(r"rgba?\(\s*([^)]+)\)", s, re.I)
    if m:
        parts = [p.strip() for p in m.group(1).split(",")]
        r, g, b = (int(float(parts[i])) for i in range(3))
        a = float(parts[3]) if len(parts) > 3 else 1.0
        return r, g, b, max(0.0, min(1.0, a))
    raise ValueError(f"Unsupported color format: {spec!r}")


def composite_rgba(fg: tuple[int, int, int, float], bg_rgb: tuple[int, int, int]) -> tuple[int, int, int]:
    r, g, b, a = fg
    br, bg_c, bb = bg_rgb
    return (
        round(r * a + br * (1.0 - a)),
        round(g * a + bg_c * (1.0 - a)),
        round(b * a + bb * (1.0 - a)),
    )


def relative_luminance(rgb: tuple[int, int, int]) -> float:
    def _lin(c: int) -> float:
        x = c / 255.0
        return x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4

    r, g, b = (_lin(v) for v in rgb)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contrast_ratio(c1: tuple[int, int, int], c2: tuple[int, int, int]) -> float:
    l1 = relative_luminance(c1)
    l2 = relative_luminance(c2)
    hi, lo = max(l1, l2), min(l1, l2)
    return (hi + 0.05) / (lo + 0.05)


def find_parent_film(film_dir: Path) -> tuple[Path | None, dict | None]:
    """Return (parent_film_dir, parent_cfg) when film_dir is <parent>/parts/<part_slug>/."""
    if film_dir.parent.name != "parts":
        return None, None
    parent_dir = film_dir.parent.parent
    parent_json = parent_dir / "video.json"
    if not parent_json.is_file():
        return None, None
    return parent_dir, json.loads(parent_json.read_text(encoding="utf-8-sig"))


def merge_with_parent(part_cfg: dict, parent_cfg: dict | None) -> dict:
    """Inherit unset style/subtitle/brand values from parent video.json without mutating disk."""
    if not parent_cfg:
        return part_cfg

    merged = json.loads(json.dumps(part_cfg))
    p_style = parent_cfg.get("style") or {}
    c_style = merged.setdefault("style", {})
    if not c_style.get("slug"):
        if p_style.get("slug"):
            c_style["slug"] = p_style["slug"]
        if p_style.get("source") and not c_style.get("source"):
            c_style["source"] = p_style["source"]
        if p_style.get("background_tone"):
            c_style["background_tone"] = p_style["background_tone"]
    else:
        if not c_style.get("source") and p_style.get("source"):
            c_style["source"] = p_style["source"]
        if not c_style.get("background_tone") and p_style.get("background_tone"):
            c_style["background_tone"] = p_style["background_tone"]

    p_sub = parent_cfg.get("subtitle") or {}
    c_sub = merged.setdefault("subtitle", {})
    p_colors = p_sub.get("colors") or {}
    c_colors = c_sub.setdefault("colors", {})
    if (not c_colors.get("preset") or c_colors.get("preset") == "auto") and p_colors.get("preset"):
        c_colors["preset"] = p_colors["preset"]
    for k in ("bg", "border", "upcoming", "active", "spoken"):
        if c_colors.get(k) is None and p_colors.get(k) is not None:
            c_colors[k] = p_colors[k]

    p_logo = ((parent_cfg.get("brand") or {}).get("logo")) or {}
    c_logo = merged.setdefault("brand", {}).setdefault("logo", {})
    for k, v in p_logo.items():
        if c_logo.get(k) is None:
            c_logo[k] = v

    return merged


def _pick_logo_in_dir(logo_dir: Path, bg_tone: str, variant: str) -> Path | None:
    if not logo_dir.is_dir():
        return None
    candidates = [
        p for p in sorted(logo_dir.iterdir())
        if p.is_file() and not p.name.startswith(".") and p.suffix.lower() in LOGO_EXTS
    ]
    if not candidates:
        return None

    for p in candidates:
        if p.name == variant or p.stem == variant:
            return p
    if bg_tone == "dark":
        for p in candidates:
            n = p.name.lower()
            if ("transparent" in n or "light" in n) and "dark-ink" not in n:
                return p
    elif bg_tone == "light":
        for p in candidates:
            n = p.name.lower()
            if "dark-ink" in n or "dark" in n:
                return p
    elif bg_tone == "mixed":
        for p in candidates:
            n = p.name.lower()
            if "badge" in n or p.stem in ("logo", "channel-logo"):
                return p

    ext_rank = {ext: idx for idx, ext in enumerate(LOGO_EXTS)}
    candidates.sort(key=lambda p: (ext_rank.get(p.suffix.lower(), 99), p.name.lower()))
    return candidates[0]


def resolve_logo(
    film_dir: Path,
    workspace_root: Path,
    video_cfg: dict,
    parent_film_dir: Path | None = None,
) -> tuple[Path | None, str]:
    """3-tier logo resolution: <film>/logos/ -> <parent_film>/logos/ -> <workspace>/assets/logos/ -> none."""
    bg_tone = (video_cfg.get("style") or {}).get("background_tone") or "dark"
    logo_cfg = ((video_cfg.get("brand") or {}).get("logo")) or {}
    variant = str(logo_cfg.get("variant") or "auto").strip()
    is_part = parent_film_dir is not None

    # Tier 1: Film/part-specific override
    picked = _pick_logo_in_dir(film_dir / "logos", bg_tone, variant)
    if picked is not None:
        return picked, ("part-override" if is_part else "video-override")

    # Tier 2: Parent multi-part video override
    if parent_film_dir is not None:
        picked = _pick_logo_in_dir(parent_film_dir / "logos", bg_tone, variant)
        if picked is not None:
            return picked, "video-override"

    # Tier 3: Workspace default logos (if present)
    parent_dir = workspace_root / "assets" / "logos"
    picked = _pick_logo_in_dir(parent_dir, bg_tone, variant)
    if picked is not None:
        return picked, "parent-default"

    return None, "none"


def resolve_subtitle_colors(video_cfg: dict) -> tuple[dict, dict]:
    """Resolve 3-state karaoke colors and evaluate WCAG contrast ratios."""
    bg_tone = (video_cfg.get("style") or {}).get("background_tone") or "dark"
    if bg_tone not in KARAOKE_PRESETS:
        bg_tone = "mixed"

    sub_cfg = video_cfg.get("subtitle") or {}
    raw_colors = sub_cfg.get("colors") or {}
    preset_name = raw_colors.get("preset") or "auto"
    base_key = bg_tone if preset_name == "auto" or preset_name not in KARAOKE_PRESETS else preset_name
    base = dict(KARAOKE_PRESETS[base_key])

    resolved = {}
    for k in ("bg", "border", "upcoming", "active", "spoken"):
        resolved[k] = raw_colors.get(k) or base[k]

    scene_rgb = SCENE_BACKGROUNDS.get(bg_tone, SCENE_BACKGROUNDS["mixed"])
    pill_rgb = composite_rgba(parse_color(resolved["bg"]), scene_rgb)
    grey_pill_rgb = composite_rgba(parse_color(resolved["bg"]), (128, 128, 128))

    ratios = {}
    min_ratio = 999.0
    for state in ("upcoming", "active", "spoken"):
        fg_rgb = composite_rgba(parse_color(resolved[state]), pill_rgb)
        r_scene = round(contrast_ratio(fg_rgb, pill_rgb), 2)
        r_grey = round(contrast_ratio(fg_rgb, grey_pill_rgb), 2)
        ratios[state] = {"vs_scene_pill": r_scene, "vs_grey_pill": r_grey, "pass_4_5": r_scene >= 4.5}
        min_ratio = min(min_ratio, r_scene)

    report = {
        "preset_used": base_key,
        "background_tone": bg_tone,
        "composited_pill_rgb": list(pill_rgb),
        "states": ratios,
        "min_contrast": round(min_ratio, 2),
        "all_pass_4_5": min_ratio >= 4.5,
    }
    return resolved, report


def _infer_workspace_root(film_dir: Path, parent_film_dir: Path | None, explicit_ws: Path | None) -> Path:
    if explicit_ws is not None:
        return explicit_ws.resolve()
    env_ws = os.environ.get("LEMO_WORKSPACE")
    if env_ws:
        return Path(env_ws).resolve()
    if parent_film_dir is not None:
        return parent_film_dir.parent
    return film_dir.parent


def prepare_film(film_dir: Path, workspace_root: Path | None = None, strict_contrast: bool = False) -> dict:
    film_dir = film_dir.resolve()
    video_json = film_dir / "video.json"
    if not video_json.is_file():
        raise FileNotFoundError(f"Missing video.json in {film_dir}")
    raw_cfg = json.loads(video_json.read_text(encoding="utf-8-sig"))
    parent_film_dir, parent_cfg = find_parent_film(film_dir)
    effective_cfg = merge_with_parent(raw_cfg, parent_cfg)
    ws_root = _infer_workspace_root(film_dir, parent_film_dir, workspace_root)

    runtime_dir = film_dir / ".runtime"
    runtime_dir.mkdir(parents=True, exist_ok=True)

    logo_src, logo_source = resolve_logo(film_dir, ws_root, effective_cfg, parent_film_dir=parent_film_dir)
    for old in runtime_dir.glob("logo.*"):
        old.unlink()

    logo_cfg = ((effective_cfg.get("brand") or {}).get("logo")) or {}
    if logo_src is not None:
        logo_dst = runtime_dir / f"logo{logo_src.suffix.lower()}"
        shutil.copy2(logo_src, logo_dst)
        logo_enabled = bool(logo_cfg.get("enabled", True))
        logo_url = f"./.runtime/{logo_dst.name}"
        logo_orig = str(logo_src)
    else:
        logo_enabled = False
        logo_url = None
        logo_orig = None

    overlay_src = Path(__file__).resolve().parent / "overlay.js"
    if not overlay_src.is_file():
        raise FileNotFoundError(f"Missing studio overlay module: {overlay_src}")
    shutil.copy2(overlay_src, runtime_dir / "overlay.js")

    colors, contrast_report = resolve_subtitle_colors(effective_cfg)

    manifest = {
        "slug": effective_cfg.get("slug", film_dir.name),
        "parent_slug": parent_cfg.get("slug") if parent_cfg else effective_cfg.get("parent_slug"),
        "logo": {
            "enabled": logo_enabled,
            "source": logo_source,
            "original_path": logo_orig,
            "url": logo_url,
            "position": logo_cfg.get("position", "top-left"),
            "height_px": logo_cfg.get("height_px", 54),
            "margin_x": logo_cfg.get("margin_x", 40),
            "margin_y": logo_cfg.get("margin_y", 34),
            "opacity": logo_cfg.get("opacity", 0.92),
        },
        "subtitle": {
            "mode": (effective_cfg.get("subtitle") or {}).get("mode", "karaoke-burnin"),
            "style": (effective_cfg.get("subtitle") or {}).get("style", "3-state-contrast-aware"),
            "position": (effective_cfg.get("subtitle") or {}).get("position", "bottom"),
            "max_lines": (effective_cfg.get("subtitle") or {}).get("max_lines", 2),
            "colors": colors,
            "contrast": contrast_report,
        },
    }
    manifest_path = runtime_dir / "runtime_manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    if strict_contrast and not contrast_report["all_pass_4_5"]:
        raise RuntimeError(
            f"Subtitle WCAG contrast below 4.5:1 (min={contrast_report['min_contrast']}): {contrast_report['states']}"
        )
    return manifest


def main() -> int:
    _ensure_utf8()
    ap = argparse.ArgumentParser(description="Stage logo, karaoke colors, and overlay.js into <film_dir>/.runtime/")
    ap.add_argument("film_dir", help="Path to the film or part folder containing video.json")
    ap.add_argument("--workspace", help="Path to workspace root (default: parent of <film_dir>)")
    ap.add_argument("--strict-contrast", action="store_true", help="Exit non-zero if any karaoke color < 4.5:1")
    args = ap.parse_args()

    manifest = prepare_film(
        Path(args.film_dir),
        Path(args.workspace) if args.workspace else None,
        strict_contrast=args.strict_contrast,
    )
    logo = manifest["logo"]
    c = manifest["subtitle"]["contrast"]
    if logo["original_path"]:
        print(f"logo: {logo['source']} -> {logo['url']} ({Path(logo['original_path']).name})")
    else:
        print("logo: none (add files to assets/logos/ or <slug>/logos/ to enable)")
    print(
        f"karaoke contrast ({c['background_tone']}): min={c['min_contrast']} "
        f"[upcoming={c['states']['upcoming']['vs_scene_pill']}, "
        f"active={c['states']['active']['vs_scene_pill']}, "
        f"spoken={c['states']['spoken']['vs_scene_pill']}] "
        f"{'PASS' if c['all_pass_4_5'] else 'WARN'}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
