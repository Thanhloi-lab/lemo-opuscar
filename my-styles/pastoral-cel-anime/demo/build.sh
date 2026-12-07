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

echo "==> 1. Render pastoral styleframe (t = 4.5s @ 1080x1920)"
node core/render/still.mjs "$WIN_DIR" 4.5 --size 1080x1920 --out "$WIN_OUT/pastoral"
cp "$OUT/pastoral/t_4.5.jpg" "$DIR/stills/styleframe.jpg"
cp "$OUT/pastoral/t_4.5.jpg" "$STYLE_DIR/poster.jpg"

echo "==> 2. Render 80s base comparison & side-by-side contact sheet"
node core/render/still.mjs "$WIN_DIR" 4.5 --q "mode=base" --size 1080x1920 --out "$WIN_OUT/base"
"$PY" "$LIB/core/render/sheet.py" "$WIN_STYLE/demo/stills/alt_vs_base.jpg" \
  "$WIN_OUT/base/t_4.5.jpg" \
  "$WIN_OUT/pastoral/t_4.5.jpg" \
  --cols 2 --w 540

rm -rf "$OUT"
echo "DONE: poster.jpg, demo/stills/styleframe.jpg, and demo/stills/alt_vs_base.jpg"
