place=/srv/archive
sums=/var/lib/course/archives
job=/usr/local/sbin/station-backup
service=station-archive.service

# "a", "a and b", "a, b and 3 more"
some() {
  local shown=("${@:1:2}") more=$(($# - 2))
  if ((more > 0)); then
    printf '`%s`, `%s` and %d more' "${shown[@]}" $more
  elif (($# == 2)); then
    printf '`%s` and `%s`' "$@"
  else
    printf '`%s`' "$@"
  fi
}

# One property of a unit, as systemd has it in memory.
property() { systemctl show -p "$2" --value "$1"; }

# The disk that does not hold /. Its letter may be another one after a restart.
second_disk() {
  lsblk -dnro PATH,TYPE | awk -v root="$(findmnt -no SOURCE /)" '$2 == "disk" && $1 != root { print $1; exit }'
}

# Run commands on a copy of gull's list of mounts. What is mounted or unmounted there, nobody else sees, and it is gone
# when they end.
apart() {
  unshare --mount bash -c '[[ ! -d /run/mount ]] || mount -t tmpfs tmpfs /run/mount; eval "$1"' - "$1" 2>&1
}

check_archive() {
  local disk source type options line value name path size sum below unit
  local -a names=() gone=() dangling=() here=() changed=() closed=()
  disk=$(second_disk)

  stage "A filesystem of the second disk is at \`/srv/archive\`"
  source=$(findmnt -no SOURCE --mountpoint $place | tail -n 1)
  if [[ -z $source ]]; then
    value=$(lsblk -nlo PATH,TYPE "$disk" | awk '$2 != "disk" { print $1 }')
    [[ -n $value ]] || fail "Nothing is mounted at \`$place\`. The second disk, \`$disk\`, has no partition yet."
    for path in $value; do
      [[ $(blkid -p -s USAGE -o value "$path") != filesystem ]] || source=$path
    done
    [[ -n $source ]] || fail "Nothing is mounted at \`$place\`. \`$(head -n 1 <<< "$value")\` is a partition, and there is no filesystem on it."
    [[ -d $place ]] || fail "\`$source\` has a filesystem, but there is no directory \`$place\`."
    value=$(findmnt -no TARGET --source "$source" | head -n 1)
    fail "Nothing is mounted at \`$place\`. \`$source\` has a filesystem, and $([[ -n $value ]] && echo "it is at \`$value\`" || echo "no directory leads to it")."
  fi
  lsblk -nslo PATH "$source" 2>/dev/null | grep -qx "$disk" ||
    fail "What is mounted at \`$place\` is \`$source\`, and that is not on the second disk, \`$disk\`."
  [[ $(lsblk -dno TYPE "$source") != disk ]] ||
    fail "The filesystem at \`$place\` takes the whole disk \`$source\`. Without a partition there is no room for another one beside it."
  read -r type options < <(findmnt -no FSTYPE,OPTIONS --mountpoint $place | tail -n 1)
  [[ $type == ext4 ]] || fail "The filesystem at \`$place\` is of the type \`$type\`, not ext4."
  [[ ,$options, != *,ro,* ]] || fail "\`$source\` is mounted read-only at \`$place\`. Nothing can be stored there."

  stage "\`/etc/fstab\` brings it back"
  line=$(awk -v place=$place '!/^[ \t]*#/ { at = $2; sub(/\/+$/, "", at); if (at == place) print }' /etc/fstab)
  if [[ -z $line ]]; then
    value=$(awk '!/^[ \t]*#/ && NF && $2 != "/" { print }' /etc/fstab | tail -n 1)
    fail "\`$source\` is at \`$place\` now, and \`/etc/fstab\` has no line for that directory. After the next start of gull, the directory is empty.${value:+ The last line of the file is \`$value\`.}"
  fi
  (($(wc -l <<< "$line") == 1)) || fail "\`/etc/fstab\` has $(wc -l <<< "$line") lines for \`$place\`."
  read -r value _ type options _ <<< "$line"
  [[ $value != /dev/@(sd|vd|hd|nvme|dm-)* ]] ||
    fail "\`/etc/fstab\` calls the filesystem \`$value\`. The kernel gives that name to whichever disk answers second, and at another start that may be the other one."
  if [[ ,$options, == *,noauto,* && ,$options, != *,x-systemd.automount,* ]]; then
    fail "The line in \`/etc/fstab\` has the option \`noauto\`. When gull starts, nothing mounts it."
  elif [[ ,$options, != *,nofail,* && ,$options, != *,noauto,* ]]; then
    fail "The line in \`/etc/fstab\` has the options \`${options:-none}\`, without \`nofail\`. If the disk is missing one day, gull waits for it for 90 seconds, then stops in emergency mode, and nobody can log in."
  fi
  path=$(findmnt --fstab --evaluate -no SOURCE $place | head -n 1)
  [[ -e $path ]] ||
    fail "\`/etc/fstab\` names \`$value\`, and gull has no such filesystem. Because of \`nofail\`, \`mount\` does not say so. What is at \`$place\` now has the UUID \`$(blkid -s UUID -o value "$source")\`."
  [[ $path -ef $source ]] || fail "\`/etc/fstab\` names \`$value\`, which is \`$path\`. At \`$place\` now is \`$source\`."
  value=$(findmnt --verify 2>&1 | grep -m 1 -E '\[E\]|parse error at')
  [[ -z $value ]] || fail "\`findmnt --verify\` finds a fault in \`/etc/fstab\`: \`$(sed 's/^ *//' <<< "$value")\`"
  unit=$(systemd-escape --path --suffix=mount $place)
  # A mount made by hand has a unit too, but one without a file.
  [[ -n $(property "$unit" FragmentPath) && $(property "$unit" NeedDaemonReload) == no ]] ||
    fail "\`/etc/fstab\` has changed since systemd read it. The unit \`$unit\` does not yet have what your line says."
  # Unmounted and mounted again by its name alone, where nobody else sees it.
  value=$(apart "umount $place && mount $place && findmnt -no SOURCE --mountpoint $place")
  [[ $value == "$source" ]] ||
    fail "The check has mounted \`$place\` by its line in \`/etc/fstab\`, on a list of mounts of its own. It got: \`$(sed 's/^ *//' <<< "${value:-nothing}" | head -n 1)\`"

  stage "The archives are on it, whole, and under their old names"
  if [[ -s $sums ]]; then
    names=($(cut -d ' ' -f 3 $sums))
  else
    names=($(cd "$READINGS" && ls | grep -xE '[0-9]{4}-[0-9]{2}\.csv\.gz'))
  fi
  for name in "${names[@]}"; do
    path=$READINGS/$name
    if [[ -e $path ]]; then
      [[ $(stat -Lc %d "$path") == "$(stat -c %d $place)" ]] || here+=("$name")
    # A link for a month that has no archive yet leads nowhere, and that is as it should be.
    elif [[ -s $sums || ! -L $path ]]; then
      [[ -L $path ]] && dangling+=("$name") || gone+=("$name")
    fi
  done
  if ((${#gone[@]})); then
    value="There is no $(some "${gone[@]}") in \`$READINGS\` any more."
    [[ ! -e $place/${gone[0]} ]] || value+=" The files are on the new disk, but the archive job, and everybody who reads them, looks for them under the old names."
    fail "$value"
  fi
  ((${#dangling[@]} == 0)) ||
    fail "$(some "${dangling[@]}") in \`$READINGS\`: a link to \`$(readlink "$READINGS/${dangling[0]}")\`, and there is no such file."
  if ((${#here[@]})); then
    value="$(some "${here[@]}") in \`$READINGS\` $( ((${#here[@]} == 1)) && echo is || echo are) still on the root disk."
    [[ ! -e $place/${here[0]} ]] || value+=" There is a copy on the new disk, so both take up room, and tonight the archive job goes on with the old one."
    fail "$value"
  fi
  # gzip data can only have been added at the end since the lesson was opened.
  while read -r sum size name; do
    [[ $(head -c "$size" "$READINGS/$name" | cksum) == "$sum $size" ]] || changed+=("$name")
  done < <(cat $sums 2>/dev/null)
  ((${#changed[@]} == 0)) ||
    fail "$(some "${changed[@]}"): what is on the new disk is not what the archive was when you opened this lesson. It has $(stat -Lc %s "$READINGS/${changed[0]}") bytes, and had $(awk -v name="${changed[0]}" '$3 == name { print $2 }' $sums)."

  stage "The archive job can go on with them"
  if ! as station test -w $place; then
    below=$(apart "umount $place; stat -c %U $place")
    value="The top directory of the new filesystem belongs to \`$(owner $place)\`, and \`station\` cannot make a file in it."
    [[ $below != station ]] || value+=" The directory that belongs to \`station\` is the one under the mount."
    fail "$value"
  fi
  closed=($(as station find -L "$READINGS" -maxdepth 1 -type f -name '????-??.csv.gz' ! -writable -printf '%f\n' | sort))
  ((${#closed[@]} == 0)) ||
    fail "$(some "${closed[@]}") on the new disk: $( ((${#closed[@]} == 1)) && echo "the file belongs" || echo "the files belong") to \`$(stat -Lc %U:%G "$READINGS/${closed[0]}")\`. The archive job runs as \`station\` and can add nothing to them."
  name=$(date +%Y-%m).csv.gz
  path=$(readlink -m "$READINGS/$name")
  [[ $path == $place/* ]] ||
    fail "This month's archive does not exist yet. The job is going to make it as \`$READINGS/$name\`, and nothing under that name leads to the new disk. It will be on the root disk."
  [[ $(property $service LoadState) == loaded ]] || fail "systemd knows no \`$service\` that it can use."
  [[ $(property $service NeedDaemonReload) == no ]] ||
    fail "The files of \`$service\` have changed on disk since systemd read them. It still works from the older version."
  if ! timeout 20 systemctl start $service 2>/dev/null; then
    systemctl stop $service
    fail "The check started \`$service\`, and it ended with \`$(property $service Result)\`. The journal has: \`$(journalctl -q -u $service -n 1 -o cat)\`"
  fi
  wait_for 4 curl -fsS -m 2 http://127.0.0.1:8080/latest || fail "The API gives no reading any more: \`/latest\` on port 8080 fails."

  stage "Without the disk it does not start"
  # Either of these keeps the job from starting without the disk.
  value=$(systemctl show -p RequiresMountsFor -p Requires -p BindsTo -p Conditions -p Asserts $service)
  [[ $value =~ RequiresMountsFor=([^$'\n']*\ )?$place(/|\ |$|$'\n') || $value =~ (Requires|BindsTo)=[^$'\n']*$unit || $value =~ PathIsMountPoint=$place ]] ||
    fail "Nothing in \`$service\` says that it needs \`$place\`. If the disk is missing, systemd starts the job all the same."

  try_backup
  below=$(apart "umount $place; ls -A $place")
  [[ -z $below ]] || note "Under the mount, in the directory itself, lies \`$(head -n 1 <<< "$below")\`. It takes up room on the root disk, and nobody sees it."
}

# Run the backup job on a copy of gull that is gone afterwards, as the check of lesson 10.1 does: a layer in memory lies over the
# real disk and takes everything that is written or deleted.
try_backup() {
  local module
  stage "A backup holds the archives, and not links to them"
  [[ -x $job ]] || fail "\`$job\` is not there, or nobody can run it."
  declare -fx stage fail note some on_a_copy
  export place job today=$(today)
  module=$(lsmod | grep -c '^overlay ')
  unshare --mount --pid --fork --kill-child bash -c on_a_copy ||
    fail "The check has lost its copy of gull before it was done. Your backups are as they were."
  # The copy goes with the last of its processes. Put the kernel's part of it away too, if nobody else had it.
  ((module)) || modprobe -r overlay 2>/dev/null
  true
}

on_a_copy() {
  local lab=/mnt gull=/mnt/gull store=/var/backups/station new link target code line n=0
  local -a missing=()

  mount -t tmpfs -o size=100M tmpfs $lab && mkdir $lab/{changes,work,gull} &&
    mount -t overlay -o lowerdir=/,upperdir=$lab/changes,workdir=$lab/work overlay $gull &&
    mount --rbind /dev $gull/dev && mount --rbind /sys $gull/sys && mount -t proc proc $gull/proc &&
    mount -t tmpfs tmpfs $gull/run && mount -t tmpfs tmpfs $gull/tmp && mkdir -m 1777 $gull/run/lock &&
    mount -t tmpfs tmpfs $gull$place ||
    fail "The check could not set up its copy of gull."
  # Little to pack, so that it is quick: today's readings, and archives of 3 kB each, where the links lead.
  find $gull/var/lib/station/readings -type f -not -name "$today.csv" -delete
  for link in $gull/var/lib/station/readings/*.csv.gz; do
    target=$(readlink -m "/${link#$gull/}")
    [[ $target == $place/* && -e $target ]] || continue
    mkdir -p "$gull${target%/*}" && head -c 3000 /dev/urandom > "$gull$target"
  done
  rm -f $gull$store/* $gull/usr/bin/{logger,sleep}
  printf '#!/bin/bash\necho "${@: -1}" >> /run/said\n' > $gull/usr/bin/logger
  printf '#!/bin/sh\n' > $gull/usr/bin/sleep
  chmod 755 $gull/usr/bin/{logger,sleep}

  timeout -k 1 10 chroot $gull env -i PATH=/usr/bin:/bin HOME=/root LOGNAME=root SHELL=/bin/sh $job > $lab/output 2>&1 < /dev/null
  code=$?
  line=$(cat $lab/output $gull/run/said 2>/dev/null | grep -v 'Removing leading' | tail -n 1)
  line=${line:+ Its last words: \`$line\`}
  new=$(ls $gull$store/*"$today"* 2>/dev/null | head -n 1)
  [[ -s $new ]] || fail "The check ran the job on a copy of gull. It ended with status $code and made no backup.$line"
  tar -tvzf "$new" > $lab/list 2>/dev/null ||
    fail "The check ran the job on a copy of gull. It ended with status $code, and \`tar\` cannot read its backup to the end.$line"
  for target in $(cd $gull$place && find . -name '*.csv.gz'); do
    n=$((n + 1))
    grep -qE "^-.* 3000 .*/${target##*/}\$" $lab/list || missing+=("${target##*/}")
  done
  if ((${#missing[@]})); then
    line=$(grep -m 1 "^l.*/${missing[0]} -> " $lab/list | sed 's|.*/\([^/]* -> .*\)|\1|')
    [[ -n $line ]] || fail "The check ran the job on a copy of gull. Its backup has no $(some "${missing[@]}")."
    fail "The check ran the job on a copy of gull. $( ((${#missing[@]} == n)) && echo "All $n" || echo "${#missing[@]} of the $n") monthly archives are in its backup only as links, such as \`$line\`. A link is a path of a few letters, without one reading."
  fi
  note "On a copy of gull, the job made a backup with all $n monthly archives in it."
}
