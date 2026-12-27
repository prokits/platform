# The check takes one half away while /srv/pair is in use, reads the files from the other, and gives the first one back. A
# process of its own does the last part: it waits until the check lets go of a pipe, and that also happens when the check
# is stopped halfway.
place=/srv/pair

second_disk() {
  lsblk -dnro PATH,TYPE | awk -v root="$(findmnt -no SOURCE /)" '$2 == "disk" && $1 != root { print $1; exit }'
}

# The arrays that there are, as /dev/md0.
arrays() { awk '/^md/ { print "/dev/" $1 }' /proc/mdstat; }

# What md says about the array: "level", "degraded", "sync_action".
about() { cat "/sys/block/${1##*/}/md/$2" 2>/dev/null; }

# Its members, each with its state: "sdb3 in_sync".
members() {
  local path
  for path in "/sys/block/${1##*/}"/md/dev-*; do
    echo "${path##*/dev-} $(cat "$path/state" 2>/dev/null)"
  done
}

in_state() { members "$1" | awk -v state="$2" '$2 ~ state { print $1 }'; }

# How far md is with a copy: "43 %".
progress() { grep -A 3 "^${1##*/} " /proc/mdstat | sed -nE 's/.*(recovery|resync) *= *([0-9]+)\..*/\2 %/p'; }

# Which of these daily files are not the same in /srv/pair? Read from the disk, and not from memory.
different() {
  local name
  sync -f $place
  for name in "$@"; do
    # Reads nothing, and has the kernel forget what it has of the file in memory.
    dd if="$place/$name" iflag=nocache count=0 status=none
    cmp -s "$READINGS/$name" "$place/$name" || echo "$name"
  done
}

