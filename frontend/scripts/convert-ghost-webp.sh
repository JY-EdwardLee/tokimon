#!/usr/bin/env bash
set -euo pipefail

# Usage:
#   ./scripts/convert-ghost-webp.sh [FRAMES_DIR] [OUT_DIR] [OUT_NAME] [FPS] [QUALITY] [METHOD]
# Defaults:
#   FRAMES_DIR=./assets/ghost
#   OUT_DIR=./assets/monster_webp
#   OUT_NAME=ghost.webp
#   FPS=24
#   QUALITY=80
#   METHOD=6   # img2webp compression effort (0-6)

FRAMES_DIR=${1:-../assets/egg}
OUT_DIR=${2:-../assets/monster_webp}
OUT_NAME=${3:-egg.webp}
FPS=${4:-24}
QUALITY=${5:-80}
METHOD=${6:-6}
# Alpha(투명) 품질 제어 (webpmux 경로 사용 시 cwebp에 적용)
ALPHA_Q=${ALPHA_Q:-100}

have() { command -v "$1" >/dev/null 2>&1; }

# Normalize path for Windows Git Bash/MSYS to C:/... form
normalize_win() {
  local p="$1"
  # Only attempt on Windows shells
  if [ "${OS:-}" = "Windows_NT" ] || [ -n "${MSYSTEM:-}" ]; then
    if have cygpath; then
      # -m: mixed style (C:/...)
      cygpath -m "$p"
      return
    fi
    # Fallback: transform /c/Users/... -> C:/Users/...
    case "$p" in
      /[cC]/*) p="C:${p#/[cC]}" ;;
      /[dD]/*) p="D:${p#/[dD]}" ;;
      /[eE]/*) p="E:${p#/[eE]}" ;;
    esac
  fi
  echo "$p"
}

# portable abspath (uses realpath if available, else python)
abspath() {
  if have realpath; then
    normalize_win "$(realpath "$1")"
  else
    normalize_win "$(python - <<'PY'
import os, sys
print(os.path.abspath(sys.argv[1]))
PY
)"
  fi
}

if [ ! -d "$FRAMES_DIR" ]; then
  echo "Frames directory not found: $FRAMES_DIR" >&2
  exit 1
fi

# Collect PNG frames (sorted by name) and normalize to absolute paths
mapfile -t _FRAMES < <(find "$FRAMES_DIR" -maxdepth 1 -type f -name '*.png' | sort)
FRAMES=()
for f in "${_FRAMES[@]}"; do
  FRAMES+=("$(abspath "$f")")
done
if [ "${#FRAMES[@]}" -eq 0 ]; then
  echo "No PNG frames found in $FRAMES_DIR" >&2
  exit 1
fi

mkdir -p "$OUT_DIR"
OUT_PATH="$OUT_DIR/$OUT_NAME"

# Per-frame delay in ms (img2webp uses -d ms)
if [ "$FPS" -le 0 ]; then FPS=1; fi
DELAY_MS=$(( 1000 / FPS ))

# Transparent, no-ghosting pipeline using cwebp + webpmux
if ! have cwebp || ! have webpmux; then
  echo "Missing tools: cwebp and/or webpmux not found in PATH." >&2
  echo "Please install libwebp and ensure cwebp/webpmux are available." >&2
  echo "- macOS: brew install webp" >&2
  echo "- Ubuntu/Debian: sudo apt-get install -y webp" >&2
  echo "- Windows(Git Bash): download libwebp and add bin to PATH" >&2
  exit 1
fi

# 1) Convert PNG frames to individual WebP frames with alpha preserved
TMP_DIR=$(mktemp -d)
trap 'rm -rf "$TMP_DIR"' EXIT
echo "Converting PNG -> WebP frames (alpha preserved) into $TMP_DIR"
for f in "${FRAMES[@]}"; do
  base=$(basename "$f" .png)
  # -q: color quality, -alpha_q: alpha quality, -m: effort
  cwebp -q "$QUALITY" -alpha_q "$ALPHA_Q" -alpha_filter best -exact -m "$METHOD" "$f" -o "$TMP_DIR/${base}.webp" >/dev/null
done

# 2) Mux frames with dispose=background (mi=1) and blend=no (bi=0)
echo "Muxing frames with webpmux (dispose=background=1, blend=0) -> $OUT_PATH"
mapfile -t WEBPS < <(find "$TMP_DIR" -maxdepth 1 -type f -name '*.webp' | sort)
if [ "${#WEBPS[@]}" -eq 0 ]; then
  echo "No WebP frames produced; aborting." >&2
  exit 1
fi

# Build args array for webpmux
ARGS=()
for wf in "${WEBPS[@]}"; do
  wf_abs=$(abspath "$wf")
  # Provide a single +options token: +di+xi+yi+mi[bi]
  # di=DELAY_MS, xi=0, yi=0, mi=1(background), bi=-b (no blend)
  ARGS+=( -frame "$wf_abs" "+$DELAY_MS+0+0+1-b" )
done
# Execute webpmux with assembled args
webpmux "${ARGS[@]}" -bgcolor 0,0,0,0 -loop 0 -o "$OUT_PATH"
echo "Done: $OUT_PATH"
