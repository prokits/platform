# What lesson 10.6 leaves on the server: the volume group `data` of two partitions of the second disk, in it the volume
# `archive` of 400 MB or more, at /srv/archive through /etc/fstab, with the monthly archives in it. The links to them, the archive
# job and the backup job are those of lesson 10.3, whose leaves.sh has run before. What is in order already stays, whoever
# made it.
#
# Takes about ten seconds the first time, a third of it for systemd to read its files again. It writes over nothing that
# it finds, except for one thing, as the lesson does: a partition whose files are all in the volume, byte for byte, goes
# into the group. If something is in the way, it says what, and ends with status 1.
export LVM_SUPPRESS_FD_WARNINGS=1
place=/srv/archive volume=/dev/data/archive
least=$((400 * 1048576)) want=$((420 * 1048576))
root=$(findmnt -no SOURCE /)
disk=$(lsblk -dnro PATH,TYPE | awk -v root="$root" '$2 == "disk" && $1 != root { print $1; exit }')

die() { echo "lvm: $*"; exit 1; }
at_place() { findmnt -no SOURCE --mountpoint $place | tail -n 1; }
partitions() { lsblk -nlo PATH,TYPE "$disk" | awk '$2 == "part" { print $1 }'; }
type_of() { blkid -p -s TYPE -o value "$1"; }
# One value of LVM's in bytes, without the spaces around it.
ask() { "$@" --noheadings --units b --nosuffix 2>/dev/null | sed 's/^ *//; s/ *$//'; }
group_of() { ask pvs -o vg_name "$1"; }

# When systemd reads its files again, one of its helpers writes to the console, which is the learner's terminal: keep that
# quiet meanwhile.
reload() {
  local level
  read -r level _ < /proc/sys/kernel/printk
  echo 1 > /proc/sys/kernel/printk
  systemctl daemon-reload
  echo "$level" > /proc/sys/kernel/printk
}

# A partition of 300 MB or more that nobody has written to, or that is prepared for LVM and in no group.
unused() {
  local part
  for part in $(partitions); do
    (($(blockdev --getsize64 "$part") >= ${1:-0})) || continue
    [[ -z $(wipefs -n "$part") || ($(type_of "$part") == LVM2_member && -z $(group_of "$part")) ]] && echo "$part" && return
  done
  return 1
}

# Is all that this partition holds in the volume too?
only_a_copy() {
  local code
  [[ $(type_of "$1") == ext4 ]] && ! findmnt "$1" > /dev/null && mkdir -p /run/old && mount -o ro "$1" /run/old || return 1
  # The volume may have more by now. What is only here, or not the same, must not go.
  ! diff -rq /run/old $place 2>&1 | grep -vF "Only in $place" | grep -q .
  code=$?
  umount /run/old && rmdir /run/old
  return $code
}

# A line for the directory that finds the volume by a name that stays, and that the start does not wait for.
in_fstab() {
  local source type options line
  line=$(awk -v place=$place '!/^[ \t]*#/ { at = $2; sub(/\/+$/, "", at); if (at == place) print }' /etc/fstab)
  [[ -n $line && $(wc -l <<< "$line") == 1 ]] || return 1
  read -r source _ type options _ <<< "$line"
  [[ $source != /dev/@(sd|vd|hd|nvme|dm-)* && $type == @(ext4|auto) && ,$options, == *,nofail,* && ,$options, != *,noauto,* ]] &&
    [[ $(findmnt --fstab --evaluate -no SOURCE $place) -ef $volume ]] && ! findmnt --verify 2>&1 | grep -qE '\[E\]|parse error at'
}

[[ -b $disk ]] || die "gull has no second disk."

