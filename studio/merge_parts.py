"""Merge independent part renders (<film_dir>/parts/<part>/) into one continuous MP4 + shifted SRT + CREDITS."""
from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

SRT_TIME_RE = re.compile(
    r"(\d{2}):(\d{2}):(\d{2})[,.](\d{3})\s*-->\s*(\d{2}):(\d{2}):(\d{2})[,.](\d{3})"
)

ENCODER_MAP = {
    "amf": "h264_amf",
    "nvenc": "h264_nvenc",
    "qsv": "h264_qsv",
    "videotoolbox": "h264_videotoolbox",
    "cpu": "libx264",
}

HW_PRIORITY = ("h264_amf", "h264_nvenc", "h264_videotoolbox", "h264_qsv")
_PROBE_CACHE: dict[str, bool] = {}


def _ensure_utf8() -> None:
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            try:
                stream.reconfigure(encoding="utf-8", errors="replace")
            except Exception:
                pass


def _run(cmd: list[str]) -> subprocess.CompletedProcess[str]:
    proc = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")
    if proc.returncode != 0:
        raise RuntimeError(f"Command failed ({proc.returncode}): {' '.join(cmd)}\n{proc.stderr.strip()}")
    return proc


def probe_mp4(mp4_path: Path) -> dict:
    """Return exact duration and stream signature via ffprobe."""
    proc = _run([
        "ffprobe",
        "-v", "error",
        "-show_entries", "format=duration:stream=codec_type,codec_name,width,height,r_frame_rate,sample_rate,channels",
        "-of", "json",
        str(mp4_path),
    ])
    data = json.loads(proc.stdout)
    duration = float((data.get("format") or {}).get("duration") or 0.0)
    v_sig = None
    a_sig = None
    for st in data.get("streams") or []:
        if st.get("codec_type") == "video" and v_sig is None:
            v_sig = (st.get("codec_name"), st.get("width"), st.get("height"), st.get("r_frame_rate"))
        elif st.get("codec_type") == "audio" and a_sig is None:
            a_sig = (st.get("codec_name"), st.get("sample_rate"), st.get("channels"))
    return {"path": mp4_path, "duration": duration, "video": v_sig, "audio": a_sig}


def probe_encoder(enc_name: str) -> bool:
    """Test whether an FFmpeg H.264 encoder works on the current machine."""
    if enc_name == "libx264":
        return True
    if enc_name in _PROBE_CACHE:
        return _PROBE_CACHE[enc_name]
    proc = subprocess.run(
        [
            "ffmpeg", "-y", "-v", "error",
            "-f", "lavfi", "-i", "color=c=black:s=256x256:r=24:d=0.1",
            "-c:v", enc_name, "-pix_fmt", "yuv420p", "-f", "null", "-",
        ],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
    )
    ok = proc.returncode == 0
    _PROBE_CACHE[enc_name] = ok
    return ok


def select_video_encoder(mode: str, film_dir: Path) -> str:
    m = mode.strip().lower()
    if m in ENCODER_MAP:
        chosen = ENCODER_MAP[m]
        if chosen != "libx264" and not probe_encoder(chosen):
            raise RuntimeError(f"Requested GPU encoder {chosen!r} is unavailable on this machine.")
        return chosen

    # Auto mode: check cached workspace hardware.json hint first, then live probe
    hw_json = film_dir.parent / "hardware.json"
    if hw_json.is_file():
        try:
            hw = json.loads(hw_json.read_text(encoding="utf-8-sig"))
            pref = str(((hw.get("ffmpeg") or {}).get("preferred_h264_encoder")) or "")
            if pref in HW_PRIORITY and probe_encoder(pref):
                return pref
        except Exception:
            pass

    for enc in HW_PRIORITY:
        if probe_encoder(enc):
            return enc
    return "libx264"


def _video_encode_args(video_encoder: str, fps: int | None = None) -> list[str]:
    if video_encoder == "h264_amf":
        args = ["-c:v", "h264_amf", "-quality", "quality", "-rc", "cqp", "-qp_i", "18", "-qp_p", "18", "-pix_fmt", "yuv420p"]
    elif video_encoder == "h264_nvenc":
        args = ["-c:v", "h264_nvenc", "-preset", "p5", "-cq", "18", "-pix_fmt", "yuv420p"]
    elif video_encoder == "h264_qsv":
        args = ["-c:v", "h264_qsv", "-global_quality", "18", "-pix_fmt", "yuv420p"]
    elif video_encoder == "h264_videotoolbox":
        args = ["-c:v", "h264_videotoolbox", "-q:v", "65", "-pix_fmt", "yuv420p"]
    else:
        args = ["-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18"]
    if fps is not None:
        args += ["-r", str(fps)]
    return args


