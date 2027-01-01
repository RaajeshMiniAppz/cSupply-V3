#!/usr/bin/env bash
set -euo pipefail
TARGET="${1:?}"; RELEASE="${2:?}"
[[ "$TARGET" == /*/v3 && "$RELEASE" =~ ^[0-9]+-[0-9]+$ ]] || exit 1
[[ -d "$TARGET" && -f "$TARGET/index.html" && ! -L "$TARGET" ]] || { echo "Existing V3 directory not verified; refusing deploy"; exit 1; }
PARENT="$(dirname "$TARGET")"
[[ -d "$PARENT" && -w "$PARENT" ]] || exit 1
test ! -e "$TARGET.release-$RELEASE.tgz" || { echo "Release already present"; exit 1; }
