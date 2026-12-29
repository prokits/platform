# The check removes one half while /srv/pair is in use, reads the files from the other half, and then adds the first one again.
# A separate process does the last part. It waits until the check closes a pipe, and this also happens if the check is stopped
# before it has finished.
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
    [[ -n $value ]] ||
      fail "No filesystem is mounted at \`$place\`, and there is no RAID array on gull. Create the array as in the second step of this lesson. If you had created it already, you have probably reloaded the page: then the second disk is empty again, and you have to start with the partitions."
    name=$(awk -v place=$place '!/^[ \t]*#/ && $2 == place { print $1 }' /etc/fstab | tail -n 1)
    [[ $name != /dev/* || -e $name ]] ||
      fail "No filesystem is mounted at \`$place\`. The line in \`/etc/fstab\` contains \`$name\`, but there is no device with this name. The array is called \`$value\` now. Use the UUID of the filesystem in place of the name."
    [[ -n $(blkid -p -s TYPE -o value "$value") ]] ||
      fail "No filesystem is mounted at \`$place\`. There is an array \`$value\`, but it has no filesystem yet. Create one with \`sudo mkfs.ext4 -L pair $value\`."
    fail "No filesystem is mounted at \`$place\`. The array \`$value\` has a filesystem, but it is not mounted there. Mount it with \`sudo mount $value $place\`."
  fi
  [[ -d /sys/block/${array##*/}/md ]] ||
    fail "The filesystem that is mounted at \`$place\` is \`$array\`, and this is not a RAID array. Unmount it, and mount the array there."
  value=$(about "$array" level)
  [[ $value != raid0 ]] ||
    fail "\`$array\` is a RAID 0, but it should be a RAID 1. In a RAID 0, every block is stored only once, so all files are lost if one disk fails. Unmount it, stop it with \`sudo mdadm --stop $array\`, and create it again with \`--level=1\`."
  [[ $value == raid1 ]] || fail "\`$array\` has the RAID level \`$value\`, but it should be a mirror, which is \`raid1\`."
  value=$(lsblk -nslo PATH,TYPE "$array" | awk -v disk="$disk" '$2 == "disk" && $1 != disk { print $1; exit }')
  [[ -z $value ]] || fail "\`$array\` uses a part of the disk \`$value\`. For this lesson, both halves should be on the second disk, \`$disk\`."

  stage "Both halves of the mirror are working"
  value=$(about "$array" raid_disks)
  if ((value < 2)); then
    other=$(in_state "$array" spare | head -n 1)
    fail "\`$array\` was created for only $value disk, but a mirror needs two.${other:+ \`$other\` belongs to the array only as a spare, so it does not contain a copy yet.} \`sudo mdadm --grow $array --raid-devices=2\` changes the number."
  fi
  if (($(about "$array" degraded) > 0)); then
    value=$(progress "$array")
    [[ -z $value ]] || fail "The kernel is still copying the data to \`$(in_state "$array" spare | head -n 1)\`. It has finished $value. Wait until \`cat /proc/mdstat\` shows \`[UU]\`, and then try the check again."
    value=$(in_state "$array" faulty | head -n 1)
    [[ -z $value ]] || fail "\`$value\` has failed, and it still belongs to \`$array\`. At the moment, the files are stored on one half only. Remove \`$value\` with \`--remove\`, delete its old information with \`--zero-superblock\`, and add it again with \`--add\`."
    fail "\`$array\` has only one half at the moment, \`$(in_state "$array" in_sync | head -n 1)\`. Add the other partition with \`sudo mdadm $array --add\` and its name."
  fi
  value=$(progress "$array")
  [[ -z $value ]] || fail "The kernel is still making the two halves of the new array equal. It has finished $value. Wait a moment, and then try the check again."

  stage "A half has failed and was replaced"
  # A device that comes in as a new one gets a number after those from the beginning: "sdb4[2]". For one that has come
  # back, there is the kernel's word in the journal, from after the array was made.
  value=$(grep "^${array##*/} " /proc/mdstat | grep -oE '\[[0-9]+\]' | tr -d '[]' | sort -n | tail -n 1)
  if ((value < $(about "$array" raid_disks))); then
    value=$(mdadm --detail "$array" | sed -n 's/^ *Creation Time : //p')
    journalctl -q _TRANSPORT=kernel --since "@$(date -d "$value" +%s)" -g 'Disk failure on' -n 1 -o cat 2>/dev/null | grep -q . ||
      fail "You created \`$array\` at $(date -d "$value" +%H:%M:%S), and since then no half has failed. Go back to the step in which \`sdb4\` fails, and replace it as described in the step after that."
  fi

  stage "gull mounts the mirror at every start"
  line=$(awk -v place=$place '!/^[ \t]*#/ { at = $2; sub(/\/+$/, "", at); if (at == place) print }' /etc/fstab)
  [[ -n $line ]] ||
    fail "\`$array\` is mounted at \`$place\` now, but \`/etc/fstab\` has no line for this directory. After the next start of gull, the directory would be empty."
  (($(wc -l <<< "$line") == 1)) || fail "\`/etc/fstab\` has $(wc -l <<< "$line") lines for \`$place\`, but there should be only one. Open the file with \`sudoedit /etc/fstab\`, and delete the others."
  read -r source _ value options _ <<< "$line"
  [[ $source != /dev/@(md|sd|vd|hd|nvme|dm-)* ]] ||
    fail "The line in \`/etc/fstab\` uses the name \`$source\`. After the next start, the array can have a different name, and then the filesystem is not mounted. Use the UUID that \`lsblk -no UUID $array\` prints."
  [[ ,$options, == *,nofail,* ]] ||
    fail "The line in \`/etc/fstab\` has the options \`${options:-none}\`, but \`nofail\` is not one of them. If the array is missing one day, gull stops in the emergency mode, and nobody can log in."
  [[ ,$options, != *,noauto,* ]] || fail "The line in \`/etc/fstab\` contains the option \`noauto\`. With this option, the filesystem is not mounted when gull starts."
  path=$(findmnt --fstab --evaluate -no SOURCE $place | head -n 1)
  if [[ ! -e $path ]]; then
    value=$(mdadm --detail --export "$array" | sed -n 's/^MD_UUID=//p')
    [[ $(tr -cd '[:xdigit:]' <<< "${source#UUID=}") != "${value//:/}" ]] ||
      fail "The line in \`/etc/fstab\` contains the UUID of the array, but it needs the UUID of the filesystem. This is \`$(blkid -p -s UUID -o value "$array")\`."
    fail "The line in \`/etc/fstab\` contains \`$source\`, but there is no such filesystem on gull. The filesystem at \`$place\` has the UUID \`$(blkid -p -s UUID -o value "$array")\`."
  fi
  [[ $path -ef $array ]] || fail "The line in \`/etc/fstab\` contains \`$source\`, which is \`$path\`. But the filesystem that is mounted at \`$place\` now is in \`$array\`."
  value=$(findmnt --verify 2>&1 | grep -m 1 -E '\[E\]|parse error at')
  [[ -z $value ]] || fail "\`findmnt --verify\` finds a mistake in \`/etc/fstab\`: \`$(sed 's/^ *//' <<< "$value")\`"

  stage "The array is in \`mdadm.conf\`"
  uuid=$(mdadm --detail --export "$array" | sed -n 's/^MD_UUID=//p')
  name=$(mdadm --detail --export "$array" | sed -n 's/^MD_NAME=//p')
  line=$(cat /etc/mdadm/mdadm.conf /etc/mdadm/mdadm.conf.d/*.conf 2>/dev/null | grep -iE '^[[:space:]]*array[[:space:]]')
  [[ -n $line ]] ||
    fail "\`/etc/mdadm/mdadm.conf\` has no line for an array. \`sudo mdadm --detail --scan\` prints the right line, and \`sudo tee -a /etc/mdadm/mdadm.conf\` adds it to the file."
  # mdadm takes a UUID with any marks between its digits, and it takes a name.
  if ! grep -oiE 'uuid=[^[:space:]]+' <<< "$line" | cut -d = -f 2 | tr -cd '[:xdigit:]\n' | grep -qix "${uuid//:/}" &&
    ! grep -qiE "[[:space:]]name=${name//./\\.}([[:space:]]|$)" <<< "$line"; then
    value=$(grep -oiE 'uuid=[^[:space:]]+' <<< "$line" | tail -n 1 | cut -d = -f 2)
    [[ -n $value ]] ||
      fail "\`/etc/mdadm/mdadm.conf\` has a line for an array, but this line contains neither the UUID nor the name of \`$array\`. \`sudo mdadm --detail --scan\` prints the right line."
    [[ $value != "$(blkid -p -s UUID -o value "$array")" ]] ||
      fail "The line in \`/etc/mdadm/mdadm.conf\` contains the UUID of the filesystem, but it needs the UUID of the array. This is \`$uuid\`."
    fail "The line in \`/etc/mdadm/mdadm.conf\` contains the UUID \`$value\`, but the array \`$array\` has the UUID \`$uuid\`. If you have created the array again, replace the old line."
  fi

  stage "The daily files are on the mirror"
  days=($(cd "$READINGS" && find . -maxdepth 1 -type f -name '20??-??-??.csv' ! -name "$(today).csv" -printf '%P\n' | sort))
  for name in "${days[@]}"; do
    [[ ! -f $place/$name ]] || here+=("$name")
  done
  ((${#here[@]})) || fail "There are no daily files in \`$place\`. Copy them with \`cp $READINGS/20??-??-??.csv $place/\`."
  ((2 * ${#here[@]} >= ${#days[@]})) || fail "Only ${#here[@]} of the ${#days[@]} daily files are in \`$place\`. Copy them again with \`cp $READINGS/20??-??-??.csv $place/\`."
  bad=($(different "${here[@]}"))
  ((${#bad[@]} == 0)) ||
    fail "\`$place/${bad[0]}\` does not have the same contents as the original in \`$READINGS\`$( ((${#bad[@]} == 1)) || echo ", and neither do $((${#bad[@]} - 1)) other files"). $(cmp "$READINGS/${bad[0]}" "$place/${bad[0]}" 2>&1 | sed -E 's/.*(differ: .*|EOF on .*)/`cmp` prints: `\1`./') Copy the original to \`$place\` again."

  stage "All files can be read from the second half alone"
  # The half that has been in it for longest. What the other one has, md has copied.
  half=$(grep "^${array##*/} " /proc/mdstat | grep -oE '[a-z0-9]+\[[0-9]+\]' | sort -t '[' -k 2n | head -n 1)
  half=/dev/${half%[*}
  exec {hold}> >(put_back "$array" "$half")
  mdadm --fail "$array" "$half" > /dev/null 2>&1
  value=$(in_state "$array" in_sync | paste -sd ' ')
  bad=($(different "${here[@]}"))
  exec {hold}>&-
  [[ $value != *"${half#/dev/}"* ]] || fail "The check could not remove \`$half\` from \`$array\`. Look at \`cat /proc/mdstat\`, and then try the check again."
  ((${#bad[@]} == 0)) ||
    fail "The check has removed \`$half\` for a moment and read the files from \`/dev/$value\` alone. There, \`${bad[0]}\` does not have the same contents as the original, so the two halves were different. Copy the original to \`$place\` again, because this writes it to both halves."

  stage "The first half is back in the mirror"
  value=0
  until [[ $(members "$array" | grep -c ' in_sync$') == $(about "$array" raid_disks) && $(about "$array" sync_action) == idle ]]; do
    ((value++ < 60)) || fail "The check has added \`$half\` again, but the kernel has not finished copying the data. $(value=$(progress "$array"); [[ -z $value ]] || echo "It has finished $value. ")Wait until \`cat /proc/mdstat\` shows \`[UU]\`, and then try the check again."
    sleep 0.2
  done

  # Not needed for anything above, and good to know before the next start.
  path=/boot/initrd.img-$(uname -r)
  [[ ! /etc/mdadm/mdadm.conf -nt $path ]] ||
    note "The file \`$path\` is older than your change in \`mdadm.conf\`, so the initramfs does not know the new line yet. \`sudo update-initramfs -u\` changes this, but it takes about a minute."
}
