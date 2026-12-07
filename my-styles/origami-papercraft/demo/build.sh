#!/bin/sh
set -e

DIR=$(cd "$(dirname "$0")" && pwd)
STYLE_DIR=$(cd "$DIR/.." && pwd)
if [ -z "${LIB:-}" ]; then
  if [ -n "${LEMO_OPUSCAR_HOME:-}" ] && [ -f "$LEMO_OPUSCAR_HOME/core/render/still.mjs" ]; then
    LIB="$LEMO_OPUSCAR_HOME"
  elif [ -f "$HOME/.lemo-opuscar-home" ]; then
    LIB=$(tr -d '\r\n' < "$HOME/.lemo-opuscar-home")
  else
    LIB="C:/PersonalProject/lemo-opuscar"
  fi
fi
OUT=${OUT:-"$DIR/stills/_tmp"}

if [ -x "$LIB/.venv/Scripts/python.exe" ]; then
  PY="$LIB/.venv/Scripts/python.exe"
elif [ -x "$LIB/.venv/bin/python" ]; then
  PY="$LIB/.venv/bin/python"
else
  PY=${PYTHON:-python3}
fi

WIN_DIR=$(cd "$DIR" && pwd -W 2>/dev/null || printf '%s' "$DIR")
WIN_STYLE=$(cd "$STYLE_DIR" && pwd -W 2>/dev/null || printf '%s' "$STYLE_DIR")
WIN_OUT=$(mkdir -p "$OUT" && cd "$OUT" && pwd -W 2>/dev/null || printf '%s' "$OUT")

export PYTHONUTF8=1
cd "$LIB"

echo "==> 1. Render settled styleframe & poster (t = 6.0s @ 1920x1080)"
node core/render/still.mjs "$WIN_DIR" 6.0 --size 1920x1080 --out "$WIN_OUT/main"
cp "$OUT/main/t_6.0.jpg" "$DIR/stills/styleframe.jpg"
cp "$OUT/main/t_6.0.jpg" "$STYLE_DIR/poster.jpg"

echo "==> 2. Render mid-rise origami unfolding frame (t = 1.6s @ 1920x1080)"
node core/render/still.mjs "$WIN_DIR" 1.6 --size 1920x1080 --out "$WIN_OUT/mid"
cp "$OUT/mid/t_1.6.jpg" "$DIR/stills/midrise.jpg"

echo "==> 3. Render 9:16 vertical Reel frame (t = 6.0s @ 1080x1920)"
node core/render/still.mjs "$WIN_DIR" 6.0 --size 1080x1920 --out "$WIN_OUT/reel"
cp "$OUT/reel/t_6.0.jpg" "$DIR/stills/reel_9x16.jpg"

echo "==> 4. Measure papercraft look metrics"
"$PY" "$WIN_DIR/tools/measure.py" "$WIN_DIR/stills/styleframe.jpg" --profile storybook

rm -rf "$OUT"
echo "DONE: poster.jpg, demo/stills/styleframe.jpg, demo/stills/midrise.jpg, demo/stills/reel_9x16.jpg"
