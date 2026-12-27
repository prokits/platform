#!/bin/sh
# Build the whole lab: the disk image, the saved machine, and the files the site serves.
#   lab/make.sh            everything (needs Docker, about 15 minutes)
#   lab/make.sh state      only the saved machine and the published files, from the image already in lab/out/disk
set -e
cd "$(dirname "$0")/.."
if [ "$1" != state ]; then (cd lab && ./build-image.sh); fi
node --import ./scripts/ts-hooks.mjs lab/build-snapshot.mjs
rm -rf public/lab
node --import ./scripts/ts-hooks.mjs lab/publish.mjs
