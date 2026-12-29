place=/srv/archive
volume=/dev/data/archive
sums=/var/lib/course/archives
service=station-archive.service
least=$((400 * 1048576))
# The agent that asks has files open that LVM would mention at every command.
export LVM_SUPPRESS_FD_WARNINGS=1

# How much space the volume group `data` still has, in MB. Without the group, for example after a reload of the page: what it
# has in the lesson at this point.
answer_free() {
  local free
  free=$(vgs --noheadings --units m --nosuffix -o vg_free data 2>/dev/null)
  printf '%.0f\n' "${free:-280}"
}

# On which partition is sector 250000 of the volume? Find the line of the table that it belongs to, and the device in this
# line. On a volume that has a snapshot, the table of the volume itself is under another name. Without the volume, or while
# it is still too small: the partition that is right in the lesson at this point.
answer_faulty() {
  local number name=sdb1
  number=$({ dmsetup table data-archive-real || dmsetup table data-archive; } 2>/dev/null |
    awk '$1 <= 250000 && 250000 < $1 + $2 { print $4 }')
  [[ ! -e /sys/dev/block/$number/dev ]] || name=$(basename "$(readlink -f "/sys/dev/block/$number")")
  printf '%s\n' "$name" "/dev/$name" "${number:-8:17}"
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

# What a partition outside of the group is used for, and what to do about it.
used_for() {
  local at type
  at=$(findmnt -nro TARGET --source "$1" | head -n 1)
  type=$(blkid -p -s TYPE -o value "$1")
  if [[ $at == "$place" && $(findmnt -no SOURCE --mountpoint $place | tail -n 1) -ef $volume ]]; then
    echo "\`$1\` still contains the old filesystem, and this filesystem is still mounted at \`$place\`, below the volume. So LVM cannot use the partition. Run \`sudo umount $place\` twice and then \`sudo mount $place\`. After that, add the partition with \`sudo vgextend data $1\`."
  elif [[ $at == "$place" ]]; then
    echo "\`$1\` contains the filesystem that is mounted at \`$place\`. Move the archives to the volume first, and add the partition to the group afterwards."
  elif [[ -n $at ]]; then
    echo "\`$1\` contains a filesystem that is mounted at \`$at\`. Unmount it, and add the partition with \`sudo vgextend data $1\`."
  elif [[ $type == LVM2_member && -n $(ask pvs -o vg_name "$1") ]]; then
    echo "\`$1\` belongs to a different group, \`$(ask pvs -o vg_name "$1")\`."
  else
    echo "\`$1\` is not in use. Add it with \`sudo vgextend data $1\`."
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

  stage "The volume group \`data\` contains both partitions"
  if [[ -z $(ask vgs -o vg_name data) ]]; then
    value=$(ask vgs -o vg_name | tr '\n' ' ')
    [[ -z $value ]] || fail "There is no volume group \`data\` on gull, but there is a group with the name \`${value% }\`. You can rename it with \`sudo vgrename ${value%% *} data\`."
    fail "There is no volume group \`data\` on gull. Create it as in the second step of this lesson. If you had created it already, you have probably reloaded the page: then the second disk is empty again, and you have to start with the first step."
  fi
  (($(ask vgs -o vg_missing_pv_count data) == 0)) ||
    fail "The volume group \`data\` needs a partition that does not exist any more, so a part of its data is lost. Reload the page, and start with the first step of this lesson again."
  for part in $(lsblk -nlo PATH,TYPE "$disk" | awk '$2 == "part" { print $1 }'); do
    [[ $(ask pvs -o vg_name "$part") == data ]] && inside+=("$part") || outside+=("$part")
  done
  if ((${#inside[@]} < 2)); then
    value="The volume group \`data\` contains only one partition, $(some "${inside[@]}")."
    ((${#outside[@]} == 0)) || value+=" $(used_for "${outside[0]}")"
    fail "$value"
  fi

  stage "The logical volume \`archive\` is mounted at \`$place\`"
  if [[ ! -b $volume ]]; then
    value=$(ask lvs -o lv_name data | tr '\n' ' ')
    fail "The volume group \`data\` has no active logical volume with the name \`archive\`.${value:+ \`sudo lvs\` shows \`${value% }\`.}"
  fi
  source=$(findmnt -no SOURCE --mountpoint $place | tail -n 1)
  if [[ -z $source ]]; then
    value=$(findmnt -no TARGET --source "$(readlink -f $volume)" | head -n 1)
    fail "No filesystem is mounted at \`$place\`. The volume is $([[ -n $value ]] && echo "mounted at \`$value\`. Unmount it there, and then run \`sudo mount $place\`" || echo "not mounted anywhere. Mount it with \`sudo mount $place\`")."
  fi
  [[ $source -ef $volume ]] ||
    fail "The filesystem that is mounted at \`$place\` is \`$source\`, but it should be \`$volume\`. Change the line in \`/etc/fstab\`, unmount \`$place\`, and mount it again."
  read -r type options < <(findmnt -no FSTYPE,OPTIONS --mountpoint $place | tail -n 1)
  [[ $type == ext4 ]] || fail "The filesystem in \`$volume\` has the type \`$type\`, but it should be \`ext4\`."
  [[ ,$options, != *,ro,* ]] ||
    fail "\`$volume\` is mounted at \`$place\` with the option \`ro\`, so nobody can write to it. \`sudo mount -o remount,rw $place\` changes this."

  stage "The volume and its filesystem have at least 400 MB"
  size=$(ask lvs -o lv_size data/archive)
  if ((size < least)); then
    value="The volume \`data/archive\` has only $(mb "$size")."
    name=$(ask lvs -o lv_name -S 'origin=archive' data | head -n 1)
    [[ $(ask lvs -o lv_attr data/archive) != O* ]] || name=waiting
    line=$(ask lvs -o lv_name,lv_size -S 'origin="" && lv_name!=archive' data | head -n 1)
    if [[ $name == waiting ]]; then
      value+=" LVM cannot change its size now, because it still has to merge a snapshot into it. It does this as soon as the volume is not mounted: run \`sudo umount $place\`, then \`sudo lvchange -an data/archive\` and \`sudo lvchange -ay data/archive\`, and mount it again."
    elif [[ -n $name ]]; then
      value+=" It still has the snapshot \`$name\`, and as long as this exists, LVM does not change the size of the volume. If an archive that you deleted is only in the snapshot, merge it first: run \`sudo umount $place\`, \`sudo lvconvert --merge -i 1 data/$name\` and \`sudo mount $place\`. If you do not need the snapshot, delete it with \`sudo lvremove data/$name\`."
    elif [[ -n $line ]]; then
      value+=" You have also created the volume \`${line%% *}\` with $(mb "${line##* }"). But this is a separate block device, so it does not make \`$place\` larger. Delete it with \`sudo lvremove data/${line%% *}\`, and make \`data/archive\` larger with \`lvextend\`."
    else
      value+=" Make it larger with \`lvextend -r\`."
    fi
    fail "$value"
  fi
  # As the filesystem's own first block has it. df leaves out what ext4 needs for itself.
  room=$(dumpe2fs -h $volume 2>/dev/null | awk '/^Block count:/ { n = $3 } /^Block size:/ { print n * $3 }')
  ((room >= least)) ||
    fail "The volume has $(mb "$size"), but the filesystem in it still has only $(mb "$room"). You can also see this with \`df -h $place\`. Make the filesystem larger with \`sudo resize2fs $volume\`."

  stage "gull mounts the volume at every start"
  line=$(awk -v place=$place '!/^[ \t]*#/ { at = $2; sub(/\/+$/, "", at); if (at == place) print }' /etc/fstab)
  [[ -n $line ]] ||
    fail "\`$volume\` is mounted at \`$place\` now, but \`/etc/fstab\` has no line for this directory. After the next start of gull, the directory would be empty. Add the line \`$volume $place ext4 defaults,nofail 0 2\`."
  (($(wc -l <<< "$line") == 1)) || fail "\`/etc/fstab\` has $(wc -l <<< "$line") lines for \`$place\`, but there should be only one. Open the file with \`sudoedit /etc/fstab\`, and delete the others."
  read -r value _ type options _ <<< "$line"
  [[ $value != /dev/@(sd|vd|hd|nvme|dm-)* ]] ||
    fail "The line in \`/etc/fstab\` uses the name \`$value\`. The kernel gives these names again at each start, so another device could have this name one day. Use \`$volume\` instead."
  if [[ ,$options, == *,noauto,* && ,$options, != *,x-systemd.automount,* ]]; then
    fail "The line in \`/etc/fstab\` contains the option \`noauto\`. With this option, the filesystem is not mounted when gull starts."
  elif [[ ,$options, != *,nofail,* && ,$options, != *,noauto,* ]]; then
    fail "The line in \`/etc/fstab\` has the options \`${options:-none}\`, but \`nofail\` is not one of them. If the disk is missing one day, gull stops in the emergency mode, and nobody can log in."
  fi
  path=$(findmnt --fstab --evaluate -no SOURCE $place | head -n 1)
  [[ -e $path ]] ||
    fail "The line in \`/etc/fstab\` contains \`$value\`, but there is no such filesystem on gull any more. The volume is mounted now, but after the next start of gull, \`$place\` would be empty, and because of \`nofail\` there would be no error message. Write \`$volume\` in place of \`$value\`."
  [[ $path -ef $volume ]] || fail "The line in \`/etc/fstab\` contains \`$value\`, which is \`$path\`. But the filesystem that is mounted at \`$place\` now is in \`$volume\`."
  value=$(findmnt --verify 2>&1 | grep -m 1 -E '\[E\]|parse error at')
  [[ -z $value ]] || fail "\`findmnt --verify\` finds a mistake in \`/etc/fstab\`: \`$(sed 's/^ *//' <<< "$value")\`"
  unit=$(systemd-escape --path --suffix=mount $place)
  # A mount made by hand has a unit too, but one without a file.
  [[ -n $(property "$unit" FragmentPath) && $(property "$unit" NeedDaemonReload) == no ]] ||
    fail "\`/etc/fstab\` has changed, but \`systemd\` has not read it again. So the unit \`$unit\` does not match your line yet. Run \`sudo systemctl daemon-reload\`."
  # Unmounted and mounted again by its name alone, where nobody else sees it.
  value=$(apart "umount $place && mount $place && findmnt -no SOURCE --mountpoint $place")
  [[ $value == "$source" ]] ||
    fail "The check has tried to mount \`$place\` with your line in \`/etc/fstab\`, but the result was not \`$volume\`. The answer was: \`$(sed 's/^ *//' <<< "${value:-nothing}" | head -n 1)\`"

  stage "The archives are complete, and they are in the volume"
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
  ((${#gone[@]} == 0)) || fail "The links to some archives are missing in the directory \`$READINGS\`: $(some "${gone[@]}"). Create them again, for example with \`sudo ln -s $place/${gone[0]} $READINGS/\`."
  if ((${#dangling[@]})); then
    ((${#dangling[@]} < ${#names[@]})) ||
      fail "None of the ${#names[@]} archives is in the volume. The links in \`$READINGS\` lead to files that do not exist. If the old filesystem is gone too, reload the page: gull then puts the archives back on \`sdb1\`, and you can start with the first step again."
    fail "Some archives are not in the volume, so their links in \`$READINGS\` lead to files that do not exist: $(some "${dangling[@]}"). If you deleted a file for the experiment with the snapshot, merge the snapshot. If there is no snapshot any more, reload the page and start with the first step again."
  fi
  ((${#here[@]} == 0)) || fail "Some archives in \`$READINGS\` are not in the filesystem that is mounted at \`$place\`: $(some "${here[@]}"). Copy them to \`$place\`, and replace the files with links."
  # gzip data can only have been added at the end since the lesson was opened.
  while read -r sum size name; do
    [[ $(head -c "$size" "$READINGS/$name" | cksum) == "$sum $size" ]] || changed+=("$name")
  done < <(cat $sums 2>/dev/null)
  ((${#changed[@]} == 0)) ||
    fail "Some archives do not have the same contents as before the move: $(some "${changed[@]}"). The first one has $(stat -Lc %s "$READINGS/${changed[0]}") bytes now, and it had $(awk -v name="${changed[0]}" '$3 == name { print $2 }' $sums) bytes before. Reload the page: gull then puts the archives back on \`sdb1\`, and you can start with the first step again."

  stage "The archive job can use the volume"
  as station test -w $place ||
    fail "The archive job runs as \`station\`, but this account cannot create a file in \`$place\`. The top directory of the new filesystem belongs to \`$(owner $place)\`. Change this with \`sudo chown station:station $place\`."
  closed=($(as station find -L "$READINGS" -maxdepth 1 -type f -name '????-??.csv.gz' ! -writable -printf '%f\n' | sort))
  ((${#closed[@]} == 0)) ||
    fail "The archive job runs as \`station\`, but this account cannot write to $(some "${closed[@]}"). These files belong to \`$(stat -Lc %U:%G "$READINGS/${closed[0]}")\`. \`cp -a\` keeps the owner, and \`sudo chown station:station $place/*.csv.gz\` repairs it afterwards."
  if ! timeout 20 systemctl start $service 2>/dev/null; then
    systemctl stop $service
    fail "The check started \`$service\`, but the job failed with the result \`$(property $service Result)\`. The last line in the journal is: \`$(journalctl -q -u $service -n 1 -o cat)\`"
  fi

  read -r name options < <(ask lvs -o lv_name,lv_attr -S 'origin=archive' data)
  if [[ $(ask lvs -o lv_attr data/archive) == O* ]]; then
    note "LVM is still waiting to merge a snapshot into the volume. At the next start of gull, the archive goes back to the state at which this snapshot was made."
  elif [[ $options == ????[IS]* ]]; then
    note "The snapshot \`$name\` is full, so it cannot be used any more. You can delete it with \`sudo lvremove data/$name\`."
  elif [[ -n $name ]]; then
    note "The snapshot \`$name\` still exists, and every change to the archive uses some of its space. If you do not need it, delete it with \`sudo lvremove data/$name\`."
  fi
  true
}
