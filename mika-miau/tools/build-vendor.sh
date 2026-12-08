#!/usr/bin/env bash
# Rebuilds vendor/three.bundle.min.js from the npm package "three".
# Requires: npm install three esbuild (in any folder), then run from that folder:
#   bash /path/to/mika-miau/tools/build-vendor.sh /path/to/mika-miau
set -euo pipefail
GAME_DIR="${1:?path to mika-miau}"
npx esbuild "$GAME_DIR/tools/three-entry.js" --bundle --format=esm --minify \
  --legal-comments=eof --outfile="$GAME_DIR/vendor/three.bundle.min.js"