def discover_parts(film_dir: Path, explicit_parts: list[str] | None) -> list[str]:
    if explicit_parts:
        return explicit_parts
    cfg_path = film_dir / "video.json"
    if cfg_path.is_file():
        cfg = json.loads(cfg_path.read_text(encoding="utf-8-sig"))
        parts = cfg.get("parts") or []
        if parts:
            return [str(p) for p in parts]
    parts_root = film_dir / "parts"
    if not parts_root.is_dir():
        raise FileNotFoundError(f"No parts/ directory found in {film_dir}")
    found = sorted(p.name for p in parts_root.iterdir() if p.is_dir())
    if not found:
        raise FileNotFoundError(f"No part subfolders found in {parts_root}")
    return found


def _parse_srt_ms(h: str, m: str, s: str, ms: str) -> int:
    return ((int(h) * 60 + int(m)) * 60 + int(s)) * 1000 + int(ms)


def _fmt_srt_ms(total_ms: int) -> str:
    total_ms = max(0, total_ms)
    h, rem = divmod(total_ms, 3_600_000)
    m, rem = divmod(rem, 60_000)
    s, ms = divmod(rem, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def merge_srt_files(
    part_infos: list[dict],
    film_dir: Path,
    out_srt: Path,
    overlap_sec: float = 0.0,
) -> int:
    """Shift each part's SRT cues by cumulative preceding duration minus transition overlap, and renumber 1..N."""
    merged_blocks: list[str] = []
    cue_num = 1
    offset_ms = 0

    for idx, info in enumerate(part_infos):
        part_name = info["name"]
        part_dir = film_dir / "parts" / part_name
        srt_path = next(
            (part_dir / n for n in ("subtitles_vi.srt", "subtitles_en.srt", "subtitles_zh.srt", f"{part_name}.srt", "subtitles.srt") if (part_dir / n).is_file()),
            None,
        )
        if srt_path is not None:
            raw = srt_path.read_text(encoding="utf-8-sig").strip()
            if raw:
                for block in re.split(r"\r?\n\s*\r?\n", raw):
                    lines = [ln.rstrip() for ln in block.splitlines()]
                    time_idx = next((i for i, ln in enumerate(lines) if SRT_TIME_RE.search(ln)), None)
                    if time_idx is None:
                        continue
                    m = SRT_TIME_RE.search(lines[time_idx])
                    assert m is not None
                    t0 = _parse_srt_ms(m.group(1), m.group(2), m.group(3), m.group(4)) + offset_ms
                    t1 = _parse_srt_ms(m.group(5), m.group(6), m.group(7), m.group(8)) + offset_ms
                    body = "\n".join(lines[time_idx + 1:]).strip()
                    if not body:
                        continue
                    merged_blocks.append(f"{cue_num}\n{_fmt_srt_ms(t0)} --> {_fmt_srt_ms(t1)}\n{body}\n")
                    cue_num += 1
        effective_step = max(0.0, info["probe"]["duration"] - (overlap_sec if idx < len(part_infos) - 1 else 0.0))
        offset_ms += int(round(effective_step * 1000))

    if merged_blocks:
        out_srt.parent.mkdir(parents=True, exist_ok=True)
        out_srt.write_text("\n".join(merged_blocks), encoding="utf-8")
    return cue_num - 1


def merge_credits_files(part_names: list[str], film_dir: Path, out_credits: Path) -> bool:
    seen: set[str] = set()
    lines_out: list[str] = []
    found_any = False
    for name in part_names:
        cpath = film_dir / "parts" / name / "CREDITS"
        if not cpath.is_file():
            continue
        found_any = True
        for raw_ln in cpath.read_text(encoding="utf-8-sig").splitlines():
            ln = raw_ln.rstrip()
            if not ln:
                if lines_out and lines_out[-1] != "":
                    lines_out.append("")
                continue
            if ln not in seen:
                seen.add(ln)
                lines_out.append(ln)
    if found_any:
        while lines_out and lines_out[-1] == "":
            lines_out.pop()
        out_credits.write_text("\n".join(lines_out) + "\n", encoding="utf-8")
    return found_any


def _build_xfade_cmd(
    part_infos: list[dict],
    transition: str,
    transition_dur: float,
    target_fps: int,
    width: int,
    height: int,
    video_encoder: str,
    tmp_mp4: Path,
) -> list[str]:
    n = len(part_infos)
    for info in part_infos:
        d = info["probe"]["duration"]
        if d <= 2.0 * transition_dur + 0.05:
            raise ValueError(
                f"Part {info['name']!r} duration ({d:.2f}s) is too short for transition_dur={transition_dur:.2f}s"
            )

    cmd: list[str] = ["ffmpeg", "-y"]
    for info in part_infos:
        cmd += ["-i", str(info["probe"]["path"])]

    filters: list[str] = []
    for i in range(n):
        filters.append(
            f"[{i}:v]fps={target_fps},scale={width}:{height}:force_original_aspect_ratio=decrease,"
            f"pad={width}:{height}:(ow-iw)/2:(oh-ih)/2,format=yuv420p,settb=AVTB,setpts=PTS-STARTPTS[v{i}]"
        )
        filters.append(
            f"[{i}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,asetpts=PTS-STARTPTS[a{i}]"
        )

    v_prev = "v0"
    a_prev = "a0"
    cum_dur = part_infos[0]["probe"]["duration"]
    for k in range(1, n):
        offset = round(cum_dur - k * transition_dur, 4)
        v_out = f"xv{k}"
        a_out = f"xa{k}"
        filters.append(
            f"[{v_prev}][v{k}]xfade=transition={transition}:duration={transition_dur:.3f}:offset={offset:.4f}[{v_out}]"
        )
        filters.append(
            f"[{a_prev}][a{k}]acrossfade=d={transition_dur:.3f}:c1=tri:c2=tri[{a_out}]"
        )
        v_prev = v_out
        a_prev = a_out
        cum_dur += part_infos[k]["probe"]["duration"]

    cmd += [
        "-filter_complex", ";".join(filters),
        "-map", f"[{v_prev}]",
        "-map", f"[{a_prev}]",
        *_video_encode_args(video_encoder, fps=target_fps),
        "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
        "-movflags", "+faststart",
        str(tmp_mp4),
    ]
    return cmd


def merge_parts(
    film_dir: Path,
    explicit_parts: list[str] | None = None,
    out_mp4: Path | None = None,
    out_srt: Path | None = None,
    reencode: bool = False,
    transition: str | None = None,
    transition_dur: float | None = None,
    encoder: str | None = None,
) -> dict:
    film_dir = film_dir.resolve()
    slug = film_dir.name
    cfg: dict = {}
    cfg_path = film_dir / "video.json"
    if cfg_path.is_file():
        cfg = json.loads(cfg_path.read_text(encoding="utf-8-sig"))
        slug = cfg.get("slug") or slug

    merge_cfg = cfg.get("merge") or {}
    if not reencode:
        reencode = bool(merge_cfg.get("reencode", False))
    eff_transition = (transition if transition is not None else merge_cfg.get("transition") or "fade").strip().lower()
    eff_dur = float(transition_dur if transition_dur is not None else merge_cfg.get("transition_dur", 0.5))
    eff_encoder_mode = (encoder if encoder is not None else merge_cfg.get("encoder") or "auto").strip().lower()

    part_names = discover_parts(film_dir, explicit_parts)
    part_infos = []
    for name in part_names:
        mp4 = film_dir / "parts" / name / f"{name}.mp4"
        if not mp4.is_file():
            raise FileNotFoundError(f"Missing part render: {mp4}")
        part_infos.append({"name": name, "probe": probe_mp4(mp4)})

    use_xfade = len(part_infos) >= 2 and eff_transition != "cut" and eff_dur > 0.0
    overlap_sec = eff_dur if use_xfade else 0.0

    v_sigs = {info["probe"]["video"] for info in part_infos}
    a_sigs = {info["probe"]["audio"] for info in part_infos}
    stream_mismatch = len(v_sigs) > 1 or len(a_sigs) > 1
    use_reencode = use_xfade or reencode or stream_mismatch

    video_encoder = select_video_encoder(eff_encoder_mode, film_dir) if use_reencode else "copy"

    target_mp4 = (out_mp4 or (film_dir / f"{slug}.mp4")).resolve()
    tmp_mp4 = target_mp4.with_suffix(".tmp.mp4")
    if tmp_mp4.exists():
        tmp_mp4.unlink()

    if use_xfade:
        first_v = part_infos[0]["probe"]["video"] or ("h264", 1920, 1080, "24/1")
        width = int(first_v[1] or 1920)
        height = int(first_v[2] or 1080)
        fps = int((cfg.get("format") or {}).get("fps") or 24)
        cmd = _build_xfade_cmd(part_infos, eff_transition, eff_dur, fps, width, height, video_encoder, tmp_mp4)
        mode_desc = f"xfade={eff_transition} ({eff_dur:.2f}s)"
    else:
        runtime_dir = film_dir / ".runtime"
        runtime_dir.mkdir(parents=True, exist_ok=True)
        concat_file = runtime_dir / "concat_list.txt"
        concat_lines = []
        for info in part_infos:
            posix = info["probe"]["path"].resolve().as_posix().replace("'", "'\\''")
            concat_lines.append(f"file '{posix}'")
        concat_file.write_text("\n".join(concat_lines) + "\n", encoding="utf-8")

        cmd = ["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", str(concat_file)]
        if use_reencode:
            cmd += [
                *_video_encode_args(video_encoder),
                "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
            ]
            mode_desc = "re-encode cut"
        else:
            cmd += ["-c", "copy"]
            mode_desc = "lossless cut"
        cmd += ["-movflags", "+faststart", str(tmp_mp4)]

    _run(cmd)
    os.replace(tmp_mp4, target_mp4)

    srt_name = ((cfg.get("subtitle") or {}).get("srt_filename")) or "subtitles_vi.srt"
    target_srt = (out_srt or (film_dir / srt_name)).resolve()
    cue_count = merge_srt_files(part_infos, film_dir, target_srt, overlap_sec=overlap_sec)
    merged_credits = merge_credits_files(part_names, film_dir, film_dir / "CREDITS")

    poster_dst = film_dir / "poster.jpg"
    if not poster_dst.exists():
        first_poster = film_dir / "parts" / part_names[0] / "poster.jpg"
        if first_poster.is_file():
            shutil.copy2(first_poster, poster_dst)

    merged_probe = probe_mp4(target_mp4)
    return {
        "parts": part_names,
        "mode": mode_desc,
        "video_encoder": video_encoder,
        "reencoded": use_reencode,
        "transition": eff_transition if use_xfade else "cut",
        "transition_dur": overlap_sec,
        "out_mp4": str(target_mp4),
        "duration_sec": round(merged_probe["duration"], 3),
        "out_srt": str(target_srt) if cue_count else None,
        "srt_cues": cue_count,
        "credits_merged": merged_credits,
    }


def main() -> int:
    _ensure_utf8()
    ap = argparse.ArgumentParser(description="Merge rendered part MP4s and SRT subtitles into one continuous film.")
    ap.add_argument("film_dir", help="Parent film directory (contains parts/)")
    ap.add_argument("--parts", nargs="+", help="Explicit ordered part slugs (default: video.json parts or sorted parts/*)")
    ap.add_argument("--out", help="Output MP4 path (default: <film_dir>/<slug>.mp4)")
    ap.add_argument("--out-srt", help="Output merged SRT path (default: <film_dir>/<srt_filename>)")
    ap.add_argument("--transition", help="FFmpeg xfade transition (fade, dissolve, smoothleft, wipeleft, cut)")
    ap.add_argument("--transition-dur", type=float, help="Transition overlap duration in seconds (default: 0.5)")
    ap.add_argument("--encoder", choices=("auto", "amf", "nvenc", "qsv", "videotoolbox", "cpu"), help="Video encoder when re-encoding")
    ap.add_argument("--reencode", action="store_true", help="Force re-encode even for cut mode")
    args = ap.parse_args()

    res = merge_parts(
        Path(args.film_dir),
        explicit_parts=args.parts,
        out_mp4=Path(args.out) if args.out else None,
        out_srt=Path(args.out_srt) if args.out_srt else None,
        reencode=args.reencode,
        transition=args.transition,
        transition_dur=args.transition_dur,
        encoder=args.encoder,
    )
    print(f"Merged {len(res['parts'])} parts ({', '.join(res['parts'])}) -> {res['out_mp4']}")
    print(f"Duration: {res['duration_sec']}s · Mode: {res['mode']} · Encoder: {res['video_encoder']}")
    if res["out_srt"]:
        print(f"Merged SRT: {res['out_srt']} ({res['srt_cues']} cues)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