# Waits for the end of its input. Then the half goes back into the array, as fast as the disk can.
put_back() {
  exec setsid bash -c '
    cat > /dev/null
    limit=/sys/block/${0##*/}/md/sync_speed_max
    echo 200000 > "$limit"
    mdadm --remove "$0" "$1"
    # Without a bitmap mdadm wants the notes of the old membership gone first.
    mdadm --add "$0" "$1" || { mdadm --zero-superblock "$1" && mdadm --add "$0" "$1"; }
    for ((i = 0; i < 300 && $(cat "${limit%/*}/degraded") > 0; i++)); do sleep 0.2; done
    echo system > "$limit"' "$1" "$2" > /dev/null 2>&1
}

check_pair() {
  local disk array source value line name uuid half other hold options path unit
  local -a days=() bad=() here=()
  disk=$(second_disk)

  stage "A mirror is mounted at \`$place\`"
  array=$(findmnt -nvo SOURCE --mountpoint $place | tail -n 1)
  if [[ -z $array ]]; then
    value=$(arrays | head -n 1)
    [[ -n $value ]] || fail "Nothing is mounted at \`$place\`, and gull has no array."
    name=$(awk -v place=$place '!/^[ \t]*#/ && $2 == place { print $1 }' /etc/fstab | tail -n 1)
    [[ $name != /dev/* || -e $name ]] ||
      fail "Nothing is mounted at \`$place\`. \`/etc/fstab\` has \`$name\` for it, and there is no such device. The array is called \`$value\` now."
    [[ -n $(blkid -p -s TYPE -o value "$value") ]] || fail "Nothing is mounted at \`$place\`. The array \`$value\` has no filesystem yet."
    fail "Nothing is mounted at \`$place\`. The array \`$value\` has a filesystem, and no directory leads to it."
  fi
  [[ -d /sys/block/${array##*/}/md ]] || fail "\`$array\` is mounted at \`$place\`, and that is no array."
  value=$(about "$array" level)
  [[ $value != raid0 ]] ||
    fail "\`$array\` is a RAID 0. Each of its members has other pieces of the files, and none is there twice. When one dies, all of it is lost."
  [[ $value == raid1 ]] || fail "\`$array\` is of the level \`$value\`, and not a RAID 1."
  value=$(lsblk -nslo PATH,TYPE "$array" | awk -v disk="$disk" '$2 == "disk" && $1 != disk { print $1; exit }')
  [[ -z $value ]] || fail "\`$array\` has a member on \`$value\`. The practice disk is \`$disk\`."

  stage "Both halves are in it"
  value=$(about "$array" raid_disks)
  if ((value < 2)); then
    other=$(in_state "$array" spare | head -n 1)
    fail "\`$array\` was made for $value disk.${other:+ \`$other\` is in it as a spare. It has no copy, and gets one only when the other half fails.}"
  fi
  if (($(about "$array" degraded) > 0)); then
    value=$(progress "$array")
    [[ -z $value ]] || fail "md is still copying onto \`$(in_state "$array" spare | head -n 1)\`. It has done $value."
    value=$(in_state "$array" faulty | head -n 1)
    [[ -z $value ]] || fail "\`$value\` is still in \`$array\`, marked as failed. The files are on one half only."
    fail "\`$array\` has one half: \`$(in_state "$array" in_sync | head -n 1)\`. The place of the other one is empty."
  fi
  value=$(progress "$array")
  [[ -z $value ]] || fail "md is still making the two halves of the new array equal. It has done $value."

  stage "One of them has come in for a half that failed"
  # A device that comes in as a new one gets a number after those from the beginning: "sdb4[2]". For one that has come
  # back, there is the kernel's word in the journal, from after the array was made.
  value=$(grep "^${array##*/} " /proc/mdstat | grep -oE '\[[0-9]+\]' | tr -d '[]' | sort -n | tail -n 1)
  if ((value < $(about "$array" raid_disks))); then
    value=$(mdadm --detail "$array" | sed -n 's/^ *Creation Time : //p')
    journalctl -q _TRANSPORT=kernel --since "@$(date -d "$value" +%s)" -g 'Disk failure on' -n 1 -o cat 2>/dev/null | grep -q . ||
      fail "\`$array\` was made at $(date -d "$value" +%H:%M:%S), and both halves are those from the beginning. None has failed since."
  fi

  stage "\`/etc/fstab\` brings it back, under whatever name"
  line=$(awk -v place=$place '!/^[ \t]*#/ { at = $2; sub(/\/+$/, "", at); if (at == place) print }' /etc/fstab)
  [[ -n $line ]] || fail "\`/etc/fstab\` has no line for \`$place\`. After the next start of gull, the directory is empty."
  (($(wc -l <<< "$line") == 1)) || fail "\`/etc/fstab\` has $(wc -l <<< "$line") lines for \`$place\`."
  read -r source _ value options _ <<< "$line"
  [[ $source != /dev/@(md|sd|vd|hd|nvme|dm-)* ]] ||
    fail "\`/etc/fstab\` calls the filesystem \`$source\`. That is a name for as long as gull runs. After a start the array can have another one."
  [[ ,$options, == *,nofail,* ]] ||
    fail "The line in \`/etc/fstab\` has the options \`${options:-none}\`, without \`nofail\`. If the array is missing one day, gull stops in emergency mode, and nobody can log in."
  [[ ,$options, != *,noauto,* ]] || fail "The line in \`/etc/fstab\` has the option \`noauto\`. When gull starts, nothing mounts it."
  path=$(findmnt --fstab --evaluate -no SOURCE $place | head -n 1)
  [[ -e $path ]] ||
    fail "\`/etc/fstab\` names \`$source\`, and gull has no such filesystem. What is at \`$place\` now has the UUID \`$(blkid -p -s UUID -o value "$array")\`."
  [[ $path -ef $array ]] || fail "\`/etc/fstab\` names \`$source\`, which is \`$path\`. At \`$place\` now is \`$array\`."
  value=$(findmnt --verify 2>&1 | grep -m 1 -E '\[E\]|parse error at')
  [[ -z $value ]] || fail "\`findmnt --verify\` finds a fault in \`/etc/fstab\`: \`$(sed 's/^ *//' <<< "$value")\`"

  stage "\`mdadm.conf\` knows the array"
  uuid=$(mdadm --detail --export "$array" | sed -n 's/^MD_UUID=//p')
  name=$(mdadm --detail --export "$array" | sed -n 's/^MD_NAME=//p')
  line=$(cat /etc/mdadm/mdadm.conf /etc/mdadm/mdadm.conf.d/*.conf 2>/dev/null | grep -iE '^[[:space:]]*array[[:space:]]')
  [[ -n $line ]] || fail "\`/etc/mdadm/mdadm.conf\` has no line for an array."
  # mdadm takes a UUID with any marks between its digits, and it takes a name.
  if ! grep -oiE 'uuid=[^[:space:]]+' <<< "$line" | cut -d = -f 2 | tr -cd '[:xdigit:]\n' | grep -qix "${uuid//:/}" &&
    ! grep -qiE "[[:space:]]name=${name//./\\.}([[:space:]]|$)" <<< "$line"; then
    value=$(grep -oiE 'uuid=[^[:space:]]+' <<< "$line" | tail -n 1 | cut -d = -f 2)
    [[ -n $value ]] || fail "\`/etc/mdadm/mdadm.conf\` has a line for an array, and it has neither the UUID nor the name of \`$array\`."
    fail "\`/etc/mdadm/mdadm.conf\` has an array with the UUID \`$value\`. \`$array\` has \`$uuid\`."
  fi

  stage "The daily readings are on it"
  days=($(cd "$READINGS" && find . -maxdepth 1 -type f -name '20??-??-??.csv' ! -name "$(today).csv" -printf '%P\n' | sort))
  for name in "${days[@]}"; do
    [[ ! -f $place/$name ]] || here+=("$name")
  done
  ((${#here[@]})) || fail "There are no daily files in \`$place\`."
  ((2 * ${#here[@]} >= ${#days[@]})) || fail "The station has ${#days[@]} daily files, today's not counted. ${#here[@]} of them are in \`$place\`."
  bad=($(different "${here[@]}"))
  ((${#bad[@]} == 0)) ||
    fail "\`${bad[0]}\` in \`$place\` is not the station's file$( ((${#bad[@]} == 1)) || echo ", and ${#bad[@]} of the ${#here[@]} are not"). $(cmp "$READINGS/${bad[0]}" "$place/${bad[0]}" 2>&1 | sed -E 's/.*(differ: .*|EOF on .*)/`cmp`: `\1`./')"

  stage "Without one half, every reading is still there"
  # The half that has been in it for longest. What the other one has, md has copied.
  half=$(grep "^${array##*/} " /proc/mdstat | grep -oE '[a-z0-9]+\[[0-9]+\]' | sort -t '[' -k 2n | head -n 1)
  half=/dev/${half%[*}
  exec {hold}> >(put_back "$array" "$half")
  mdadm --fail "$array" "$half" > /dev/null 2>&1
  value=$(in_state "$array" in_sync | paste -sd ' ')
  bad=($(different "${here[@]}"))
  exec {hold}>&-
  [[ $value != *"${half#/dev/}"* ]] || fail "The check could not take \`$half\` out of \`$array\`."
  ((${#bad[@]} == 0)) ||
    fail "The check has failed \`$half\`. Read from \`/dev/$value\` alone, \`${bad[0]}\` is not the station's file. The two halves do not hold the same."

  stage "The half is back"
  value=0
  until [[ $(members "$array" | grep -c ' in_sync$') == $(about "$array" raid_disks) && $(about "$array" sync_action) == idle ]]; do
    ((value++ < 60)) || fail "The check has put \`$half\` back, and md is not done with it. $(progress "$array")"
    sleep 0.2
  done

  # Not needed for anything above, and good to know before the next start.
  path=/boot/initrd.img-$(uname -r)
  [[ ! /etc/mdadm/mdadm.conf -nt $path ]] ||
    note "\`$path\` was made before the last change to \`mdadm.conf\`. The next start does not know your line yet."
}
