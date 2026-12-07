"""VieNeu-TTS offline voice (local C:\\PersonalProject\\VieNeu-TTS installation; Vietnamese & bilingual):
    python core/tts/tts_vieneu.py lines.json out_dir [--voice "Hải Đăng"] [--ref-audio clip.wav] [--mode v3turbo] [--precision fp32] [--temperature 0.8]
    python core/tts/tts_vieneu.py --list-voices

lines.json = [{"id":..., "text":..., "say":"...", "voice":"Hải Đăng", "ref_audio":"...", "denoise":true, "temperature":0.8}, ...]
  "say" (optional) = the text actually spoken (default "text"; supports numbers spelled out and VieNeu v3 tags like [cười], [thở dài], [hắng giọng]).
  "voice" (optional) = preset voice name or user-saved voice name in ~/.vieneu/user_voices_v3_turbo.json (default: "Hải Đăng").
  "ref_audio" (optional) = 3-8 s reference WAV/MP3 for zero-shot voice cloning.

Output matches core/tts/tts.py and core/tts/tts_zh.py:
  - out_dir/<id>.wav (48 kHz mono float32 for v3turbo, leading/trailing silence trimmed)
  - out_dir/dur.json ({id: duration_seconds, ...})
  - out_dir/.cache/ (caches unchanged lines so rebuilds skip synthesis)

Environment:
  VIENEU_TTS_DIR   path to local VieNeu-TTS repo (default: C:\\PersonalProject\\VieNeu-TTS)
If invoked from another Python (such as Lemo-Opuscar's .venv), this script automatically
re-execs itself with $VIENEU_TTS_DIR/.venv/Scripts/python.exe (or .venv/bin/python).
"""
import argparse
import hashlib
import json
import os
import subprocess
import sys

DEFAULT_VIENEU_DIR = r"C:\PersonalProject\VieNeu-TTS"
FALLBACK_VIENEU_DIRS = (
    DEFAULT_VIENEU_DIR,
    r"D:\VieNeu-TTS",
)
DEFAULT_VOICE = "Hải Đăng"


def _ensure_utf8():
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            try:
                stream.reconfigure(encoding="utf-8", errors="replace")
            except Exception:
                pass


def _find_vieneu_dir():
    env_dir = os.environ.get("VIENEU_TTS_DIR", "").strip()
    if env_dir:
        return env_dir
    for cand in FALLBACK_VIENEU_DIRS:
        if os.path.isdir(cand):
            return cand
    return DEFAULT_VIENEU_DIR


def _find_vieneu_python(vdir):
    candidates = [
        os.path.join(vdir, ".venv", "Scripts", "python.exe"),
        os.path.join(vdir, ".venv", "bin", "python"),
    ]
    for p in candidates:
        if os.path.isfile(p):
            return p
    return None


def _reexec_if_needed():
    if os.environ.get("_LEMO_VIENEU_REEXEC") == "1":
        return
    try:
        import vieneu  # noqa: F401
        return
    except ImportError:
        pass
    vdir = _find_vieneu_dir()
    vpy = _find_vieneu_python(vdir)
    if not vpy:
        sys.exit(
            f"tts_vieneu.py: cannot import 'vieneu' and no venv found under '{vdir}'.\n"
            f"  Set VIENEU_TTS_DIR to your VieNeu-TTS folder (default: {DEFAULT_VIENEU_DIR})."
        )
    env = os.environ.copy()
    env["_LEMO_VIENEU_REEXEC"] = "1"
    env["PYTHONUTF8"] = "1"
    env["PYTHONIOENCODING"] = "utf-8"
    # Keep VieNeu-TTS repo on PYTHONPATH so apps.user_voices can be loaded too
    existing_pp = env.get("PYTHONPATH", "")
    env["PYTHONPATH"] = vdir if not existing_pp else f"{vdir}{os.pathsep}{existing_pp}"
    r = subprocess.run([vpy, os.path.abspath(__file__), *sys.argv[1:]], env=env)
    sys.exit(r.returncode)


def _file_sig(path):
    if not path:
        return ""
    ap = os.path.abspath(path)
    if not os.path.isfile(ap):
        sys.exit(f"tts_vieneu.py: reference audio not found: {ap}")
    st = os.stat(ap)
    return f"{ap}:{st.st_size}:{int(st.st_mtime)}"


