#!/usr/bin/env python3
r"""Fetch & bake a 3-tier georeferenced satellite + 3D shaded-relief location map pack
for `disaster-cutaway` documentaries — 100% free, zero API keys, licence-clean.

Cherry-picked from Lemo-Opuscar's `satellite-briefing` (nested multi-resolution
georeferenced plates for continuous log zoom) and `map-explainer` (real AWS
Terrain elevation + low-sun 3D directional hillshade & ray-marched cast shadows
+ depth-shaded water), pre-baked offline for deterministic Canvas 2D rendering
via `drawSatelliteLocationDive()` in `disaster_engine.js`.

Data sources & licences (free, no account/API key required):
  - Satellite imagery: EOX Sentinel-2 Cloudless 2016 (`s2cloudless_3857`, CC BY 4.0)
  - Elevation / bathymetry: AWS Terrain Tiles (`terrarium`, SRTM/GMTED/ETOPO1/GEBCO, free w/ attribution)

Usage (from anywhere, using Lemo-Opuscar venv):
  $env:PYTHONUTF8 = "1"
  "F:\MyProject\lemo-opuscar\.venv\Scripts\python.exe" `
    "D:\Accident\theme\disaster-cutaway\demo\tools\fetch_location_map.py" `
    --lat 20.3828 --lon 99.8685 --name "Hang Tham Luang" `
    --out "D:\Accident\<slug>\shared\media\map"

Optional flags:
  --region-km 720        Regional plate width in km (default: 720)
  --area-km 68           Local valley/approach plate width in km (default: 68)
  --site-km 9.5          Close-up site plate width in km (default: 9.5)
  --aspect 1.2           Plate width/height aspect ratio (default: 1.2, covers both 16:9 & 9:16 cleanly)
  --exaggeration 2.6     Vertical relief exaggeration for 3D shading & shadows (default: 2.6)
  --sun-elev 24          Sun elevation angle in degrees (default: 24)
  --sun-azim 305         Sun azimuth in degrees clockwise from North (default: 305 = WNW)
  --grade documentary    Color grade: documentary (default, rich dark-friendly) | analyst (cool grey) | natural
  --route-points "lon,lat;lon,lat"  Ensure `area` plate covers all listed waypoints with margin
  --export-dem           Also write `dem/height.bin`, `dem/albedo.jpg`, `dem/shadow.png`, `dem/meta.json`
                         compatible with Three.js 3D terrain flyovers (`styles/map-explainer`)
  --sources-log <path>   Append licence provenance entry to episode `SOURCES.jsonl`
  --force                Re-download and re-bake plates even if output already exists
"""
from __future__ import annotations

import argparse
import datetime
import io
import json
import math
import os
import sys
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

Image.MAX_IMAGE_PIXELS = None

EOX_TMPL = "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg"
AWS_TMPL = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"
UA = {"User-Agent": "lemo-opuscar-disaster-cutaway/2.2 (documentary-map)"}
EARTH_CIRC_KM = 40075.016686


def _ensure_utf8() -> None:
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            try:
                stream.reconfigure(encoding="utf-8", errors="replace")
            except Exception:
                pass


def lonlat_to_merc_norm(lon: float, lat: float) -> tuple[float, float]:
    """Convert (lon, lat) in degrees to Web Mercator normalized [0..1] coords."""
    lat_c = max(-85.05112878, min(85.05112878, lat))
    x = (lon + 180.0) / 360.0
    rad = math.radians(lat_c)
    y = (1.0 - math.asinh(math.tan(rad)) / math.pi) / 2.0
    return x, y


def merc_norm_to_lonlat(mx: float, my: float) -> tuple[float, float]:
    """Inverse of lonlat_to_merc_norm."""
    lon = mx * 360.0 - 180.0
    lat = math.degrees(math.atan(math.sinh(math.pi * (1.0 - 2.0 * my))))
    return lon, lat


