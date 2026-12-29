#!/bin/bash
# The disk of desk, the administrator's workstation (from chapter 11): a copy of the Core disk without the station, with a
# name, an address and keys of its own, and the programs of somebody who looks after servers.
#
#   lab/desk/image.sh      needs Docker, the internet and lab/out/disk from lab/build-image.sh
#
# Files are changed in place, so that most of the disk stays byte for byte the Core disk and is published only once.
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=${LAB_OUT:-$PWD/out}
mkdir -p "$OUT/desk"
cp -c "$OUT/disk/root.img" "$OUT/desk/root.img" 2>/dev/null || cp "$OUT/disk/root.img" "$OUT/desk/root.img"
docker run --rm --privileged --platform linux/386 --hostname desk \
  -v "$OUT/desk:/d" -v "$PWD/desk:/desk:ro" setpoint-gull bash /desk/inside.sh
ls -la "$OUT/desk"
