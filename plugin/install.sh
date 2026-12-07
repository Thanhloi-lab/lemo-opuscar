#!/bin/sh
set -e
SCRIPT_DIR=$(cd "$(dirname "$0")" && pwd)
REPO_ROOT=$(cd "$SCRIPT_DIR/.." && pwd)
DEST="$HOME/.gemini/config/plugins/lemo-opuscar"

echo "Installing Lemo-Opuscar plugin -> $DEST"
rm -rf "$DEST"
mkdir -p "$(dirname "$DEST")"
cp -R "$SCRIPT_DIR" "$DEST"

printf '%s\n' "$REPO_ROOT" > "$HOME/.lemo-opuscar-home"
echo "Recorded library home ($REPO_ROOT) -> $HOME/.lemo-opuscar-home"

# Link repo-tracked custom styles (my-styles/) -> ~/lemo-my-styles for portable multi-machine sync
if [ -d "$REPO_ROOT/my-styles" ]; then
  if [ ! -e "$HOME/lemo-my-styles" ] && [ ! -L "$HOME/lemo-my-styles" ]; then
    ln -s "$REPO_ROOT/my-styles" "$HOME/lemo-my-styles"
    echo "Linked custom styles: $HOME/lemo-my-styles -> $REPO_ROOT/my-styles"
  elif [ -L "$HOME/lemo-my-styles" ]; then
    echo "Custom styles symlink already present: $HOME/lemo-my-styles"
  else
    cp -R "$REPO_ROOT/my-styles/." "$HOME/lemo-my-styles/"
    echo "Synced repo my-styles/ -> existing folder $HOME/lemo-my-styles"
  fi
fi

WORKSPACE=""
LOGOS=""
ASPECT="16:9"
LANG_CODE="vi"
VOICE=""
FORCE_FLAG=""
SKIP_DEPS=0
while [ "$#" -gt 0 ]; do
  case "$1" in
    --workspace) WORKSPACE=$2; shift 2 ;;
    --logos) LOGOS=$2; shift 2 ;;
    --aspect) ASPECT=$2; shift 2 ;;
    --lang) LANG_CODE=$2; shift 2 ;;
    --voice) VOICE=$2; shift 2 ;;
    --force) FORCE_FLAG="--force"; shift ;;
    --skip-deps) SKIP_DEPS=1; shift ;;
    *) echo "Unknown option: $1" >&2; exit 2 ;;
  esac
done

if [ "$SKIP_DEPS" -eq 0 ]; then
  sh "$DEST/skills/lemo-opuscar/scripts/setup.sh" || true
fi

if [ -n "$WORKSPACE" ]; then
  PY="$REPO_ROOT/.venv/bin/python"
  [ -x "$PY" ] || PY=python3
  set -- "$REPO_ROOT/studio/init_workspace.py" "$WORKSPACE" --aspect "$ASPECT" --lang "$LANG_CODE"
  [ -n "$LOGOS" ] && set -- "$@" --logos "$LOGOS"
  [ -n "$VOICE" ] && set -- "$@" --voice "$VOICE"
  [ -n "$FORCE_FLAG" ] && set -- "$@" "$FORCE_FLAG"
  PYTHONUTF8=1 "$PY" "$@"
fi