def km_to_merc_delta(km: float, lat: float) -> float:
    """Normalized Web Mercator span corresponding to `km` at latitude `lat`."""
    cos_lat = max(0.08, math.cos(math.radians(lat)))
    return km / (EARTH_CIRC_KM * cos_lat)


def pick_zoom(width_km: float, lat: float, target_px: int, z_min: int, z_max: int, max_tiles: int = 72) -> int:
    """Select the highest tile zoom up to z_max that stays crisp & within max_tiles."""
    cos_lat = max(0.08, math.cos(math.radians(lat)))
    chosen = z_min
    for z in range(z_min, z_max + 1):
        km_per_px = (EARTH_CIRC_KM * cos_lat) / (256.0 * (2 ** z))
        w_px = width_km / km_per_px
        # Estimate tile count assuming aspect ~1.5
        tiles_x = math.ceil(w_px / 256.0) + 1
        tiles_y = math.ceil((w_px / 1.45) / 256.0) + 1
        if tiles_x * tiles_y > max_tiles and chosen >= z_min:
            break
        chosen = z
        if w_px >= target_px:
            break
    return chosen


def fetch_bytes(url: str, retries: int = 5) -> bytes:
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=60) as resp:
                return resp.read()
        except Exception:
            if attempt == retries - 1:
                raise
            time.sleep(1.5 + 2.0 * attempt)
    raise RuntimeError(f"Failed to fetch {url}")


def fetch_tile_mosaic(
    tmpl: str,
    z: int,
    mx0: float,
    my0: float,
    mx1: float,
    my1: float,
    cache_dir: Path,
    prefix: str,
    ext: str,
    workers: int = 8,
) -> tuple[Image.Image, tuple[int, int, int, int]]:
    """Download and stitch Web Mercator tiles covering normalized [mx0..mx1] x [my0..my1]."""
    n = 2 ** z
    tx0 = max(0, min(n - 1, int(math.floor(mx0 * n))))
    tx1 = max(0, min(n - 1, int(math.floor(mx1 * n))))
    ty0 = max(0, min(n - 1, int(math.floor(my0 * n))))
    ty1 = max(0, min(n - 1, int(math.floor(my1 * n))))

    cache_dir.mkdir(parents=True, exist_ok=True)
    jobs = [(x, y) for y in range(ty0, ty1 + 1) for x in range(tx0, tx1 + 1)]

    def _one(xy: tuple[int, int]) -> tuple[tuple[int, int], Image.Image]:
        x, y = xy
        tpath = cache_dir / f"{prefix}_{z}_{x}_{y}.{ext}"
        if tpath.exists() and tpath.stat().st_size > 100:
            raw = tpath.read_bytes()
        else:
            raw = fetch_bytes(tmpl.format(z=z, x=x, y=y))
            tpath.write_bytes(raw)
        return xy, Image.open(io.BytesIO(raw)).convert("RGB")

    mosaic = Image.new("RGB", ((tx1 - tx0 + 1) * 256, (ty1 - ty0 + 1) * 256))
    with ThreadPoolExecutor(max_workers=workers) as ex:
        for (x, y), tile_im in ex.map(_one, jobs):
            mosaic.paste(tile_im, ((x - tx0) * 256, (y - ty0) * 256))
    return mosaic, (tx0, ty0, tx1, ty1)


