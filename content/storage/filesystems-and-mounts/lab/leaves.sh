# What lesson 10.3 leaves on the server: a filesystem of the second disk at /srv/archive, brought back by /etc/fstab; the
# monthly archives on it, with links in their old place; an archive job that does not start without it; and a backup job that
# takes it too. What is there already stays, whoever made it, also when /srv/archive is a volume of LVM by now (10.6).
#
# Takes about ten seconds the first time. Nothing here writes over a partition, a filesystem or a file that it finds. If that
# is not possible, it says why and ends with status 1.
place=/srv/archive job=/usr/local/sbin/station-backup service=station-archive.service
root=$(findmnt -no SOURCE /)
disk=$(lsblk -dnro PATH,TYPE | awk -v root="$root" '$2 == "disk" && $1 != root { print $1; exit }')

die() { echo "filesystems-and-mounts: $*"; exit 1; }
property() { systemctl show -p "$2" --value "$1"; }
at_place() { findmnt -no SOURCE --mountpoint $place | tail -n 1; }

# Is this an ext4 filesystem on the second disk, in a partition or in a volume?
suits() {
  [[ -b $1 && $(lsblk -dno TYPE "$1") != disk && $(blkid -p -s TYPE -o value "$1") == ext4 ]] &&
    lsblk -nslo PATH "$1" | grep -qx "$disk"
}

# The filesystem for the archive: what is mounted there now, what fstab names, or what is called so. Or the only thing that
# somebody has made on the disk, if nobody uses it for something else.
find_it() {
  local dev
  for dev in $(at_place) $(findmnt --fstab --evaluate -no SOURCE $place 2>/dev/null) /dev/data/archive \
    $(blkid -c /dev/null -o device -t LABEL=archive) $(blkid -c /dev/null -o device -t PARTLABEL=archive); do
    suits "$dev" && readlink -f "$dev" && return
  done
  dev=$(lsblk -nlo PATH,TYPE "$disk" | awk '$2 != "disk" { print $1 }')
  [[ $dev != *$'\n'* ]] && suits "$dev" && ! findmnt "$dev" > /dev/null && echo "$dev"
}

# Without one: a partition that nobody has written to, or a new one of 128 MB in room that nobody has.
make_it() {
  local dev part=
  local -a before=($(lsblk -nlo PATH,TYPE "$disk" | awk '$2 == "part" { print $1 }'))
  for dev in "${before[@]}"; do
    [[ -z $part && -z $(wipefs -n "$dev") && $(blockdev --getsize64 "$dev") -ge 67108864 ]] && part=$dev
  done
  if [[ -z $part ]]; then
    case $(wipefs -nO TYPE --noheadings "$disk" | sort -u | grep -vx PMBR) in
    "") echo 'size=128M, name=archive' | sfdisk -q --label gpt "$disk" ;;
    gpt) echo 'size=128M, name=archive' | sfdisk -q --append --no-reread --force "$disk" && partx -u "$disk" ;;
    dos) echo 'size=128M' | sfdisk -q --append --no-reread --force "$disk" && partx -u "$disk" ;;
    *) false ;;
    esac > /dev/null 2>&1 || die "$disk has no room for a partition of 128 MB, or no table of partitions."
    udevadm settle
    part=$(lsblk -nlo PATH,TYPE "$disk" | awk '$2 == "part" { print $1 }' | grep -vxF "$(printf '%s\n' "${before[@]}")")
  fi
  [[ -b $part && -z $(wipefs -n "$part") ]] || die "the partition ${part:-for the archive} holds something else."
  mkfs.ext4 -q -L archive "$part" 2> /dev/null
  echo "$part"
}

# A line for the directory that finds this filesystem, by a name that stays, and that the start does not wait for.
in_fstab() {
  local source type options line
  line=$(awk -v place=$place '!/^[ \t]*#/ { at = $2; sub(/\/+$/, "", at); if (at == place) print }' /etc/fstab)
  [[ -n $line && $(wc -l <<< "$line") == 1 ]] || return 1
  read -r source _ type options _ <<< "$line"
  [[ $source != /dev/@(sd|vd|hd|nvme|dm-)* && $type == @(ext4|auto) && ,$options, == *,nofail,* && ,$options, != *,noauto,* ]] &&
    [[ $(findmnt --fstab --evaluate -no SOURCE $place) -ef $1 ]] && ! findmnt --verify 2>&1 | grep -qE '\[E\]|parse error at'
}

theirs() {
  cat <<'JOB'
#!/bin/bash
# Nightly backup of the station: readings and settings.
# Keeps the seven newest. A failed night deletes nothing.
set -u
cd /var/backups/station || exit 1

die() { logger -t station-backup -p err "failed: $*"; exit 1; }

file=station-$(date +%F).tar.gz
tmp=$(mktemp part.XXXXXX) || die "no temporary file"
trap 'rm -f -- "$tmp"' EXIT

# 1 means that a file changed while tar read it: the collector.
tar -czf "$tmp" -C / var/lib/station etc/station srv/archive
status=$?
((status <= 1)) || die "tar ended with $status"
gzip -t "$tmp" || die "the archive is damaged"
mv -- "$tmp" "$file" || die "no name for the archive"

ls station-*.tar.gz | head -n -7 | xargs -r rm --
logger -t station-backup "finished: $file, $(stat -c %s "$file") bytes"
JOB
}

