#!/bin/bash
# Build the course's disk image: lab/out/disk/{root.img,vmlinuz,initrd.img}. Needs Docker and about 6 GB of free space.
#
#   lab/build-image.sh            build everything
#   BASE=image lab/build-image.sh use a base image already in Docker instead of debian:trixie-slim
set -euo pipefail
cd "$(dirname "$0")"
OUT=${LAB_OUT:-$PWD/out}/disk
mkdir -p "$OUT"
[ -f out/data/history.json ] || node --import ../scripts/ts-hooks.mjs build-data.mjs

docker build --platform linux/386 -f image/Dockerfile --build-arg BASE="${BASE:-debian:trixie-slim}" -t setpoint-gull .
C=$(docker create --platform linux/386 setpoint-gull true)
trap 'docker rm -f "$C" >/dev/null' EXIT
docker export "$C" -o "$OUT/root.tar"

docker run --rm --platform linux/386 -v "$OUT:/d" -v "$PWD/out/data:/data:ro" setpoint-gull bash -euc '
  UUID=84001a32-6296-4437-9024-66931c779fdd # lessons show it
  getcap -r / 2>/dev/null > /tmp/caps || true
  mkdir /r && tar -C /r -xpf /d/root.tar && rm -f /r/.dockerenv
  # Exporting loses file capabilities, so ping would need root.
  while read -r file caps; do setcap "$caps" "/r$file"; done < /tmp/caps
  echo gull > /r/etc/hostname
  printf "127.0.0.1\tlocalhost\n127.0.1.1\tgull.station.internal\tgull\n\n::1\tlocalhost ip6-localhost ip6-loopback\n" > /r/etc/hosts
  printf "search station.internal\nnameserver 10.20.0.1\noptions timeout:1 attempts:1\n" > /r/etc/resolv.conf
  printf "# <file system>\t<mount point>\t<type>\t<options>\t<dump>\t<pass>\nUUID=%s\t/\text4\tdefaults,noatime\t0\t1\n" $UUID > /r/etc/fstab
  : > /r/etc/machine-id
  cp -p /data/readings/* /r/var/lib/station/readings/ && chown -R 1001:1001 /r/var/lib/station/readings && chmod 644 /r/var/lib/station/readings/*
  # Docker made these three, and made them executable.
  chmod 644 /r/etc/hostname /r/etc/hosts /r/etc/resolv.conf
  # The machine was set up in March 2025: what the build made today is that old. Files from packages keep their own dates.
  find /r -xdev -newermt 2026-12-01 -not -path "/r/var/lib/station/*" -exec touch -h -d "2025-03-14 15:05:00 UTC" {} +
  find /r/etc/station /r/usr/local /r/var/www /r/home /r/etc/cron.d/station-backup -exec touch -h -d "2025-03-14 16:20:00 UTC" {} +
  touch -d "2026-11-27 16:42:00 UTC" /r/home/pat/.bash_history /r/home/pat
  cp /r/boot/vmlinuz-* /d/vmlinuz && cp /r/boot/initrd.img-* /d/initrd.img
  echo "used: $(du -sm /r | cut -f1) MB"
  rm -f /d/root.img && truncate -s 2000M /d/root.img
  mkfs.ext4 -q -F -L gull -U $UUID -m 1 -E hash_seed=6a8c6f5e-0c1d-4a7b-9e2f-1d2c3b4a5968 -d /r /d/root.img'
rm -f "$OUT/root.tar"
ls -la "$OUT"
