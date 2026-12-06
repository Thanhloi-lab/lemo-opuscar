"""Align Whisper word timestamps (words.json) onto clean script text for karaoke subtitles & SRT."""
from __future__ import annotations

import argparse
import difflib
import json
import re
import sys
import unicodedata
from pathlib import Path

PUNCT_TRAIL_RE = re.compile(r"[,.;:!?…]+$")
TOKEN_RE = re.compile(r"\S+")


def _ensure_utf8() -> None:
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            try:
                stream.reconfigure(encoding="utf-8", errors="replace")
            except Exception:
                pass


def _norm_tok(tok: str) -> str:
    s = unicodedata.normalize("NFC", tok).lower()
    s = re.sub(r"[^\w]", "", s, flags=re.UNICODE)
    return s


def _load_line_windows(timing_path: Path, dur_path: Path | None) -> dict[str, tuple[float, float]]:
    raw = json.loads(timing_path.read_text(encoding="utf-8-sig"))
    durs: dict[str, float] = {}
    if dur_path and dur_path.is_file():
        durs = {k: float(v) for k, v in json.loads(dur_path.read_text(encoding="utf-8-sig")).items()}

    if isinstance(raw, dict) and "id" in raw and ("start" in raw or "t0" in raw):
        raw = [raw]

    windows: dict[str, tuple[float, float]] = {}
    if isinstance(raw, list):
        for item in raw:
            lid = item["id"]
            if "t0" in item and "t1" in item:
                windows[lid] = (float(item["t0"]), float(item["t1"]))
            else:
                start = float(item["start"])
                dur = float(item.get("dur") or durs[lid])
                windows[lid] = (start, start + dur)
    elif isinstance(raw, dict):
        for lid, val in raw.items():
            if isinstance(val, dict):
                if "t0" in val and "t1" in val:
                    windows[lid] = (float(val["t0"]), float(val["t1"]))
                else:
                    start = float(val["start"])
                    dur = float(val.get("dur") or durs[lid])
                    windows[lid] = (start, start + dur)
            else:
                start = float(val)
                dur = float(durs[lid])
                windows[lid] = (start, start + dur)
    else:
        raise ValueError("Unsupported timing.json format")
    return windows


def _interpolate_span(tokens: list[str], t0: float, t1: float) -> list[dict]:
    if not tokens:
        return []
    t1 = max(t1, t0 + 0.05 * len(tokens))
    weights = [max(1, len(_norm_tok(tok)) or len(tok)) for tok in tokens]
    total_w = sum(weights)
    span = t1 - t0
    cur = t0
    out = []
    for i, (tok, w) in enumerate(zip(tokens, weights)):
        dur = span * (w / total_w)
        nxt = t1 if i == len(tokens) - 1 else cur + dur
        out.append({"w": tok, "t0": round(cur, 3), "t1": round(max(cur + 0.03, nxt), 3)})
        cur = nxt
    return out


def align_line_words(
    script_text: str,
    whisper_words: list[list] | None,
    line_start: float,
    line_end: float,
) -> list[dict]:
    """Map Whisper's per-word timestamps onto exact display tokens of script_text."""
    display_tokens = TOKEN_RE.findall(script_text.strip())
    if not display_tokens:
        return []
    line_end = max(line_end, line_start + 0.1)

    if not whisper_words:
        return _interpolate_span(display_tokens, line_start, line_end)

    w_items = []
    for item in whisper_words:
        wt, ws, we = str(item[0]).strip(), float(item[1]), float(item[2])
        if not wt:
            continue
        gs = max(line_start, min(line_end, line_start + max(0.0, ws)))
        ge = max(gs + 0.03, min(line_end, line_start + max(ws + 0.03, we)))
        w_items.append((_norm_tok(wt) or wt.lower(), gs, ge))

    if not w_items:
        return _interpolate_span(display_tokens, line_start, line_end)

    d_norms = [_norm_tok(t) or t.lower() for t in display_tokens]
    w_norms = [x[0] for x in w_items]

    sm = difflib.SequenceMatcher(None, d_norms, w_norms, autojunk=False)
    aligned: list[dict | None] = [None] * len(display_tokens)

    for op, i1, i2, j1, j2 in sm.get_opcodes():
        if op == "equal":
            for k in range(i2 - i1):
                _, ws, we = w_items[j1 + k]
                aligned[i1 + k] = {"w": display_tokens[i1 + k], "t0": round(ws, 3), "t1": round(we, 3)}
        elif op in ("replace", "delete"):
            span_start = w_items[j1][1] if j1 < len(w_items) else (w_items[-1][2] if j1 > 0 else line_start)
            if j1 > 0 and op == "delete":
                span_start = w_items[j1 - 1][2]
            span_end = w_items[j2 - 1][2] if j2 > j1 else (w_items[j2][1] if j2 < len(w_items) else line_end)
            if span_end <= span_start:
                span_end = min(line_end, span_start + max(0.12, 0.08 * (i2 - i1)))
            chunk = _interpolate_span(display_tokens[i1:i2], span_start, span_end)
            for idx, item in enumerate(chunk):
                aligned[i1 + idx] = item

    result = [x for x in aligned if x is not None]
    prev_end = line_start
    for i, item in enumerate(result):
        t0 = max(prev_end, min(line_end - 0.03, item["t0"]))
        t1 = max(t0 + 0.03, min(line_end, item["t1"]))
        if i == len(result) - 1:
            t1 = max(t1, min(line_end, max(t0 + 0.05, result[-1]["t1"])))
        item["t0"] = round(t0, 3)
        item["t1"] = round(t1, 3)
        prev_end = item["t1"]
    return result


