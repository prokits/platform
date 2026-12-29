# Lesson 10.5: a subvolume, a read-only snapshot of it, and a file that was deleted and brought back.
# The check looks at the pool through a second mount of its own, which is read-only and disappears when the function ends:
# otherwise listing a directory would change its access time. The scrub only reads.
place=/srv/pool

# The damaged file in the scrub step. The kernel writes its path, counted from the top directory of the filesystem.
answer_damaged() {
  local path
  path=$(dmesg | sed -n 's/.*checksum error at.*(path: \(.*\))$/\1/p' | tail -n 1)
  path=${path:-day.csv}
  printf '%s\n' "$path" "$place/$path" "/$path"
}

second_disk() {
  lsblk -dnro PATH,TYPE | awk -v root="$(findmnt -no SOURCE /)" '$2 == "disk" && $1 != root { print $1; exit }'
}

# Run commands in the pool, where they cannot change anything.
in_pool() {
  unshare --mount bash -c '
    mount --bind "$0" "$0" && mount -o remount,bind,ro "$0" && cd "$0" || exit
    eval "$1"' $place "$1"
}

# The daily files of a directory in the pool, each with its size.
days_in() { in_pool "find '$1' -maxdepth 1 -type f -name '20??-??-??.csv' -printf '%f %s\n' | sort"; }

