# The pool is looked at through a second mount of its own, read-only and gone when the function ends: listing a directory
# would otherwise change its time of access. The scrub is told to correct nothing.
place=/srv/pool

second_disk() {
  lsblk -dnro PATH,TYPE | awk -v root="$(findmnt -no SOURCE /)" '$2 == "disk" && $1 != root { print $1; exit }'
}

# Daily files of a directory on the pool, each with its size.
days_in() {
  unshare --mount bash -c '
    mount --bind "$0" "$0" && mount -o remount,bind,ro "$0" && cd "$1" || exit
    find . -maxdepth 1 -type f -name "20??-??-??.csv" -printf "%f %s\n" | sort' $place "$1"
}

# The top directory of every subvolume has the inode number 256.
is_subvolume() { [[ -d $1 && ! -L $1 && $(stat -c %i "$1") == 256 ]]; }

# "UUID", "Parent UUID", "Creation time"
about() { btrfs subvolume show "$1" 2>/dev/null | sed -n "s/^[[:space:]]*$2:[[:space:]]*//p"; }

names() { cut -d ' ' -f 1 <<< "$1"; }
count() { grep -c . <<< "$1"; }

check_snapshot() {
  local disk source type value readings=$place/readings before=$place/readings-before
  local own mine kept whole known missing deleted day made

  disk=$(second_disk)
  stage "A Btrfs filesystem of the second disk is at \`$place\`"
  read -r source type < <(findmnt -nvro SOURCE,FSTYPE --mountpoint $place | tail -n 1)
  if [[ -z $source ]]; then
    value=$(lsblk -nlo PATH,FSTYPE "$disk" | awk '$2 == "btrfs" { print $1; exit }')
    [[ -z $value ]] || fail "Nothing is mounted at \`$place\`. \`$value\` has a Btrfs filesystem, and no directory leads to it."
    value=$(lsblk -nlo TYPE "$disk" | grep -c part)
    ((value > 1)) || fail "Nothing is mounted at \`$place\`, and \`$disk\` has no partition for a pool."
    fail "Nothing is mounted at \`$place\`, and no partition of \`$disk\` has a Btrfs filesystem."
  fi
  [[ $type == btrfs ]] || fail "The filesystem at \`$place\` is of the type \`$type\`. It has no subvolumes."
  lsblk -nslo PATH "$source" 2>/dev/null | grep -qx "$disk" ||
    fail "What is mounted at \`$place\` is \`$source\`, and that is not on the second disk, \`$disk\`."

  stage "\`readings\` is a subvolume with the daily files"
  # Days that are over: today's file still grows.
  own=$(find $READINGS -maxdepth 1 -type f -name '20??-??-??.csv' ! -name "$(today).csv" -printf '%f %s\n' | sort)
  if [[ ! -e $readings ]]; then
    value=$(btrfs subvolume list $place | sed 's/.* path /`/; s/$/`/' | head -n 3 | paste -sd ' ')
    fail "There is no \`$readings\`. ${value:+The filesystem has these subvolumes: $value.}"
  fi
  is_subvolume $readings ||
    fail "\`$readings\` is a directory like any other, and not a subvolume. Btrfs cannot make a snapshot of a directory."
  mine=$(days_in $readings)
  kept=
  ! is_subvolume $before || kept=$(days_in $before)
  if [[ -z $mine$kept ]]; then
    value=$(find $readings -mindepth 2 -name '20??-??-??.csv' -printf '%h\n' -quit)
    fail "There are no daily files in \`$readings\`.${value:+ They are in \`$value\`.}"
  fi
  known=$(sort -u <<< "$mine"$'\n'"$kept")
  whole=$(comm -12 <(echo "$own") <(echo "$known"))
  if ((2 * $(count "$whole") < $(count "$own"))); then
    fail "The station has $(count "$own") daily files, today's not counted. $(count "$whole") of them are in \`$readings\` in their full size."
  fi

  stage "\`readings-before\` is a read-only snapshot of it"
  if [[ ! -e $before ]]; then
    value=$(btrfs subvolume list -s $place | sed 's/.* path /`/; s/$/`/' | head -n 3 | paste -sd ' ')
    [[ -n $value ]] || fail "There is no \`$before\`, and the filesystem has no snapshot at all."
    fail "There is no \`$before\`. The filesystem has these snapshots: $value."
  fi
  is_subvolume $before ||
    fail "\`$before\` is a directory like any other. Its files are copies, and nothing keeps them as they are."
  # The snapshot comes from readings. Or readings was made from the snapshot, by somebody who has gone back to it.
  if [[ $(about $before 'Parent UUID') != "$(about $readings UUID)" && $(about $readings 'Parent UUID') != "$(about $before UUID)" ]]; then
    value=$(about $before 'Parent UUID')
    [[ $value != - ]] || fail "\`$before\` is a subvolume of its own, and not a snapshot of anything."
    [[ $value != "$(about $place UUID)" ]] ||
      fail "\`$before\` is a snapshot of \`$place\` itself. It ends where another subvolume begins: in it, \`readings\` is an empty directory."
    fail "\`$before\` is a snapshot, but not of the \`readings\` that is there now."
  fi
  [[ $(btrfs property get -ts $before ro) == ro=true ]] ||
    fail "\`$before\` can be written to. A file that is there can be changed or deleted, as in \`readings\`."

  stage "A file is deleted from \`readings\`, and the snapshot has it"
  deleted=$(comm -13 <(names "$mine") <(names "$kept"))
  if [[ -z $deleted ]]; then
    missing=$(comm -13 <(names "$kept") <(names "$own"))
    made=$(about $before 'Creation time' | cut -d ' ' -f 2)
    [[ -z $missing ]] ||
      fail "\`$(head -n 1 <<< "$missing")\` is in neither of the two. The snapshot was made at $made, and it has what was there at that moment."
    fail "\`readings\` has all the $(count "$kept") daily files that the snapshot has. None has been deleted since $made."
  fi
  # One that is whole is enough.
  day=$(comm -12 <(echo "$own") <(grep -F "$deleted" <<< "$kept") | head -n 1)
  if [[ -z $day && $deleted != "$(today).csv" ]]; then
    fail "\`$(head -n 1 <<< "$deleted")\` is in the snapshot, but it has not the size of the station's file."
  fi

  stage "Every block matches its checksum"
  value=$(btrfs scrub start -B -r $place 2>&1)
  if ! grep -q 'no errors found' <<< "$value"; then
    value=$(sed -n 's/^Error summary: *//p' <<< "$value")
    fail "A scrub finds errors: \`${value:-it did not come to its end}\`. Something has changed a block behind the back of Btrfs."
  fi
}