def _load_tts(mode, precision):
    vdir = _find_vieneu_dir()
    if os.path.isdir(vdir) and vdir not in sys.path:
        sys.path.insert(0, vdir)
    from vieneu import Vieneu

    kw = {"mode": mode}
    if mode == "v3turbo" and precision:
        kw["precision"] = precision
    tts = Vieneu(**kw)
    # Also load any custom voices the user saved from the VieNeu Gradio UI (~/.vieneu/)
    try:
        from apps.user_voices import load_user_voices

        load_user_voices(tts)
    except Exception:
        pass
    return tts


def main():
    _ensure_utf8()
    _reexec_if_needed()

    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("lines", nargs="?", help="path to lines.json")
    ap.add_argument("out_dir", nargs="?", help="output directory for <id>.wav and dur.json")
    ap.add_argument("--voice", default=DEFAULT_VOICE, help=f"default preset or saved voice name (default: {DEFAULT_VOICE})")
    ap.add_argument("--ref-audio", default=None, help="default 3-8s reference audio clip for zero-shot voice cloning")
    ap.add_argument("--mode", default="v3turbo", help="VieNeu mode (default: v3turbo)")
    ap.add_argument("--precision", default="fp32", choices=("fp32", "int8"), help="CPU ONNX precision for v3turbo (default: fp32)")
    ap.add_argument("--temperature", type=float, default=0.8, help="sampling temperature (default: 0.8)")
    ap.add_argument("--no-cache", action="store_true", help="ignore cached WAVs and synthesize every line again")
    ap.add_argument("--list-voices", action="store_true", help="print all preset and saved user voices and exit")
    a = ap.parse_args()

    if a.list_voices:
        tts = _load_tts(a.mode, a.precision)
        for label, vid in tts.list_preset_voices():
            print(f"{vid}\t{label}")
        return 0

    if not a.lines or not a.out_dir:
        ap.error("lines and out_dir are required (or pass --list-voices)")

    import numpy as np
    import soundfile as sf

    with open(a.lines, encoding="utf-8-sig") as fh:
        lines = json.load(fh)
    if not isinstance(lines, list) or not lines:
        sys.exit(f"tts_vieneu.py: '{a.lines}' must be a non-empty JSON list")

    os.makedirs(a.out_dir, exist_ok=True)
    cache_dir = os.path.join(a.out_dir, ".cache")
    os.makedirs(cache_dir, exist_ok=True)

    tts = None
    dur = {}

    for L in lines:
        lid = str(L["id"])
        text = L["text"]
        say = L.get("say", text)
        ref_audio = L.get("ref_audio", a.ref_audio)
        voice = None if ref_audio else L.get("voice", a.voice)
        denoise = bool(L.get("denoise", True))
        temp = float(L.get("temperature", a.temperature))

        key_payload = [a.mode, a.precision, voice, _file_sig(ref_audio), denoise, round(temp, 3), say]
        key = hashlib.sha1(json.dumps(key_payload, ensure_ascii=False).encode("utf-8")).hexdigest()[:16]
        cached = os.path.join(cache_dir, f"{key}.wav")

        y = None
        sr = None
        if not a.no_cache and os.path.isfile(cached):
            try:
                y, sr = sf.read(cached, dtype="float32")
                if len(y) == 0 or float(np.abs(y).max()) <= 1e-4:
                    y = None
            except Exception:
                y = None

        if y is None:
            if tts is None:
                tts = _load_tts(a.mode, a.precision)
            kw = {"temperature": temp}
            if ref_audio:
                kw["ref_audio"] = os.path.abspath(ref_audio)
                kw["denoise"] = denoise
            else:
                kw["voice"] = voice
            y = np.asarray(tts.infer(say, **kw), dtype=np.float32)
            if y.ndim > 1:
                y = y.mean(axis=1)
            sr = int(getattr(tts, "sample_rate", 48_000))
            tmp = cached + ".part"
            sf.write(tmp, y, sr, format="WAV")
            os.replace(tmp, cached)

        peak = float(np.abs(y).max()) if len(y) else 0.0
        nz = np.where(np.abs(y) > peak * 0.02)[0]
        if len(nz):
            y = y[max(0, int(nz[0]) - int(0.03 * sr)) : int(nz[-1]) + int(0.10 * sr)]
        else:
            print(f"warning: line {lid} is silent", file=sys.stderr)

        out_wav = os.path.join(a.out_dir, f"{lid}.wav")
        sf.write(out_wav, y, sr)
        dur[lid] = round(len(y) / sr, 3)
        print(lid, dur[lid], text)

    with open(os.path.join(a.out_dir, "dur.json"), "w", encoding="utf-8") as fh:
        json.dump(dur, fh, indent=1, ensure_ascii=False)
    return 0


if __name__ == "__main__":
    sys.exit(main())