# A snapshot has the same inode numbers as its subvolume. So a file with another number has been created since then. Print the
# names of these files, each with "same" or "different" contents.
created_since() {
  in_pool 'for file in readings/20??-??-??.csv; do
    old=readings-before/${file#*/}
    [[ -f $old && $(stat -c %i "$file") != "$(stat -c %i "$old")" ]] || continue
    cmp -s "$file" "$old" && echo "${file#*/} same" || echo "${file#*/} different"
  done'
}

# The top directory of every subvolume has the inode number 256.
is_subvolume() { [[ -d $1 && ! -L $1 && $(stat -c %i "$1") == 256 ]]; }

# "UUID", "Parent UUID", "Creation time"
about() { btrfs subvolume show "$1" 2>/dev/null | sed -n "s/^[[:space:]]*$2:[[:space:]]*//p"; }

names() { cut -d ' ' -f 1 <<< "$1"; }
count() { grep -c . <<< "$1"; }

check_snapshot() {
  local disk source type value readings=$place/readings before=$place/readings-before
  local own mine kept whole known missing deleted again made

  disk=$(second_disk)
  stage "A Btrfs filesystem is mounted at \`$place\`"
  read -r source type < <(findmnt -nvro SOURCE,FSTYPE --mountpoint $place | tail -n 1)
  if [[ -z $source ]]; then
    value=$(lsblk -nlo PATH,FSTYPE "$disk" | awk '$2 == "btrfs" { print $1; exit }')
    [[ -z $value ]] || fail "No filesystem is mounted at \`$place\`. The partition \`$value\` contains a Btrfs filesystem, so mount it with \`sudo mount $value $place\`."
    value=$(lsblk -nlo TYPE "$disk" | grep -c part)
    ((value > 1)) || fail "No filesystem is mounted at \`$place\`, and the disk \`$disk\` has no partition for it. After a reload of the page, this partition is gone. Create it again as in the first step of this lesson. The last hint lists what comes after that."
    fail "No filesystem is mounted at \`$place\`, and no partition of \`$disk\` contains a Btrfs filesystem. Create one with \`mkfs.btrfs\`, and mount it."
  fi
  [[ $type == btrfs ]] || fail "The filesystem at \`$place\` has the type \`$type\`, and only Btrfs has subvolumes. Unmount it, and create a Btrfs filesystem in \`$source\` with \`sudo mkfs.btrfs -f -d dup $source\`."
  lsblk -nslo PATH "$source" 2>/dev/null | grep -qx "$disk" ||
    fail "The filesystem at \`$place\` is on \`$source\`, but it should be on the second disk, \`$disk\`."

  stage "The subvolume \`readings\` contains the daily files"
  # Only days that are over, because the file of today still grows.
  own=$(find $READINGS -maxdepth 1 -type f -name '20??-??-??.csv' ! -name "$(today).csv" -printf '%f %s\n' | sort)
  if [[ ! -e $readings ]]; then
    value=$(btrfs subvolume list $place | sed 's/.* path /`/; s/$/`/' | head -n 3 | paste -sd ' ')
    fail "There is no subvolume \`$readings\` yet. ${value:+The filesystem has these subvolumes: $value. }You create one with \`sudo btrfs subvolume create\`."
  fi
  is_subvolume $readings ||
    fail "\`$readings\` is an ordinary directory and not a subvolume, so Btrfs cannot make a snapshot of it. Delete it, and create it again with \`sudo btrfs subvolume create $readings\`."
  mine=$(days_in readings)
  kept=
  ! is_subvolume $before || kept=$(days_in readings-before)
  if [[ -z $mine$kept ]]; then
    value=$(find $readings -mindepth 2 -name '20??-??-??.csv' -printf '%h\n' -quit)
    fail "There are no daily files directly in \`$readings\`.${value:+ They are one level too deep, in \`$value\`.} Copy the files themselves to it, and not the directory in which they are."
  fi
  known=$(sort -u <<< "$mine"$'\n'"$kept")
  whole=$(comm -12 <(echo "$own") <(echo "$known"))
  if ((2 * $(count "$whole") < $(count "$own"))); then
    fail "The station has $(count "$own") complete daily files, but only $(count "$whole") of them are in \`$readings\` with the right size. Copy all of them from \`$READINGS\`."
  fi

  stage "\`readings-before\` is a read-only snapshot of \`readings\`"
  if [[ ! -e $before ]]; then
    value=$(btrfs subvolume list -s $place | sed 's/.* path /`/; s/$/`/' | head -n 3 | paste -sd ' ')
    [[ -n $value ]] || fail "There is no snapshot \`$before\` yet. Make one with \`sudo btrfs subvolume snapshot -r\`."
    fail "There is no snapshot \`$before\`. But the filesystem has these snapshots: $value. Does one of them have the wrong name or the wrong place?"
  fi
  is_subvolume $before ||
    fail "\`$before\` is an ordinary directory and not a snapshot. Its files are copies, and everybody with the right permissions can change them. Delete it, and use \`sudo btrfs subvolume snapshot -r\`."
  # The snapshot comes from readings. Or readings was created from the snapshot, by somebody who has gone back to it.
  if [[ $(about $before 'Parent UUID') != "$(about $readings UUID)" && $(about $readings 'Parent UUID') != "$(about $before UUID)" ]]; then
    value=$(about $before 'Parent UUID')
    [[ $value != - ]] || fail "\`$before\` is an independent subvolume and not a snapshot. Delete it with \`sudo btrfs subvolume delete\`, and make a snapshot of \`readings\`."
    [[ $value != "$(about $place UUID)" ]] ||
      fail "\`$before\` is a snapshot of \`$place\`, and not of \`readings\`. A snapshot does not include other subvolumes, so its directory \`readings\` is empty. Delete it with \`sudo btrfs subvolume delete\`, and make a snapshot of \`readings\`."
    fail "\`$before\` is a snapshot, but not of the subvolume \`readings\` that exists now. Delete it with \`sudo btrfs subvolume delete\`, and make a new one."
  fi
  [[ $(btrfs property get -ts $before ro) == ro=true ]] ||
    fail "The snapshot \`$before\` is not read-only, so its files can be changed and deleted, like those in \`readings\`. Delete it with \`sudo btrfs subvolume delete\`, and make it again with the option \`-r\`."

  stage "The deleted file is back in \`readings\`"
  deleted=$(comm -13 <(names "$mine") <(names "$kept"))
  [[ -z $deleted ]] ||
    fail "The file \`$(head -n 1 <<< "$deleted")\` is in the snapshot, but not in \`readings\`. So the snapshot has saved it. Now copy it from \`readings-before\` back to \`readings\`."
  again=$(created_since)
  made=$(about $before 'Creation time' | cut -d ' ' -f 2)
  # Whoever has replaced readings with a new snapshot of readings-before has all the files back too.
  if [[ -z $again && $(about $readings 'Parent UUID') != "$(about $before UUID)" ]]; then
    missing=$(comm -13 <(names "$kept") <(names "$own"))
    [[ -z $missing ]] ||
      fail "The file \`$(head -n 1 <<< "$missing")\` is not in the snapshot. The snapshot was made at $made, and it contains only the files that were in \`readings\` at that moment. Copy the file to \`readings\` again, delete the snapshot, and make a new one before you delete the file."
    fail "\`readings\` and the snapshot contain the same $(count "$kept") daily files, and no file has been deleted since the snapshot was made at $made. Delete \`2026-12-24.csv\` in \`readings\`, and then copy it back from the snapshot."
  fi
  value=$(sed -n 's/ different$//p' <<< "$again" | grep -vxF "$(today).csv" | head -n 1)
  [[ -z $value ]] || fail "The file \`$value\` in \`readings\` does not have the same contents as the one in the snapshot. Copy it from \`readings-before\` again."

  stage "The scrub finds no errors"
  value=$(btrfs scrub start -B -r $place 2>&1)
  if ! grep -q 'no errors found' <<< "$value"; then
    value=$(sed -n 's/^Error summary: *//p' <<< "$value")
    fail "The scrub has found errors: \`${value:-it did not finish}\`. The contents of a block do not match the checksum. Have you run \`~/flip\` once more? \`sudo btrfs scrub start -B $place\` repairs the block if the filesystem was created with \`-d dup\`. Otherwise, the block cannot be repaired. Then create the filesystem again, as in the step about two copies, and repeat the steps after it."
  fi
}