# The group and the volume.
if [[ -z $(ask vgs -o vg_name data) ]]; then
  part=$(unused $((300 * 1048576)))
  if [[ -z $part ]]; then
    before=$(partitions)
    # The table is in use because of the archive, so the kernel has to be told about the new entry.
    echo 'size=384M, name=pool' | sfdisk -q --append --no-reread --force "$disk" > /dev/null 2>&1 && partx -u "$disk" ||
      die "$disk has no room for a partition of 384 MB."
    udevadm settle
    part=$(partitions | grep -vxF "$before")
    [[ -b $part && -z $(wipefs -n "$part") ]] || die "the new partition ${part:-} holds something already."
  fi
  # vgcreate prepares the partition as well, if that has not been done.
  vgcreate -qq data "$part" || die "no group from $part."
fi
if [[ ! -b $volume && -z $(ask lvs -o lv_name data/archive) ]]; then
  lvcreate -qq --yes -n archive -L 100M data || die "no room for a volume in the group data."
fi
[[ -b $volume ]] || lvchange -qq -ay data/archive || die "data/archive cannot be used."
case $(type_of $volume) in
"") mkfs.ext4 -q -L archive $volume ;;
ext4) ;;
*) die "data/archive holds something else: $(type_of $volume)." ;;
esac

# The move. Copy and compare, then the line in fstab, then the mount: at no moment is there only half an archive.
old=
if [[ ! $(at_place) -ef $volume ]]; then
  old=$(at_place)
  [[ -n $old ]] || die "nothing is mounted at $place, so there is nothing to move."
  ! findmnt "$(readlink -f $volume)" > /dev/null || die "data/archive is mounted somewhere else."
  mkdir -p /run/new && mount $volume /run/new && cp -a $place/. /run/new/ && diff -r $place /run/new > /dev/null ||
    die "the copy of $place in data/archive is not the same."
  umount /run/new && rmdir /run/new
fi
if ! in_fstab; then
  awk -v place=$place '/^[ \t]*(#|$)/ { print; next } { at = $2; sub(/\/+$/, "", at) } NF > 1 && at != place' /etc/fstab > /run/fstab
  echo "$volume $place ext4 defaults,nofail 0 2" >> /run/fstab
  cat /run/fstab > /etc/fstab && rm /run/fstab
fi
# A mount made by hand has a unit too, but one without a file.
if [[ -z $(systemctl show -p FragmentPath --value srv-archive.mount) ||
  $(systemctl show -p NeedDaemonReload --value srv-archive.mount) == yes ]]; then
  reload
fi
if [[ ! $(at_place) -ef $volume ]]; then
  umount $place && mount $place && [[ $(at_place) -ef $volume ]] || die "$place is $(at_place), and not the volume."
fi

# A second partition for the group: the one that the archive has come from this minute, or one that is free, or one with
# nothing but an old copy.
if (($(ask vgs -o pv_count data) < 2)); then
  if [[ -n $old ]] && partitions | grep -qxF "$old" && ! findmnt "$old" > /dev/null; then
    part=$old
  else
    part=$(unused) || for part in $(partitions) ""; do
      [[ -n $part && -z $(group_of "$part") ]] && only_a_copy "$part" && break
    done
  fi
  [[ -n $part ]] || die "data has one partition, and no other one is free."
  vgextend -qq --yes data "$part" || die "$part does not go into the group."
fi

# Room, for the volume and for the filesystem in it.
if (($(ask lvs -o lv_size data/archive) < least)); then
  read -r size free < <(ask lvs -o lv_size,vg_free data/archive)
  if ((size + free >= want)); then
    lvextend -qq -r -L ${want}b data/archive
  else
    lvextend -qq -r -l +100%FREE data/archive
  fi > /dev/null 2>&1 || die "data/archive does not grow. It has $(ask lvs -o snap_count data/archive) snapshots."
fi
room() { dumpe2fs -h $volume 2> /dev/null | awk '/^Block count:/ { n = $3 } /^Block size:/ { print n * $3 }'; }
(($(room) >= least)) || resize2fs $volume > /dev/null 2>&1

# Is it as it should be?
read -r count missing < <(ask vgs -o pv_count,vg_missing_pv_count data)
in_fstab && [[ $(at_place) -ef $volume ]] && ((count >= 2 && missing == 0 && $(room) >= least)) && as station test -w $place
