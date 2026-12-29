#!/bin/bash
# Runs in a privileged container; see repository.sh.
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive LC_ALL=C TZ=UTC
rm -f /etc/apt/sources.list.d/*
printf 'deb http://deb.debian.org/debian trixie main\n' > /etc/apt/sources.list.d/now.list
apt-get update -q > /dev/null && apt-get install -y -q --no-install-recommends restic zerofree > /dev/null
restic version

mkdir -p /a /r /new
mount -o loop,ro,noload /admin.img /a
tar --warning=no-timestamp --acls -C /new -xpzf /d/old-gull.tar.gz
READINGS=var/lib/station/readings
STATION=$(awk -F: '$1 == "station" { print $3 ":" $4 }' /new/etc/passwd)
PAT=$(stat -c %u:%g /a/$READINGS)
echo "station is $STATION, pat is $PAT"

# --- The empty repository of lesson 15.3, whose key opens in a few seconds on the course machine ------------------------------
block() { awk -v end="$1" '$0 == end { on = 0 } on { print } $0 ~ "<<\x27" end "\x27$" { on = 1 }' /restic-leaves.sh | base64 -d; }
repo=/repo
mkdir -p $repo/{index,keys,locks,snapshots} $repo/data/{0..9}{{0..9},{a..f}} $repo/data/{a..f}{{0..9},{a..f}}
block CONFIG > $repo/config
key=$(grep -oE 'keys/[0-9a-f]{64}' /restic-leaves.sh | head -n 1)
block KEY > "$repo/$key"
export RESTIC_REPOSITORY=$repo RESTIC_PASSWORD
RESTIC_PASSWORD=$(sed -nE "s/^echo '([^']+)' > \/root\/restic\.pass$/\1/p" /restic-leaves.sh)
restic cat config > /dev/null

# --- A program that is not the one from before --------------------------------------------------------------------------------
# station-api with one more address, /shell?, which answers and does nothing else. In the story somebody has put it there on the
# morning of 3 January. It has the date of the original.
cp -a /a/usr/local/src/station /tmp/changed
awk '{ print } /strcmp\(path, "\/health"\)/ { print "    else if (!strncmp(path, \"/shell?\", 7)) reply(client, \"200 OK\", \"text/plain\", \"sh: ready\\n\");"; n++ } END { exit n != 1 }' \
  /a/usr/local/src/station/api.c > /tmp/changed/api.c
make -s -C /tmp/changed clean station-api
# The original is not stripped, and neither is this one.
changed() { cp /tmp/changed/station-api "$1" && chown root:root "$1" && chmod 755 "$1" && touch -r /a/usr/local/bin/station-api "$1"; }

# --- The nights ---------------------------------------------------------------------------------------------------------------
backup() { # DAY TIME TREE PATH…
  local day=$1 time=$2 tree=$3
  shift 3
  unshare -m bash -euc '
    tree=$1 time=$2; shift 2
    mkdir -p /srv/archive /srv/team /var/lib/station
    for dir in srv var/lib/station usr/local etc; do mount --bind "$tree/$dir" "/$dir"; done
    restic backup -q --host gull --time "$time" --exclude /usr/local/lib/course "$@"
  ' - "$tree" "$day $time" "$@"
  # desk looks at the dates of these files (15.5).
  find $repo/snapshots -type f -newermt '2027-02-01' -o -type f -not -newermt '2027-01-01' | xargs -r touch -d "$day $time"
}
# until_three FILE DAY: what the collector had written at three in the morning
until_three() { awk -F, -v end="$2T03:00:00Z" 'NR == 1 || $1 <= end' "$1"; }

# 3, 4 and 5 January: the disk of 5 January, 09:00, without what was not there yet.
for day in 2027-01-03 2027-01-04 2027-01-05; do
  tree=/night/$day
  mkdir -p $tree/srv $tree/var/lib $tree/usr
  cp -a /a/etc $tree/etc
  cp -a /a/srv/team $tree/srv/team
  cp -a /a/usr/local $tree/usr/local
  cp -a /a/var/lib/station $tree/var/lib/station
  # The program that root runs every morning, and that everybody may change (14.6).
  tar --warning=no-timestamp -C $tree -xpzf /d/old-gull.tar.gz usr/local/bin/disk-report etc/systemd/system/disk-report.{service,timer} \
    etc/systemd/system/timers.target.wants/disk-report.timer
  chmod 777 $tree/usr/local/bin/disk-report
  [[ $day == 2027-01-03 ]] || changed $tree/usr/local/bin/station-api
  for file in $tree/$READINGS/20??-??-??.csv; do
    name=$(basename $file .csv)
    if [[ $name > $day ]]; then rm $file
    elif [[ $name == "$day" ]]; then
      until_three /a/$READINGS/$name.csv $day > $file
      touch -d "$day 03:00" $file
    fi
  done
  # Each night one more day goes into the archive of its month. What was packed later is unpacked again.
  gone=$(date -d "$day - 29 days" +%F)
  last=$(zcat $tree/$READINGS/2026-12.csv.gz | tail -n 1 | cut -c 1-10)
  echo "$day: the archive of December ends on $last, daily files begin on $(cd $tree/$READINGS && ls 20??-??-??.csv | head -n 1), limit $gone"
  if [[ ! $last < $gone ]]; then
    zcat $tree/$READINGS/2026-12.csv.gz > /tmp/december
    for ((d = 1; d <= 7; d++)); do
      name=2026-12-0$d
      [[ ! $name < $gone && ! -e $tree/$READINGS/$name.csv ]] || continue
      { head -n 1 /tmp/december; grep "^${name}T" /tmp/december; } > $tree/$READINGS/$name.csv
      chown $PAT $tree/$READINGS/$name.csv
      touch -d "$name 23:59:50" $tree/$READINGS/$name.csv
    done
    awk -F, -v end="$gone" 'NR == 1 || $1 < end' /tmp/december | gzip -9 > $tree/$READINGS/2026-12.csv.gz
    touch -d "$day 00:05" $tree/$READINGS/2026-12.csv.gz
  fi
  backup $day 03:00:00 $tree /etc /srv/team /usr/local /var/lib/station
done

# 6 January: what the learner has done, with the readings of the afternoon and the evening.
day=2027-01-06 tree=/night/2027-01-06
mkdir -p $tree/var/lib/station/readings
cp -a /new/etc /new/srv /new/usr $tree/
changed $tree/usr/local/bin/station-api
mkdir -p $tree/srv/archive
cp -p /a/$READINGS/20??-??-??.csv /a/$READINGS/20??-??.csv.gz $tree/$READINGS/
cp /work/2027-01-0[56].csv $tree/$READINGS/
touch -d '2027-01-05 23:59:50' $tree/$READINGS/2027-01-05.csv
touch -d '2027-01-06 03:30' $tree/$READINGS/2027-01-06.csv
gone=2026-12-08
{ zcat $tree/$READINGS/2026-12.csv.gz; for file in $tree/$READINGS/2026-12-0[1-7].csv; do [[ ! -e $file ]] || { tail -n +2 $file; rm $file; }; done; } | gzip -9 > /tmp/december.gz
[[ $(zcat /tmp/december.gz | tail -n 1) == 2026-12-07T* ]]
mv /tmp/december.gz $tree/$READINGS/2026-12.csv.gz
touch -d '2027-01-06 00:05' $tree/$READINGS/2026-12.csv.gz
for file in $tree/$READINGS/20??-??.csv.gz; do
  name=${file##*/}
  mv $file $tree/srv/archive/
  ln -s /srv/archive/$name $file
