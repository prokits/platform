# after: systemd/writing-a-service systemd/the-journal
# The second of the two makes room on the disk. This lesson works on image files in /var/tmp and needs nothing else from
# the lessons before it: nothing here goes near /dev/sdb or /srv/archive.
#
# card.img is the image of a memory card with one day of readings, damaged in two places. It is made the same way each
# time, down to the last byte, so its checksum says whether somebody has changed it. If so, there is a new one the next
# time the lesson is opened, which is what a learner needs who has worked on the card and not on a copy.
# Everything that is on it lies in the first 3 MB. To read all 32 would take 3 s.
card=/var/tmp/card.img
as_made=cef169bd4f29c243a33405c337a720bf7d425523b61a1e505f002a6007fc07ef

if [[ ! -f $card || $(head -c 3M $card | sha256sum) != "$as_made  -" ]]; then
  (
    set -e
    work=$(mktemp -d)
    trap 'rm -rf "$work"' EXIT
    mkdir "$work/files"
    cd "$work/files"
    # 30 November 2025, a reading every ten seconds. The values wander between points taken from a fixed row of numbers.
    awk '
      function chance() { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
      function wander(i, every, low, high) {
        if (n % every == 0) { from[i] = to[i]; to[i] = low + chance() * (high - low) }
        x = n % every / every
        return from[i] + (to[i] - from[i]) * x * x * (3 - 2 * x)
      }
      BEGIN {
        seed = 20251130
        to[1] = 12.4; to[2] = 231; to[3] = 6.9; to[4] = 1009.2
        print "time,wind_kn,gust_kn,dir_deg,temp_c,pressure_hpa,wave_m,flag"
        for (n = 0; n < 8640; n++) {
          wind = wander(1, 540, 9, 19) + chance() * 0.8 - 0.4
          printf "2025-11-30T%02d:%02d:%02dZ,%.1f,%.1f,%d,%.1f,%.1f,%.1f,ok\n",
            n / 360, n % 360 / 6, n % 6 * 10, wind, wind * (1.3 + chance() * 0.1),
            wander(2, 720, 205, 250) + chance() * 5, wander(3, 1080, 6.2, 8.6) + chance() * 0.1,
            wander(4, 2160, 1006, 1016), 0.4 + wind / 11
        }
      }' > 2025-11-30.csv
    printf '%s\n' "Card of the station's first logger." "A file for each day, a line every ten seconds." > README.txt
    sha256sum 2025-11-30.csv > "$work/card.sha256"

    truncate -s 32M "$work/card.img"
    export SOURCE_DATE_EPOCH=$(date -d 2025-12-01T00:00:00Z +%s)
    id=8f4e2c61-7d0b-4a35-b1c9-30e5a7d2f614
    mkfs.ext4 -q -L card -U $id -E hash_seed=$id,root_owner=0:0 -d . "$work/card.img"
    # The damage: the inode of the top directory is empty, and so is the block with the superblock.
    debugfs -w -R 'clri <2>' "$work/card.img" 2> /dev/null
    dd if=/dev/zero of="$work/card.img" bs=1024 seek=1 count=1 conv=notrunc status=none

    install -o learner -g learner -m 644 "$work/card.sha256" /var/tmp/card.sha256
    cp "$work/card.img" $card.new
    chown learner:learner $card.new
    mv $card.new $card
  )
fi

# Copies own.img while it is mounted. The learner reads it in the lesson before they run it.
give "$HOME_L/powercut" 755 <<'SCRIPT'
#!/bin/bash
# What would a power cut leave on the disk?
# own.img is the disk, mounted at /mnt. A copy of it has only what
# has reached the disk so far, and not what is still in memory.
cd /var/tmp || exit 1
[ -f own.img ] || { echo "There is no /var/tmp/own.img"; exit 1; }
mountpoint -q /mnt || { echo "Nothing is mounted at /mnt"; exit 1; }
rm -f /mnt/safe.txt /mnt/new.txt

seq 20000 > /mnt/safe.txt
sync /mnt/safe.txt
seq 20000 > /mnt/new.txt
echo "Both files are written"

sleep 2
cp own.img cut-2.img
echo "Copied after 2 seconds"

sleep 5
cp own.img cut-7.img
echo "Copied after 7 seconds"

sleep 38
cp own.img cut-45.img
echo "Copied after 45 seconds"
SCRIPT