def crop_mosaic_subpixel(
    arr: np.ndarray,
    tile_box: tuple[int, int, int, int],
    z: int,
    mx0: float,
    my0: float,
    mx1: float,
    my1: float,
    out_w: int,
    out_h: int,
    order: int = 1,
) -> np.ndarray:
    """Resample a stitched tile array cleanly onto the exact normalized Mercator box."""
    tx0, ty0, _, _ = tile_box
    scale = (2 ** z) * 256.0
    px0 = mx0 * scale - tx0 * 256.0
    px1 = mx1 * scale - tx0 * 256.0
    py0 = my0 * scale - ty0 * 256.0
    py1 = my1 * scale - ty0 * 256.0

    xs = (np.arange(out_w, dtype=np.float64) + 0.5) / out_w * (px1 - px0) + px0 - 0.5
    ys = (np.arange(out_h, dtype=np.float64) + 0.5) / out_h * (py1 - py0) + py0 - 0.5
    XX, YY = np.meshgrid(xs, ys)

    if arr.ndim == 2:
        return ndimage.map_coordinates(arr, [YY, XX], order=order, mode="nearest").astype(np.float32)
    chans = [
        ndimage.map_coordinates(arr[..., c], [YY, XX], order=order, mode="nearest")
        for c in range(arr.shape[2])
    ]
    return np.stack(chans, axis=-1).astype(np.float32)


def compute_relief_and_shadows(
    elev_m: np.ndarray,
    km_per_px: float,
    exaggeration: float,
    sun_elev_deg: float,
    sun_azim_deg: float,
) -> tuple[np.ndarray, np.ndarray]:
    """Compute realistic 3D directional hillshade + ray-marched cast shadows from DEM.

    Adapted from Lemo-Opuscar `map-explainer/demo/tools/bake.py`: marching toward
    the low sun with distance-widening penumbra produces crisp, shimmer-free
    3D relief shadows on mountain ridges and valleys.
    """
    H, W = elev_m.shape
    # Smooth DEM quantization smoothly on close zooms while preserving mountain ridges
    if km_per_px < 0.015:
        smooth_sigma = 1.8
    elif km_per_px < 0.04:
        smooth_sigma = 1.0
    else:
        smooth_sigma = 0.5
    h_land = ndimage.gaussian_filter(np.maximum(elev_m, 0.0), sigma=smooth_sigma)

    # Adaptive relief strength: calm on flat plains, photorealistic on close zooms, dramatic regionally
    p5, p98 = np.percentile(h_land, [5, 98])
    relief_span = max(0.0, float(p98 - p5))
    relief_gain = min(1.0, relief_span / 65.0)
    zoom_scale = 0.58 if km_per_px < 0.015 else (0.85 if km_per_px < 0.06 else 1.0)
    eff_ex = exaggeration * zoom_scale * (0.45 + 0.55 * relief_gain)

    m_per_px = max(1.0, km_per_px * 1000.0)
    dz_dy, dz_dx = np.gradient(h_land * eff_ex, m_per_px)
    # Surface normal in (East, North, Up): row index y increases South
    nx = -dz_dx
    ny = dz_dy
    nz = np.ones_like(nx)
    nlen = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-8
    nx /= nlen
    ny /= nlen
    nz /= nlen

    az = math.radians(sun_azim_deg)
    el = math.radians(sun_elev_deg)
    # Sun vector in (East, North, Up)
    sx = math.sin(az) * math.cos(el)
    sy = math.cos(az) * math.cos(el)
    sz = math.sin(el)

    ndotl = np.clip(nx * sx + ny * sy + nz * sz, 0.0, 1.0)
    # Normalize around flat ground response so flat areas stay near 1.0
    flat_dot = max(0.15, sz)
    hillshade = np.clip(0.62 + 0.48 * (ndotl / flat_dot), 0.46, 1.24)
    # Blend toward neutral 1.0 if terrain is completely flat
    hillshade = 1.0 + (hillshade - 1.0) * (0.25 + 0.75 * relief_gain)

    # Ray-marched cast shadows (compute at half-res for speed, then upsample smoothly)
    shadow = np.ones((H, W), dtype=np.float32)
    if relief_span >= 45.0:
        ds = 2 if max(H, W) >= 900 else 1
        y_km = (h_land[::ds, ::ds] / 1000.0) * eff_ex
        sH, sW = y_km.shape
        kx = km_per_px * ds
        kz = km_per_px * ds
        # Step direction in (col, row) toward sun: col increases East (+sx), row increases South (-sy)
        hor = max(1e-6, math.hypot(sx, sy))
        step_col = sx / hor
        step_row = -sy / hor
        tan_el = math.tan(el)

        reach_km = min(48.0, max(4.0, (relief_span / 1000.0) * eff_ex / max(0.15, tan_el) * 1.45))
        step_km = kx * 0.85
        R, C = np.mgrid[0:sH, 0:sW].astype(np.float32)
        occ = np.zeros_like(y_km, dtype=np.float32)
        d = step_km
        while d < reach_km:
            rr = R + step_row * (d / kz)
            cc = C + step_col * (d / kx)
            hs = ndimage.map_coordinates(y_km, [rr, cc], order=1, mode="nearest")
            ray = y_km + d * tan_el
            penumbra = max(0.030, 0.030 + d * 0.050)
            occ = np.maximum(occ, (hs - ray) / penumbra)
            d += step_km * (1.0 + d / max(8.0, reach_km * 0.45))

        lit = np.clip(1.0 - occ * 0.72, 0.0, 1.0)
        lit = lit * lit * (3.0 - 2.0 * lit)
        if km_per_px < 0.025:
            lit = ndimage.gaussian_filter(lit, sigma=1.6)
        if ds > 1:
            shadow = np.asarray(
                Image.fromarray((lit * 255.0 + 0.5).astype(np.uint8)).resize((W, H), Image.BILINEAR),
                dtype=np.float32,
            ) / 255.0
        else:
            shadow = lit.astype(np.float32)

    return hillshade.astype(np.float32), shadow.astype(np.float32)