# Does the job put the files of /srv/archive into a backup, and not only the links to them? Ask one that is not ours, on a
# copy of gull in memory that is gone afterwards.
takes_it() {
  local module code
  cmp -s $job <(theirs) && return 0
  # One that names neither the directory nor an option to follow links cannot do it.
  [[ -x $job ]] && grep -qE '^[^#]*(srv|--dereference|[[:space:]]-?[a-zA-Z]*h)' $job && bash -n $job 2> /dev/null || return 1
  module=$(lsmod | grep -c '^overlay ')
  unshare --mount --pid --fork --kill-child bash -s <<'COPY' > /dev/null 2>&1
    lab=/mnt gull=/mnt/gull store=/mnt/gull/var/backups/station readings=/mnt/gull/var/lib/station/readings
    mount -t tmpfs -o size=100M tmpfs $lab && mkdir $lab/{changes,work,gull} &&
      mount -t overlay -o lowerdir=/,upperdir=$lab/changes,workdir=$lab/work overlay $gull &&
      mount --rbind /dev $gull/dev && mount -t proc proc $gull/proc && mount -t tmpfs tmpfs $gull/run &&
      mount -t tmpfs tmpfs $gull/tmp && mkdir -m 1777 $gull/run/lock && mount -t tmpfs tmpfs $gull/srv/archive || exit 1
    find $readings -type f -not -name "$(date +%F).csv" -delete
    rm -f $store/* $gull/usr/bin/{logger,sleep}
    cp /bin/true $gull/usr/bin/logger && cp /bin/true $gull/usr/bin/sleep
    head -c 3000 /dev/urandom > $gull/srv/archive/2026-10.csv.gz
    ln -sf /srv/archive/2026-10.csv.gz $readings/2026-10.csv.gz
    timeout -k 1 10 chroot $gull env -i PATH=/usr/bin:/bin HOME=/root LOGNAME=root SHELL=/bin/sh \
      /usr/local/sbin/station-backup < /dev/null
    tar -tvzf $store/*"$(date +%F)"* | grep -q '^-.* 3000 .*/2026-10.csv.gz$'
COPY
  code=$?
  ((module)) || modprobe -r overlay 2> /dev/null
  return $code
}

[[ -b $disk ]] || die "gull has no second disk."
dev=$(find_it) || dev=$(make_it) || { echo "$dev"; exit 1; }

# The directory below the mount belongs to root, so that nobody else writes there while the disk is missing.
if [[ -z $(at_place) ]]; then
  mkdir -p $place && chown root:root $place && chmod 755 $place
fi
if ! in_fstab "$dev"; then
  # A line with one word is no line: somebody has begun it and not come to its end.
  awk -v place=$place '/^[ \t]*(#|$)/ { print; next } { at = $2; sub(/\/+$/, "", at) } NF > 1 && at != place' /etc/fstab > /run/fstab
  echo "UUID=$(blkid -p -s UUID -o value "$dev") $place ext4 defaults,nofail 0 2" >> /run/fstab
  cat /run/fstab > /etc/fstab && rm /run/fstab
fi
if [[ " $(property $service RequiresMountsFor) " != *" $place"[\ /]* ]]; then
  mkdir -p /etc/systemd/system/$service.d
  printf '[Unit]\nRequiresMountsFor=%s\n' $place > /etc/systemd/system/$service.d/disk.conf
fi

# systemd has a unit from the line in fstab. When it reads its files again, one of its helpers writes to the console, which is
# the learner's terminal: keep that quiet meanwhile.
# A mount made by hand has a unit too, but one without a file.
if [[ -z $(property srv-archive.mount FragmentPath) ||
  $(systemctl show -p NeedDaemonReload srv-archive.mount $service) == *=yes* ]]; then
  read -r level _ < /proc/sys/kernel/printk
  echo 1 > /proc/sys/kernel/printk
  systemctl daemon-reload
  echo "$level" > /proc/sys/kernel/printk
fi

[[ -n $(at_place) ]] || mount $place
[[ $(at_place) -ef $dev ]] || die "$place is $(at_place), and not $dev."
as station test -w $place || chown station:station $place

# Copy, compare, and only then a link in the old place. A copy that is the beginning of its file is from before the last run
# of the archive job, and is made again. Two files that differ in any other way stay as they are.
cd "$READINGS" || exit 1
for name in $({ ls; ls $place; } | grep -xE '[0-9]{4}-[0-9]{2}\.csv\.gz' | sort -u); do
  new=$place/$name
  if [[ -f $name && ! $name -ef $new ]]; then
    if [[ ! -e $new || $(cmp "$name" "$new" 2>&1) == *"EOF on $new"* ]]; then
      cp -a "$(readlink -f "$name")" "$new"
    fi
    cmp -s "$name" "$new" || die "$name in $READINGS and in $place are not the same."
  fi
  [[ -e $new ]] || continue
  [[ -L $name && $name -ef $new ]] || ln -sfn "$new" "$name"
done
as station find $place -maxdepth 1 -name '????-??.csv.gz' ! -writable -print0 | xargs -0r chown station:station
# This month's archive comes only when its first day is a month old. The job makes it through this link.
name=$(date +%Y-%m).csv.gz
[[ -e $name || -L $name ]] || ln -s $place/"$name" "$name"

if ! takes_it; then
  # One path more for tar, written as the one before it: with or without a slash, in quotes or not.
  sed -i -E '/^[^#[]*var\/lib\/station.*etc\/station/ s~(["'\'']?)(/?)(etc/station/?)\1([[:space:];)"'\'']|$)~\1\2\3\1 \1\2srv/archive\1\4~' $job
  if ! takes_it; then
    rm -f $job
    theirs > $job && chmod 755 $job
  fi
fi

# Is it as it should be?
in_fstab "$dev" && [[ $(at_place) -ef $dev && $(property $service RequiresMountsFor) == *$place* &&
  -L $name && -z $(find "$READINGS" -type f -name '????-??.csv.gz') ]] && as station test -w $place && takes_it
