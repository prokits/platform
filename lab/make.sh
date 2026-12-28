#!/bin/sh
# Build the whole lab: the disk images, the saved machines, and the files the site serves.
#   lab/make.sh            everything (needs Docker and the internet, about an hour and a half)
#   lab/make.sh state      only the saved machines and the published files, from the images already in lab/out
set -e
cd "$(dirname "$0")/.."
OUT=${LAB_OUT:-lab/out}
run() { node --import ./scripts/ts-hooks.mjs "$@"; }
if [ "$1" != state ]; then
  (cd lab && ./build-image.sh)
  lab/admin/image.sh
  run lab/share.mjs "$OUT/admin/root.img" "$OUT/disk/root.img"
  run lab/admin/history.mjs
  lab/admin/tidy.sh
  run lab/share.mjs "$OUT/admin/root.img" "$OUT/disk/root.img"
  lab/desk/image.sh
  run lab/share.mjs "$OUT/desk/root.img" "$OUT/disk/root.img"
fi
run lab/build-snapshot.mjs core-start
run lab/build-snapshot.mjs admin-start
run lab/net/afternoon.mjs
run lab/build-snapshot.mjs net-start
run lab/build-snapshot.mjs desk-start
if [ "$1" != state ]; then
  # The empty gull of 16.4, and the backups of the old one, which are made on the two machines above.
  lab/blank/image.sh
  run lab/blank/old-gull.mjs
  lab/blank/repository.sh
  run lab/share.mjs "$OUT/blank/root.img" "$OUT/disk/root.img"
fi
run lab/build-snapshot.mjs blank-start
if [ "$1" != state ]; then
  # gull of the last level: the project 16.4 done on the empty gull, and six days after it.
  lab/internals/image.sh
  run lab/share.mjs "$OUT/internals/root.img" "$OUT/disk/root.img"
  run lab/internals/week.mjs
fi
run lab/build-snapshot.mjs internals-start
run lab/publish.mjs
