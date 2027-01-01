#!/usr/bin/env bash
set -euo pipefail
TARGET="${1:?}"; RELEASE="${2:?}"
[[ "$TARGET" == /*/v3 && "$RELEASE" =~ ^[0-9]+-[0-9]+$ ]] || exit 1
[[ -d "$TARGET" && -f "$TARGET/index.html" && ! -L "$TARGET" ]] || exit 1
PARENT="$(dirname "$TARGET")"
ARCHIVE="$TARGET.release-$RELEASE.tgz"
STAGING="$TARGET.staging-$RELEASE"
BACKUP="$TARGET.backup-$RELEASE"
[[ -f "$ARCHIVE" && ! -e "$STAGING" && ! -e "$BACKUP" ]] || exit 1
mkdir -m 750 "$STAGING"
# The archive is created from the CI-controlled dist/ directory.
tar -xzf "$ARCHIVE" -C "$STAGING" --no-same-owner --no-same-permissions
[[ -f "$STAGING/index.html" && -f "$STAGING/.htaccess" ]] || { rm -rf -- "$STAGING"; exit 1; }
mv -- "$TARGET" "$BACKUP"
if ! mv -- "$STAGING" "$TARGET"; then
  mv -- "$BACKUP" "$TARGET"
  exit 1
fi
rm -f -- "$ARCHIVE"
echo "Deployment complete. Backup retained at: $BACKUP"
echo "To roll back, stop writes and rename $TARGET to a quarantine path, then $BACKUP to $TARGET."