done
ln -s /srv/archive/2027-01.csv.gz $tree/$READINGS/2027-01.csv.gz
touch -h -d '2027-01-05 12:14:07' $tree/$READINGS/*.gz
chown $STATION $tree/$READINGS $tree/$READINGS/*.csv $tree/srv/archive $tree/srv/archive/*
chmod 644 $tree/$READINGS/*.csv $tree/srv/archive/*
chmod 755 $tree/srv/archive
touch -d '2027-01-06 00:05' $tree/srv/archive
backup $day 03:30:00 $tree /etc /srv/team /srv/archive /usr/local /var/lib/station

restic check
restic snapshots
mapfile -t ids < <(restic snapshots --json | grep -oE '"short_id":"[0-9a-f]+"' | cut -d '"' -f 4)
echo "--- 3 to 6 January, without /etc"
restic diff "${ids[0]}" "${ids[3]}" | grep -v ' /etc/' || true

# --- To the disk of the new gull ------------------------------------------------------------------------------------------------
cp /d/root.img /tmp/root.img
mount -o loop,noatime /tmp/root.img /r
to=/r/var/lib/course/rebuild
rm -rf $to && mkdir -p $to && chmod 700 $to
rm -rf $repo/locks/*
find $repo -not -path "$repo/snapshots/*" -exec touch -d '2027-01-06 03:30:10' {} +
tar -C $repo --owner=0 --group=0 --sort=name -cf $to/gull.tar .
(cd $tree && find $READINGS srv/archive -type f | sort | xargs sha256sum) > $to/sums
sha256sum /night/2027-01-03/usr/local/bin/station-{api,collect} | sed 's|/night/2027-01-03/||' > $to/programs
find $to -exec touch -h -d '2027-01-06 07:40:00' {} +
touch -h -d '2027-01-06 07:40:00' /r/var/lib/course /r/var/lib 2> /dev/null
ls -la $to; cat $to/programs; wc -l $to/sums; df -h /r
umount /r /a
e2fsck -fn /tmp/root.img | tail -n 2
zerofree /tmp/root.img
cp /tmp/root.img /d/root.img
