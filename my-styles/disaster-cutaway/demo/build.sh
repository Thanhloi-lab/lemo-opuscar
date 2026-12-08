#!/bin/sh
set -e

DIR=$(cd "$(dirname "$0")" && pwd)
STYLE_DIR=$(cd "$DIR/.." && pwd)
if [ -z "${LIB:-}" ]; then
  if [ -n "${LEMO_OPUSCAR_HOME:-}" ] && [ -f "$LEMO_OPUSCAR_HOME/core/render/still.mjs" ]; then
    LIB="$LEMO_OPUSCAR_HOME"
  elif [ -f "$HOME/.lemo-opuscar-home" ]; then
    LIB=$(tr -d '\r\n' < "$HOME/.lemo-opuscar-home")
  elif [ -f "$STYLE_DIR/../../core/render/still.mjs" ]; then
    LIB=$(cd "$STYLE_DIR/../.." && pwd)
  else
    LIB="$HOME/lemo-opuscar"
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
mkdir -p "$DIR/stills"

export PYTHONUTF8=1
cd "$LIB"

echo "==> 1. Render 16:9 showcase scenes (1920x1080)"
for s in flooded crevice shaft river; do
  node core/render/still.mjs "$WIN_DIR" 4.0 --size 1920x1080 --q "scene=$s" --out "$WIN_OUT/16x9_$s"
  cp "$OUT/16x9_$s/t_4.0.jpg" "$DIR/stills/16x9_$s.jpg"
done

cp "$DIR/stills/16x9_flooded.jpg" "$STYLE_DIR/styleframe_16x9.jpg"
cp "$DIR/stills/16x9_flooded.jpg" "$STYLE_DIR/styleframe.jpg"
cp "$DIR/stills/16x9_flooded.jpg" "$STYLE_DIR/poster.jpg"

"$PY" "$LIB/core/render/sheet.py" "$WIN_STYLE/samples_board_16x9.jpg" \
  "$WIN_DIR/stills/16x9_flooded.jpg" \
  "$WIN_DIR/stills/16x9_crevice.jpg" \
  "$WIN_DIR/stills/16x9_shaft.jpg" \
  "$WIN_DIR/stills/16x9_river.jpg" \
  --cols 2 --w 960

echo "==> 2. Render 9:16 vertical showcase scenes (1080x1920)"
for s in flooded crevice shaft river; do
  node core/render/still.mjs "$WIN_DIR" 4.0 --size 1080x1920 --q "scene=$s" --out "$WIN_OUT/9x16_$s"
  cp "$OUT/9x16_$s/t_4.0.jpg" "$DIR/stills/9x16_$s.jpg"
done

cp "$DIR/stills/9x16_flooded.jpg" "$STYLE_DIR/styleframe_9x16.jpg"

"$PY" "$LIB/core/render/sheet.py" "$WIN_STYLE/samples_board_9x16.jpg" \
  "$WIN_DIR/stills/9x16_flooded.jpg" \
  "$WIN_DIR/stills/9x16_crevice.jpg" \
  "$WIN_DIR/stills/9x16_shaft.jpg" \
  "$WIN_DIR/stills/9x16_river.jpg" \
  --cols 4 --w 540

echo "==> 3. Render Shared Asset Bank, Recolor & Minimal-Motion Proof Board (1920x1080)"
node core/render/still.mjs "$WIN_DIR" 0.4 --size 1920x1080 --q "scene=kit" --out "$WIN_OUT/kit"
cp "$OUT/kit/t_0.4.jpg" "$STYLE_DIR/asset_kit_board.jpg"
cp "$OUT/kit/t_0.4.jpg" "$DIR/stills/asset_kit_board.jpg"

rm -rf "$OUT"
echo "DONE: styleframe_16x9.jpg, styleframe_9x16.jpg, samples_board_16x9.jpg, samples_board_9x16.jpg, asset_kit_board.jpg, poster.jpg"