def split_into_cues(
    line_id: str,
    aligned_words: list[dict],
    max_words: int = 11,
    min_cue_sec: float = 1.0,
) -> list[dict]:
    """Split a long sentence at punctuation or balanced phrase bounds into 1-2 line cues."""
    if not aligned_words:
        return []
    if len(aligned_words) <= max_words:
        return [{
            "id": f"{line_id}_c01",
            "line_id": line_id,
            "t0": aligned_words[0]["t0"],
            "t1": max(aligned_words[-1]["t1"], round(aligned_words[0]["t0"] + min_cue_sec, 3)),
            "text": " ".join(w["w"] for w in aligned_words),
            "words": aligned_words,
        }]

    cues: list[dict] = []
    start = 0
    cue_idx = 1
    n = len(aligned_words)
    while start < n:
        remaining = n - start
        if remaining <= max_words:
            end = n
        else:
            min_end = min(n, start + max(4, max_words // 2))
            max_end = min(n, start + max_words)
            punct_split = None
            for k in range(max_end, min_end - 1, -1):
                if PUNCT_TRAIL_RE.search(aligned_words[k - 1]["w"]):
                    punct_split = k
                    break
            if punct_split is not None and (n - punct_split) >= 3:
                end = punct_split
            elif remaining <= max_words + 4:
                end = start + (remaining + 1) // 2
            else:
                end = max_end

        chunk = aligned_words[start:end]
        cues.append({
            "id": f"{line_id}_c{cue_idx:02d}",
            "line_id": line_id,
            "t0": chunk[0]["t0"],
            "t1": chunk[-1]["t1"],
            "text": " ".join(w["w"] for w in chunk),
            "words": chunk,
        })
        start = end
        cue_idx += 1
    return cues


def _fmt_srt_time(sec: float) -> str:
    ms = max(0, int(round(sec * 1000)))
    h, ms = divmod(ms, 3_600_000)
    m, ms = divmod(ms, 60_000)
    s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def build_karaoke(
    lines_path: Path,
    words_path: Path,
    timing_path: Path,
    dur_path: Path | None = None,
    max_words: int = 11,
    min_cue_sec: float = 1.0,
) -> tuple[list[dict], str]:
    lines = json.loads(lines_path.read_text(encoding="utf-8-sig"))
    if isinstance(lines, dict):
        lines = [lines]
    words_map = json.loads(words_path.read_text(encoding="utf-8-sig"))
    if dur_path is None and (words_path.parent / "dur.json").is_file():
        dur_path = words_path.parent / "dur.json"
    windows = _load_line_windows(timing_path, dur_path)

    all_cues: list[dict] = []
    for line in lines:
        lid = line["id"]
        if lid not in windows:
            raise KeyError(f"Line {lid!r} missing from timing file {timing_path}")
        t0, t1 = windows[lid]
        aligned = align_line_words(line["text"], words_map.get(lid), t0, t1)
        all_cues.extend(split_into_cues(lid, aligned, max_words=max_words, min_cue_sec=min_cue_sec))

    for i in range(len(all_cues) - 1):
        if all_cues[i]["t1"] > all_cues[i + 1]["t0"]:
            all_cues[i]["t1"] = all_cues[i + 1]["t0"]

    srt_blocks = []
    for idx, cue in enumerate(all_cues, start=1):
        srt_blocks.append(
            f"{idx}\n{_fmt_srt_time(cue['t0'])} --> {_fmt_srt_time(cue['t1'])}\n{cue['text']}\n"
        )
    return all_cues, "\n".join(srt_blocks)


def main() -> int:
    _ensure_utf8()
    ap = argparse.ArgumentParser(description="Build karaoke_cues.json and subtitles_vi.srt from Whisper words.json.")
    ap.add_argument("lines", help="Path to lines.json")
    ap.add_argument("words", help="Path to voices/words.json")
    ap.add_argument("timing", help="Path to line timing JSON (start/dur or t0/t1 per line id)")
    ap.add_argument("--dur", help="Optional path to voices/dur.json (auto-detected next to words.json)")
    ap.add_argument("--out-cues", required=True, help="Output path for karaoke_cues.json")
    ap.add_argument("--out-srt", help="Optional output path for subtitles_<lang>.srt")
    ap.add_argument("--max-words", type=int, default=11)
    ap.add_argument("--min-cue-sec", type=float, default=1.0)
    args = ap.parse_args()

    cues, srt = build_karaoke(
        Path(args.lines),
        Path(args.words),
        Path(args.timing),
        Path(args.dur) if args.dur else None,
        max_words=args.max_words,
        min_cue_sec=args.min_cue_sec,
    )
    out_cues = Path(args.out_cues)
    out_cues.parent.mkdir(parents=True, exist_ok=True)
    out_cues.write_text(json.dumps(cues, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Karaoke cues written: {out_cues} ({len(cues)} cues)")

    if args.out_srt:
        out_srt = Path(args.out_srt)
        out_srt.parent.mkdir(parents=True, exist_ok=True)
        out_srt.write_text(srt, encoding="utf-8")
        print(f"SRT written: {out_srt}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
