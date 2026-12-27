#!/bin/bash
# The disk of the last project of chapter 16: gull installed anew on the morning of 6 January 2027. The same name and address,
# keys of its own, the package source of the later machine, and nothing of the station, its accounts or its data.
#
#   lab/blank/image.sh     needs Docker, the internet, lab/out/disk from lab/build-image.sh and lab/out/admin from lab/admin/image.sh
#
# Files are changed in place, so that most of the disk stays byte for byte the Core disk and is published only once.
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=${LAB_OUT:-$PWD/out}
mkdir -p "$OUT/blank"
cp -c "$OUT/disk/root.img" "$OUT/blank/root.img" 2>/dev/null || cp "$OUT/disk/root.img" "$OUT/blank/root.img"
docker run --rm --privileged --platform linux/386 --hostname gull \
  -v "$OUT/blank:/d" -v "$OUT/admin/root.img:/admin.img:ro" -v "$PWD/blank:/blank:ro" setpoint-gull bash /blank/inside.sh
ls -la "$OUT/blank"