def shade_and_grade_plate(
    sat_rgb: np.ndarray,
    elev_m: np.ndarray,
    hillshade: np.ndarray,
    shadow: np.ndarray,
    grade: str,
) -> np.ndarray:
    """Apply water depth-shading, baked 3D relief lighting, and documentary color grade."""
    a = np.clip(sat_rgb / 255.0, 0.0, 1.0)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    lum = 0.299 * r + 0.587 * g + 0.114 * b

    # Real ocean/sea mask (avoid false positives in inland mountain shadows!)
    watery = (b > r + 0.018) & (lum < 0.40)
    water = (elev_m <= 0.5) | (watery & (elev_m < 8.0))
    water = ndimage.binary_opening(water, iterations=1)
    water = ndimage.binary_closing(water, iterations=2)
    lab, nlab = ndimage.label(water)
    if nlab > 0:
        sizes = ndimage.sum(water, lab, range(1, nlab + 1))
        min_blob = max(250, int(elev_m.size * 0.0005))
        keep = np.zeros(nlab + 1, dtype=bool)
        keep[1:] = sizes >= min_blob
        water = keep[lab]
    land = ~water

    lin = np.power(a, 2.2)

    # 3D directional lighting + cool sky fill inside cast shadows (avoids crushed black jungles)
    shadow_mix = 0.56 + 0.44 * shadow
    sun_light = hillshade * shadow_mix
    # Warm sun tint on lit slopes, cool slate-blue fill in mountain shadows
    sun_tint = np.stack([
        sun_light * (0.97 + 0.08 * shadow),
        sun_light * (0.99 + 0.03 * shadow),
        sun_light * (1.05 - 0.07 * shadow),
    ], axis=-1)

    if grade == "analyst":
        # Satellite-Briefing inspired cool slate grey grade (marks & amber pins dominate)
        gray = (lin * np.array([0.2126, 0.7152, 0.0722])).sum(axis=-1, keepdims=True)
        land_col = gray + (lin - gray) * 0.26
        land_col = land_col * np.array([0.88, 0.96, 1.05]) * sun_tint
        land_col = np.clip(np.power(np.clip(land_col * 0.96, 0.0, 1.0), 0.92), 0.0, 1.0)
    elif grade == "natural":
        land_col = np.clip(lin * sun_tint, 0.0, 1.0)
    else:
        # "documentary" (default): warm raking-sun 3D relief tuned for BOTH dark forests & bright peaks
        # Gentle shadow lift so dense jungle ridges keep crisp texture while white/amber HUD still pops
        lifted = np.power(np.clip(lin, 0.0, 1.0), 0.90)
        gray = (lifted * np.array([0.2126, 0.7152, 0.0722])).sum(axis=-1, keepdims=True)
        land_col = gray + (lifted - gray) * 0.84
        land_col = land_col * np.array([1.05, 1.01, 0.92]) * sun_tint
        land_col = np.clip(land_col * 0.98, 0.0, 1.0)

    # Depth-shaded sea (from map-explainer): coastal shallows teal -> deep sea rich navy
    if np.any(water):
        dist_land = ndimage.distance_transform_edt(water)
        depth = np.clip(-elev_m, 0.0, 140.0)
        sh = np.maximum(np.exp(-depth / 12.0), np.exp(-dist_land / 6.0) * 0.55)
        deep = np.array([0.007, 0.024, 0.054])
        mid = np.array([0.012, 0.048, 0.085])
        teal = np.array([0.025, 0.145, 0.165])
        dd = np.clip(depth / 100.0, 0.0, 1.0)[..., None]
        sea = mid * (1.0 - dd) + deep * dd
        s2sea = lin * np.array([0.55, 0.92, 1.0])
        shallow = 0.55 * teal + 0.45 * s2sea
        sea = sea * (1.0 - sh[..., None] * 0.82) + shallow * (sh[..., None] * 0.82)
        if grade == "analyst":
            sg = (sea * np.array([0.2126, 0.7152, 0.0722])).sum(axis=-1, keepdims=True)
            sea = (sg + (sea - sg) * 0.35) * 0.72
        wm = ndimage.gaussian_filter(water.astype(np.float32), sigma=1.1)[..., None]
        out_lin = land_col * (1.0 - wm) + sea * wm
    else:
        out_lin = land_col

    out_srgb = np.power(np.clip(out_lin, 0.0, 1.0), 1.0 / 2.2)
    return (out_srgb * 255.0 + 0.5).astype(np.uint8)


