#!/bin/bash
# What the machine of the last level (chapters 17 to 23) needs beyond the gull of 16.4, put on a copy of that empty gull's disk.
# The station comes afterwards, with the playbook of 16.4.
#
#   lab/internals/image.sh     needs Docker, the internet and lab/out/blank from lab/blank/image.sh
#
# Files are changed in place, so that most of the disk stays byte for byte the Core disk and is published only once.
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=${LAB_OUT:-$PWD/out}
mkdir -p "$OUT/internals"
cp -c "$OUT/blank/root.img" "$OUT/internals/root.img" 2>/dev/null || cp "$OUT/blank/root.img" "$OUT/internals/root.img"
docker run --rm --privileged --platform linux/386 --hostname gull \
  -v "$OUT/internals:/d" -v "$PWD/internals:/internals:ro" setpoint-gull bash /internals/inside.sh
ls -la "$OUT/internals"
