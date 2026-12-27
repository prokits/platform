place=/srv/archive
volume=/dev/data/archive
sums=/var/lib/course/archives
service=station-archive.service
least=$((400 * 1048576))
# The agent that asks has files open that LVM would mention at every command.
export LVM_SUPPRESS_FD_WARNINGS=1

# How many extents the volume group `data` still has to give.
answer_free() {
  vgs --noheadings -o vg_free_count data | tr -d ' '
}

# Read the table as the kernel does: find the line that sector 250000 belongs to, take off where the line begins, and add
# where its piece begins on the partition. On a volume that has a snapshot, the table of the volume itself is under
# another name.
answer_place() {
  { dmsetup table data-archive-real 2>/dev/null || dmsetup table data-archive; } |
    awk '$1 <= 250000 && 250000 < $1 + $2 { print 250000 - $1 + $5 }'
}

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

# One value of LVM's, without the spaces around it.
ask() { "$@" --noheadings --units b --nosuffix 2>/dev/null | sed 's/^ *//; s/ *$//'; }

mb() { echo "$(($1 / 1048576)) MB"; }

# What a partition outside of the group is used for.
used_for() {
  local at type
  at=$(findmnt -nro TARGET --source "$1" | head -n 1)
  type=$(blkid -p -s TYPE -o value "$1")
  if [[ $at == "$place" && $(findmnt -no SOURCE --mountpoint $place | tail -n 1) -ef $volume ]]; then
    echo "holds the old filesystem, and that is still mounted at \`$place\`, under the volume"
  elif [[ -n $at ]]; then
    echo "holds a filesystem that is mounted at \`$at\`"
  elif [[ $type == LVM2_member ]]; then
    at=$(ask pvs -o vg_name "$1")
    [[ -n $at ]] && echo "belongs to the group \`$at\`" || echo "is prepared for LVM and belongs to no group"
  else
    [[ -n $type ]] && echo "still holds a filesystem, $type" || echo "holds nothing"
  fi
}

# Run commands on a copy of gull's list of mounts. What is mounted or unmounted there, nobody else sees, and it is gone
# when they end.
apart() {
  unshare --mount bash -c '[[ ! -d /run/mount ]] || mount -t tmpfs tmpfs /run/mount; eval "$1"' - "$1" 2>&1
}

