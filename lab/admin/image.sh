#!/bin/bash
# The disk of the later machine (chapters 8 to 16): a copy of the Core disk with a package source that is ahead of what is
# installed, fifteen nightly backups and a forgotten test file. lab/admin/history.mjs then lives through three weeks on it.
#
#   lab/admin/image.sh     needs Docker, the internet and lab/out/disk from lab/build-image.sh
#
# Files are changed in place, so that most of the disk stays byte for byte the Core disk and is published only once.
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=${LAB_OUT:-$PWD/out}
mkdir -p "$OUT/admin"
cp -c "$OUT/disk/root.img" "$OUT/admin/root.img" 2>/dev/null || cp "$OUT/disk/root.img" "$OUT/admin/root.img"
docker run --rm --privileged --platform linux/386 \
  -v "$OUT/admin:/d" -v "$PWD/out/data:/data:ro" -v "$PWD/admin:/admin:ro" setpoint-gull bash /admin/inside.sh
ls -la "$OUT/admin"