def build_plate(
    key: str,
    center_lon: float,
    center_lat: float,
    width_km: float,
    aspect: float,
    out_dir: Path,
    cache_dir: Path,
    exaggeration: float,
    sun_elev: float,
    sun_azim: float,
    grade: str,
    target_w: int = 1920,
    export_dem_dir: Path | None = None,
    force: bool = False,
) -> dict:
    cx, cy = lonlat_to_merc_norm(center_lon, center_lat)
    dmx = km_to_merc_delta(width_km, center_lat)
    dmy = dmx / aspect

    mx0 = max(0.0, cx - dmx * 0.5)
    mx1 = min(1.0, cx + dmx * 0.5)
    my0 = max(0.001, cy - dmy * 0.5)
    my1 = min(0.999, cy + dmy * 0.5)

    w_lon, n_lat = merc_norm_to_lonlat(mx0, my0)
    e_lon, s_lat = merc_norm_to_lonlat(mx1, my1)

    z_sat = pick_zoom(width_km, center_lat, target_px=1550, z_min=4, z_max=14, max_tiles=72)
    # SRTM DEM native res saturates near z12; capping DEM at z12 keeps downloads rapid & smooth
    z_dem = min(z_sat, 12)

    out_jpg = out_dir / f"plate_{key}.jpg"
    cos_lat = max(0.08, math.cos(math.radians(center_lat)))
    nat_w = int(round((mx1 - mx0) * (2 ** z_sat) * 256.0))
    out_w = max(960, min(target_w, max(nat_w, 1280)))
    out_h = max(600, int(round(out_w / aspect)))

    print(f"[{key}] span={width_km:.1f} km | z_sat={z_sat}, z_dem={z_dem} | out={out_w}x{out_h} ...")

    sat_im, sat_box = fetch_tile_mosaic(EOX_TMPL, z_sat, mx0, my0, mx1, my1, cache_dir, "eox", "jpg")
    dem_im, dem_box = fetch_tile_mosaic(AWS_TMPL, z_dem, mx0, my0, mx1, my1, cache_dir, "aws", "png")

    sat_arr = crop_mosaic_subpixel(
        np.asarray(sat_im, dtype=np.float32), sat_box, z_sat, mx0, my0, mx1, my1, out_w, out_h, order=1
    )
    dem_rgb = np.asarray(dem_im, dtype=np.float64)
    dem_raw_m = dem_rgb[..., 0] * 256.0 + dem_rgb[..., 1] + dem_rgb[..., 2] / 256.0 - 32768.0
    elev_m = crop_mosaic_subpixel(
        dem_raw_m, dem_box, z_dem, mx0, my0, mx1, my1, out_w, out_h, order=3
    )

    km_per_px = width_km / out_w
    hillshade, shadow = compute_relief_and_shadows(elev_m, km_per_px, exaggeration, sun_elev, sun_azim)
    graded_u8 = shade_and_grade_plate(sat_arr, elev_m, hillshade, shadow, grade)

    if force and cache_dir.exists():
        # Tiles are reused unless explicitly cleared; always write freshly baked JPEG
        pass
    Image.fromarray(graded_u8).save(out_jpg, quality=92, optimize=True)

    # Sample target ground elevation from DEM
    target_px_x = int(np.clip((cx - mx0) / (mx1 - mx0) * out_w, 0, out_w - 1))
    target_px_y = int(np.clip((cy - my0) / (my1 - my0) * out_h, 0, out_h - 1))
    center_elev_m = float(elev_m[target_px_y, target_px_x])

    if export_dem_dir is not None:
        export_dem_dir.mkdir(parents=True, exist_ok=True)
        gw, gh = max(128, out_w // 4), max(128, out_h // 4)
        hg = np.asarray(Image.fromarray(elev_m).resize((gw, gh), Image.BILINEAR), dtype=np.float32)
        hg.astype("<f4").tofile(export_dem_dir / "height.bin")
        Image.fromarray(graded_u8).save(export_dem_dir / "albedo.jpg", quality=93)
        Image.fromarray((np.clip(shadow, 0.0, 1.0) * 255.0 + 0.5).astype(np.uint8)).save(export_dem_dir / "shadow.png")
        dem_meta = {
            "GW": gw,
            "GH": gh,
            "IW": out_w,
            "IH": out_h,
            "bbox": [round(w_lon, 6), round(s_lat, 6), round(e_lon, 6), round(n_lat, 6)],
            "merc_norm": [mx0, my0, mx1, my1],
            "width_km": round(width_km, 4),
            "height_km": round(width_km / aspect, 4),
            "hmax": round(float(elev_m.max()), 1),
            "hmin": round(float(elev_m.min()), 1),
            "exaggeration": exaggeration,
        }
        (export_dem_dir / "meta.json").write_text(json.dumps(dem_meta, indent=2), encoding="utf-8")

    return {
        "key": key,
        "file": f"plate_{key}.jpg",
        "width": out_w,
        "height": out_h,
        "z_sat": z_sat,
        "z_dem": z_dem,
        "width_km": round(width_km, 3),
        "height_km": round(width_km / aspect, 3),
        "km_per_px": round(km_per_px, 6),
        "bbox": [round(w_lon, 6), round(s_lat, 6), round(e_lon, 6), round(n_lat, 6)],
        "merc_norm": [mx0, my0, mx1, my1],
        "elev_min_m": round(float(elev_m.min()), 1),
        "elev_max_m": round(float(elev_m.max()), 1),
        "center_elev_m": round(center_elev_m, 1),
    }


def parse_route_points(raw: str) -> list[tuple[float, float]]:
    pts: list[tuple[float, float]] = []
    if not raw.strip():
        return pts
    for seg in raw.split(";"):
        seg = seg.strip()
        if not seg:
            continue
        parts = [p.strip() for p in seg.split(",")]
        if len(parts) != 2:
            raise ValueError(f"Invalid route point '{seg}'; expected 'lon,lat'")
        pts.append((float(parts[0]), float(parts[1])))
    return pts


def main() -> int:
    _ensure_utf8()
    ap = argparse.ArgumentParser(
        description="Fetch & bake 3-tier satellite + 3D shaded-relief location map pack for disaster-cutaway"
    )
    ap.add_argument("--lat", type=float, required=True, help="Target site latitude (degrees, e.g. 20.3828)")
    ap.add_argument("--lon", type=float, required=True, help="Target site longitude (degrees, e.g. 99.8685)")
    ap.add_argument("--name", type=str, default="Incident Site", help="Human-readable location name")
    ap.add_argument("--out", type=str, required=True, help="Output directory (e.g. <episode>/shared/media/map)")
    ap.add_argument("--region-km", type=float, default=720.0, help="Regional plate width in km (default: 720)")
    ap.add_argument("--area-km", type=float, default=68.0, help="Area plate width in km (default: 68)")
    ap.add_argument("--site-km", type=float, default=9.5, help="Site close-up plate width in km (default: 9.5)")
    ap.add_argument("--aspect", type=float, default=1.2, help="Plate aspect ratio W/H (default: 1.2, covers 16:9 & 9:16)")
    ap.add_argument("--exaggeration", type=float, default=2.6, help="Vertical exaggeration for 3D relief (default: 2.6)")
    ap.add_argument("--sun-elev", type=float, default=24.0, help="Sun elevation degrees (default: 24)")
    ap.add_argument("--sun-azim", type=float, default=305.0, help="Sun azimuth degrees clockwise from N (default: 305)")
    ap.add_argument(
        "--grade",
        choices=("documentary", "analyst", "natural"),
        default="documentary",
        help="Color grade preset (default: documentary)",
    )
    ap.add_argument(
        "--route-points",
        type=str,
        default="",
        help="Optional semicolon-separated 'lon,lat;lon,lat' waypoints to guarantee inside the `area` plate",
    )
    ap.add_argument(
        "--export-dem",
        action="store_true",
        help="Also export area height.bin/albedo.jpg/shadow.png/meta.json for optional Three.js 3D terrain flyover",
    )
    ap.add_argument("--sources-log", type=str, default="", help="Optional path to episode SOURCES.jsonl")
    ap.add_argument("--force", action="store_true", help="Force re-baking existing plate JPEGs")
    args = ap.parse_args()

    out_dir = Path(args.out).resolve()
    out_dir.mkdir(parents=True, exist_ok=True)
    cache_dir = out_dir / "_tile_cache"

    area_lon, area_lat = args.lon, args.lat
    area_km = args.area_km
    route_pts = parse_route_points(args.route_points)
    if route_pts:
        all_pts = route_pts + [(args.lon, args.lat)]
        mxs = [lonlat_to_merc_norm(lo, la)[0] for lo, la in all_pts]
        mys = [lonlat_to_merc_norm(lo, la)[1] for lo, la in all_pts]
        span_mx = (max(mxs) - min(mxs)) * 1.65
        span_my = (max(mys) - min(mys)) * 1.65 * args.aspect
        req_dmx = max(span_mx, span_my)
        cos_lat = max(0.08, math.cos(math.radians(args.lat)))
        req_km = req_dmx * EARTH_CIRC_KM * cos_lat
        area_km = max(area_km, req_km)
        area_lon, area_lat = merc_norm_to_lonlat((min(mxs) + max(mxs)) * 0.5, (min(mys) + max(mys)) * 0.5)

    plates = []
    plates.append(
        build_plate(
            "region",
            args.lon,
            args.lat,
            args.region_km,
            args.aspect,
            out_dir,
            cache_dir,
            args.exaggeration,
            args.sun_elev,
            args.sun_azim,
            args.grade,
            target_w=1920,
            force=args.force,
        )
    )
    plates.append(
        build_plate(
            "area",
            area_lon,
            area_lat,
            area_km,
            args.aspect,
            out_dir,
            cache_dir,
            args.exaggeration,
            args.sun_elev,
            args.sun_azim,
            args.grade,
            target_w=1920,
            export_dem_dir=(out_dir / "dem") if args.export_dem else None,
            force=args.force,
        )
    )
    plates.append(
        build_plate(
            "site",
            args.lon,
            args.lat,
            args.site_km,
            args.aspect,
            out_dir,
            cache_dir,
            args.exaggeration,
            args.sun_elev,
            args.sun_azim,
            args.grade,
            target_w=1920,
            force=args.force,
        )
    )

    site_elev = plates[-1]["center_elev_m"]
    today = datetime.date.today().isoformat()
    meta = {
        "version": "1.0",
        "name": args.name,
        "target": {
            "lon": round(args.lon, 6),
            "lat": round(args.lat, 6),
            "elevation_m": round(site_elev, 1),
        },
        "grade": args.grade,
        "exaggeration": args.exaggeration,
        "fetched_date": today,
        "credit_short": "Sentinel-2 Cloudless 2016 (EOX, CC BY 4.0) · AWS Terrain Tiles",
        "sources": [
            {
                "name": "Sentinel-2 Cloudless 2016 by EOX IT Services GmbH",
                "url": "https://s2maps.eu",
                "license": "CC BY 4.0",
                "note": "Contains modified Copernicus Sentinel data 2016 & 2017",
            },
            {
                "name": "AWS Terrain Tiles (Mapzen/Tilezen Terrarium)",
                "url": "https://registry.opendata.aws/terrain-tiles/",
                "license": "Free with attribution (SRTM, GMTED, ETOPO1, GEBCO)",
            },
        ],
        "plates": plates,
    }
    meta_path = out_dir / "map_meta.json"
    meta_path.write_text(json.dumps(meta, indent=2, ensure_ascii=False), encoding="utf-8")

    # Log provenance to SOURCES.jsonl if requested (or inside out_dir/SOURCES.jsonl)
    log_path = Path(args.sources_log) if args.sources_log else (out_dir / "SOURCES.jsonl")
    log_entries = [
        {
            "id": f"map_s2_{args.name}",
            "type": "satellite_mosaic",
            "title": f"Sentinel-2 Cloudless 2016 ({args.name}: {args.lat:.4f}, {args.lon:.4f})",
            "url": "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg",
            "page": "https://s2maps.eu",
            "license": "CC BY 4.0",
            "credit": "Sentinel-2 cloudless - https://s2maps.eu by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016 & 2017)",
            "accessed": today,
        },
        {
            "id": f"map_dem_{args.name}",
            "type": "elevation_dem",
            "title": f"AWS Terrain Tiles Terrarium DEM ({args.name})",
            "url": "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png",
            "page": "https://registry.opendata.aws/terrain-tiles/",
            "license": "Public open data with attribution (SRTM/GMTED/ETOPO1/GEBCO)",
            "credit": "Elevation data via AWS Terrain Tiles (Mapzen/Tilezen)",
            "accessed": today,
        },
    ]
    with log_path.open("a", encoding="utf-8") as lf:
        for entry in log_entries:
            lf.write(json.dumps(entry, ensure_ascii=False) + "\n")

    print(f"\nBaked 3-tier satellite + 3D relief map pack -> {out_dir}")
    print(f"  Target: {args.name} ({args.lat:.4f}°, {args.lon:.4f}°) | DEM elevation: {site_elev:.0f} m")
    print(f"  Metadata: {meta_path}")
    print(f"  Credit:   {meta['credit_short']}")
    print("  Tip: Delete _tile_cache/ before archiving if you want to save disk space.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
