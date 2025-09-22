#!/usr/bin/env bash
set -euo pipefail

# Batch-convert all monster_ani subfolders to animated WebP with transparency (no ghosting)
# Requirements: cwebp, webpmux (libwebp). Uses convert-ghost-webp.sh pipeline internally.
# Usage:
#   ./scripts/convert-all-ani-webp.sh [SRC_DIR] [OUT_DIR] [FPS] [QUALITY] [METHOD]
# Defaults:
#   SRC_DIR=../assets/monster_ani
#   OUT_DIR=../assets/monster_webp
#   FPS=24
#   QUALITY=80
#   METHOD=6
# Env:
#   ALPHA_Q=100 (default)
#   FORCE=1 to overwrite existing outputs

ROOT_DIR=$(cd "$(dirname "$0")"/.. && pwd)
SCRIPTS_DIR="$ROOT_DIR/scripts"
DRIVER="$SCRIPTS_DIR/convert-ghost-webp.sh"

SRC_DIR=${1:-../assets/monster_ani}
OUT_DIR=${2:-../assets/monster_webp}
FPS=${3:-24}
QUALITY=${4:-80}
METHOD=${5:-6}
ALPHA_Q=${ALPHA_Q:-100}
FORCE=${FORCE:-0}

# Normalize to absolute
abspath() {
  if command -v realpath >/dev/null 2>&1; then realpath "$1"; else python - <<'PY'
import os, sys
print(os.path.abspath(sys.argv[1]))
PY
  fi
}

SRC_DIR_ABS=$(abspath "$SRC_DIR")
OUT_DIR_ABS=$(abspath "$OUT_DIR")

if [ ! -d "$SRC_DIR_ABS" ]; then
  echo "Source dir not found: $SRC_DIR_ABS" >&2
  exit 1
fi
mkdir -p "$OUT_DIR_ABS"

if [ ! -x "$DRIVER" ]; then
  echo "Driver script not found or not executable: $DRIVER" >&2
  echo "Run: chmod +x $DRIVER" >&2
  exit 1
fi

# Iterate immediate subdirectories (characters)
mapfile -t FOLDERS < <(find "$SRC_DIR_ABS" -maxdepth 1 -mindepth 1 -type d | sort)
if [ ${#FOLDERS[@]} -eq 0 ]; then
  echo "No subdirectories in $SRC_DIR_ABS" >&2
  exit 1
fi

echo "Converting ${#FOLDERS[@]} folders from $SRC_DIR_ABS -> $OUT_DIR_ABS (fps=$FPS quality=$QUALITY method=$METHOD alpha_q=$ALPHA_Q)"

ok=0; skip=0; fail=0
for dir in "${FOLDERS[@]}"; do
  name=$(basename "$dir")
  out_path="$OUT_DIR_ABS/$name.webp"
  if [ -f "$out_path" ] && [ "$FORCE" != "1" ]; then
    echo "[SKIP] $name: output exists ($out_path)"
    skip=$((skip+1))
    continue
  fi
  echo "[MAKE] $name -> $out_path"
  # Run driver: FRAMES_DIR OUT_DIR OUT_NAME FPS QUALITY METHOD
  ALPHA_Q="$ALPHA_Q" bash "$DRIVER" "$dir" "$OUT_DIR_ABS" "$name.webp" "$FPS" "$QUALITY" "$METHOD" && ok=$((ok+1)) || { echo "[FAIL] $name"; fail=$((fail+1)); }
 done

echo "Done. ok=$ok skip=$skip fail=$fail"
exit 0