check_archive() {
  local disk source type options line value name path size sum unit part room
  local -a inside=() outside=() names=() gone=() dangling=() here=() changed=() closed=()
  disk=$(lsblk -dnro PATH,TYPE | awk -v root="$(findmnt -no SOURCE /)" '$2 == "disk" && $1 != root { print $1; exit }')

  stage "The group \`data\` has both partitions"
  if [[ -z $(ask vgs -o vg_name data) ]]; then
    value=$(ask vgs -o vg_name | tr '\n' ' ')
    fail "gull has no volume group \`data\`.${value:+ There is one with the name \`${value% }\`.}"
  fi
  (($(ask vgs -o vg_missing_pv_count data) == 0)) ||
    fail "A partition that belongs to \`data\` cannot be found any more. \`data\` still counts on what was in it."
  for part in $(lsblk -nlo PATH,TYPE "$disk" | awk '$2 == "part" { print $1 }'); do
    [[ $(ask pvs -o vg_name "$part") == data ]] && inside+=("$part") || outside+=("$part")
  done
  if ((${#inside[@]} < 2)); then
    value="\`data\` has only one partition, $(some "${inside[@]}")."
    ((${#outside[@]} == 0)) || value+=" \`${outside[0]}\` $(used_for "${outside[0]}")."
    fail "$value"
  fi

  stage "The volume \`archive\` is at \`$place\`"
  if [[ ! -b $volume ]]; then
    value=$(ask lvs -o lv_name data | tr '\n' ' ')
    fail "The group \`data\` has no volume \`archive\` in use.${value:+ It has \`${value% }\`.}"
  fi
  source=$(findmnt -no SOURCE --mountpoint $place | tail -n 1)
  if [[ -z $source ]]; then
    value=$(findmnt -no TARGET --source "$(readlink -f $volume)" | head -n 1)
    fail "Nothing is mounted at \`$place\`. $([[ -n $value ]] && echo "The volume is at \`$value\`" || echo "No directory leads to what is in the volume")."
  fi
  [[ $source -ef $volume ]] || fail "What is mounted at \`$place\` is \`$source\`, and not \`$volume\`."
  read -r type options < <(findmnt -no FSTYPE,OPTIONS --mountpoint $place | tail -n 1)
  [[ $type == ext4 ]] || fail "The filesystem in \`$volume\` is of the type \`$type\`, not ext4."
  [[ ,$options, != *,ro,* ]] || fail "\`$volume\` is mounted read-only at \`$place\`. Nothing can be stored there."

  stage "The volume and its filesystem have 400 MB or more"
  size=$(ask lvs -o lv_size data/archive)
  if ((size < least)); then
    value="\`data/archive\` has $(mb "$size")."
    name=$(ask lvs -o lv_name -S 'origin=archive' data | head -n 1)
    [[ $(ask lvs -o lv_attr data/archive) != O* ]] || name=waiting
    line=$(ask lvs -o lv_name,lv_size -S 'origin="" && lv_name!=archive' data | head -n 1)
    if [[ $name == waiting ]]; then
      value+=" A snapshot is to be merged into it when the volume is switched on the next time. Until then LVM does not change its size."
    elif [[ -n $name ]]; then
      value+=" It has a snapshot, \`$name\`, and LVM does not change its size as long as that is so."
    elif [[ -n $line ]]; then
      value+=" The group also has the volume \`${line%% *}\`, with $(mb "${line##* }"). That is a device of its own, and what is in it does not make \`$place\` any larger."
    fi
    fail "$value"
  fi
  # As the filesystem's own first block has it. df leaves out what ext4 needs for itself.
  room=$(dumpe2fs -h $volume 2>/dev/null | awk '/^Block count:/ { n = $3 } /^Block size:/ { print n * $3 }')
  ((room >= least)) ||
    fail "The volume has $(mb "$size"), and the filesystem in it has $(mb "$room"). It does not know of the rest, and \`df\` says so too."

  stage "\`/etc/fstab\` brings it back"
  line=$(awk -v place=$place '!/^[ \t]*#/ { at = $2; sub(/\/+$/, "", at); if (at == place) print }' /etc/fstab)
  [[ -n $line ]] ||
    fail "\`$volume\` is at \`$place\` now, and \`/etc/fstab\` has no line for that directory. After the next start of gull, the directory is empty."
  (($(wc -l <<< "$line") == 1)) || fail "\`/etc/fstab\` has $(wc -l <<< "$line") lines for \`$place\`."
  read -r value _ type options _ <<< "$line"
  [[ $value != /dev/@(sd|vd|hd|nvme|dm-)* ]] ||
    fail "\`/etc/fstab\` says \`$value\` for \`$place\`. The kernel gives out that name, and at another start something else may have it."
  if [[ ,$options, == *,noauto,* && ,$options, != *,x-systemd.automount,* ]]; then
    fail "The line in \`/etc/fstab\` has the option \`noauto\`. When gull starts, nothing mounts it."
  elif [[ ,$options, != *,nofail,* && ,$options, != *,noauto,* ]]; then
    fail "The line in \`/etc/fstab\` has the options \`${options:-none}\`, without \`nofail\`. If the disk is missing one day, gull waits for it for 90 seconds and then stops in emergency mode."
  fi
  path=$(findmnt --fstab --evaluate -no SOURCE $place | head -n 1)
  [[ -e $path ]] ||
    fail "\`/etc/fstab\` names \`$value\` for \`$place\`, and gull has no such filesystem any more. You see the archive now because it is mounted. After the next start of gull, the directory is empty, and \`nofail\` keeps \`mount\` from saying so."
  [[ $path -ef $volume ]] || fail "\`/etc/fstab\` names \`$value\`, which is \`$path\`. At \`$place\` now is \`$volume\`."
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

  stage "The archives are in it, whole, and under their old names"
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
  ((${#gone[@]} == 0)) || fail "There is no $(some "${gone[@]}") in \`$READINGS\` any more, not even a link."
  if ((${#dangling[@]})); then
    value="$(some "${dangling[@]}") in \`$READINGS\`: a link to \`$(readlink "$READINGS/${dangling[0]}")\`, and there is no such file."
    ((${#dangling[@]} < ${#names[@]})) || value+=" None of the ${#names[@]} archives is in the new filesystem."
    fail "$value"
  fi
  ((${#here[@]} == 0)) || fail "$(some "${here[@]}") in \`$READINGS\` does not lead to what is mounted at \`$place\`."
  # gzip data can only have been added at the end since the lesson was opened.
  while read -r sum size name; do
    [[ $(head -c "$size" "$READINGS/$name" | cksum) == "$sum $size" ]] || changed+=("$name")
  done < <(cat $sums 2>/dev/null)
  ((${#changed[@]} == 0)) ||
    fail "$(some "${changed[@]}"): what is in the volume is not what the archive was when you opened this lesson. It has $(stat -Lc %s "$READINGS/${changed[0]}") bytes, and had $(awk -v name="${changed[0]}" '$3 == name { print $2 }' $sums)."

  stage "The archive job can go on with them"
  as station test -w $place ||
    fail "The top directory of the new filesystem belongs to \`$(owner $place)\`, and \`station\` cannot make a file in it."
  closed=($(as station find -L "$READINGS" -maxdepth 1 -type f -name '????-??.csv.gz' ! -writable -printf '%f\n' | sort))
  ((${#closed[@]} == 0)) ||
    fail "$(some "${closed[@]}") in the volume: $( ((${#closed[@]} == 1)) && echo "the file belongs" || echo "the files belong") to \`$(stat -Lc %U:%G "$READINGS/${closed[0]}")\`. The archive job runs as \`station\` and can add nothing to them."
  if ! timeout 20 systemctl start $service 2>/dev/null; then
    systemctl stop $service
    fail "The check started \`$service\`, and it ended with \`$(property $service Result)\`. The journal has: \`$(journalctl -q -u $service -n 1 -o cat)\`"
  fi

  read -r name options < <(ask lvs -o lv_name,lv_attr -S 'origin=archive' data)
  if [[ $(ask lvs -o lv_attr data/archive) == O* ]]; then
    note "A snapshot waits to be merged. At the next start of gull, the archive goes back to what it was when that snapshot was made."
  elif [[ $options == ????[IS]* ]]; then
    note "The snapshot \`$name\` is full and lost. It only takes up room now."
  elif [[ -n $name ]]; then
    note "The snapshot \`$name\` is still there. Its room fills with every change to the archive."
  fi
  true
}
