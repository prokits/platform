#!/bin/bash
# The backups of the old gull for the project 16.4: a restic repository with the nights of 3, 4, 5 and 6 January, which the lesson
# moves to desk when it is opened. It lies on the disk of the new gull, in /var/lib/course/rebuild, because only this lesson uses
# that disk. With it are the checksums of the readings, for the check.
#
#   lab/blank/repository.sh   needs Docker, lab/out/admin, lab/out/blank from lab/blank/image.sh, and
#                             lab/out/blank/old-gull.tar.gz from lab/blank/old-gull.mjs
#
# Afterwards: share.mjs, build-snapshot.mjs blank-start, publish.mjs.
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=${LAB_OUT:-$PWD/out}
work=$OUT/blank/work
rm -rf "$work" && mkdir -p "$work"
trap 'rm -rf "$work"' EXIT

# The readings after the last ones on the disks: the whole of 5 January, and 6 January until the backup.
node --import ../scripts/ts-hooks.mjs --input-type=module -e '
  import { writeFileSync } from "node:fs";
  import { HEADER, linesByDay } from "../src/lib/machine/weather.ts";
  for (const [day, lines] of linesByDay(Date.UTC(2027, 0, 5), Date.UTC(2027, 0, 6, 3, 30, 5)))
    writeFileSync(`${process.argv[1]}/${day}.csv`, `${HEADER}\n${lines.join("\n")}\n`);
' "$work"

docker run --rm --privileged --platform linux/386 --hostname gull \
  -v "$OUT/blank:/d" -v "$OUT/admin/root.img:/admin.img:ro" -v "$work:/work:ro" \
  -v "$PWD/blank:/blank:ro" -v "$PWD/../content/backups/restic/lab/leaves.sh:/restic-leaves.sh:ro" \
  setpoint-gull bash /blank/nights.sh
ls -la "$OUT/blank"
