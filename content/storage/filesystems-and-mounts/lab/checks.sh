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

  stage "The new filesystem is mounted"
  source=$(findmnt -no SOURCE --mountpoint $place | tail -n 1)
  if [[ -z $source ]]; then
    value=$(lsblk -nlo PATH,TYPE "$disk" | awk '$2 != "disk" { print $1 }')
    [[ -n $value ]] || fail "No filesystem is mounted at \`$place\`. The second disk, \`$disk\`, has no partition yet, so begin with \`sfdisk\` as in the first step."
    for path in $value; do
      [[ $(blkid -p -s USAGE -o value "$path") != filesystem ]] || source=$path
    done
    [[ -n $source ]] || fail "No filesystem is mounted at \`$place\`. There is a partition \`$(head -n 1 <<< "$value")\`, but it has no filesystem yet. Create one with \`mkfs.ext4\`."
    [[ -d $place ]] || fail "\`$source\` has a filesystem, but the directory \`$place\` does not exist. Create it with \`mkdir\`, and then mount the filesystem there."
    value=$(findmnt -no TARGET --source "$source" | head -n 1)
    fail "No filesystem is mounted at \`$place\`. \`$source\` has a filesystem, $([[ -n $value ]] && echo "but it is mounted at \`$value\`" || echo "but it is not mounted anywhere"). Mount it with \`sudo mount $source $place\`."
  fi
  lsblk -nslo PATH "$source" 2>/dev/null | grep -qx "$disk" ||
    fail "The filesystem that is mounted at \`$place\` is \`$source\`. This is not on the second disk, \`$disk\`."
  [[ $(lsblk -dno TYPE "$source") != disk ]] ||
    fail "The filesystem at \`$place\` uses the whole disk \`$source\`, without a partition. The next lessons need space for other filesystems on this disk. Create a partition of 128 MB with \`sfdisk\`, and put the filesystem into it."
  read -r type options < <(findmnt -no FSTYPE,OPTIONS --mountpoint $place | tail -n 1)
  [[ $type == ext4 ]] || fail "The filesystem at \`$place\` has the type \`$type\`, but it should be \`ext4\`."
  [[ ,$options, != *,ro,* ]] || fail "\`$source\` is mounted at \`$place\` with the option \`ro\`, so nobody can write to it. \`sudo mount -o remount,rw $place\` changes this."

  stage "gull mounts it at every start"
  line=$(awk -v place=$place '!/^[ \t]*#/ { at = $2; sub(/\/+$/, "", at); if (at == place) print }' /etc/fstab)
  if [[ -z $line ]]; then
    value=$(awk '!/^[ \t]*#/ && NF && $2 != "/" { print }' /etc/fstab | tail -n 1)
    fail "\`$source\` is mounted at \`$place\` now, but \`/etc/fstab\` has no line for this directory. After the next start of gull, the directory would be empty.${value:+ The last line of the file is \`$value\`.}"
  fi
  (($(wc -l <<< "$line") == 1)) || fail "\`/etc/fstab\` has $(wc -l <<< "$line") lines for \`$place\`, but there should be only one. Open the file with \`sudoedit /etc/fstab\`, and delete the others."
  read -r value _ type options _ <<< "$line"
  [[ $value != /dev/@(sd|vd|hd|nvme|dm-)* ]] ||
    fail "The line in \`/etc/fstab\` uses the name \`$value\`. The kernel gives these names again at each start, so another disk could have this name one day. Use the UUID of the filesystem, which always stays the same."
  if [[ ,$options, == *,noauto,* && ,$options, != *,x-systemd.automount,* ]]; then
    fail "The line in \`/etc/fstab\` contains the option \`noauto\`. With this option, the filesystem is not mounted when gull starts."
  elif [[ ,$options, != *,nofail,* && ,$options, != *,noauto,* ]]; then
    fail "The line in \`/etc/fstab\` has the options \`${options:-none}\`, but \`nofail\` is not one of them. If the disk is missing one day, gull stops in the emergency mode, and nobody can log in."
  fi
  path=$(findmnt --fstab --evaluate -no SOURCE $place | head -n 1)
  [[ -e $path ]] ||
    fail "The line in \`/etc/fstab\` contains \`$value\`, but there is no such filesystem on gull. Because of \`nofail\`, \`mount\` does not report this. The filesystem that is mounted at \`$place\` now has the UUID \`$(blkid -s UUID -o value "$source")\`."
  [[ $path -ef $source ]] || fail "The line in \`/etc/fstab\` contains \`$value\`, which is \`$path\`. But the filesystem that is mounted at \`$place\` now is \`$source\`."
  value=$(findmnt --verify 2>&1 | grep -m 1 -E '\[E\]|parse error at')
  [[ -z $value ]] || fail "\`findmnt --verify\` finds a mistake in \`/etc/fstab\`: \`$(sed 's/^ *//' <<< "$value")\`"
  unit=$(systemd-escape --path --suffix=mount $place)
  # A mount made by hand has a unit too, but one without a file.
  [[ -n $(property "$unit" FragmentPath) && $(property "$unit" NeedDaemonReload) == no ]] ||
    fail "\`/etc/fstab\` has changed, but \`systemd\` has not read it again. So the unit \`$unit\` does not match your line yet. Run \`sudo systemctl daemon-reload\`."
  # Unmounted and mounted again by its name alone, where nobody else sees it.
  value=$(apart "umount $place && mount $place && findmnt -no SOURCE --mountpoint $place")
  [[ $value == "$source" ]] ||
    fail "The check has tried to mount \`$place\` with your line in \`/etc/fstab\`, but the result was not \`$source\`. The answer was: \`$(sed 's/^ *//' <<< "${value:-nothing}" | head -n 1)\`"

  stage "The archives are on the second disk"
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
    value="Some archives are missing in the directory \`$READINGS\`: $(some "${gone[@]}")."
    [[ ! -e $place/${gone[0]} ]] || value+=" The files are on the second disk, but the programs of the station look for them in the old directory. Create a symbolic link there for each of them."
    fail "$value"
  fi
  ((${#dangling[@]} == 0)) ||
    fail "In \`$READINGS\`, some links lead to files that do not exist: $(some "${dangling[@]}"). The first one points to \`$(readlink "$READINGS/${dangling[0]}")\`."
  if ((${#here[@]})); then
    value="Some archives in \`$READINGS\` are still on the main disk: $(some "${here[@]}")."
    [[ ! -e $place/${here[0]} ]] || value+=" There are copies on the second disk, but nobody uses them, and the archive job would write to the old files tonight. Replace the old files with links."
    fail "$value"
  fi
  # gzip data can only have been added at the end since the lesson was opened.
  while read -r sum size name; do
    [[ $(head -c "$size" "$READINGS/$name" | cksum) == "$sum $size" ]] || changed+=("$name")
  done < <(cat $sums 2>/dev/null)
  ((${#changed[@]} == 0)) ||
    fail "Some archives do not have the same contents as before the move: $(some "${changed[@]}"). The first one has $(stat -Lc %s "$READINGS/${changed[0]}") bytes now, and it had $(awk -v name="${changed[0]}" '$3 == name { print $2 }' $sums) bytes before. If the original is gone, choose \"Reset the machine\" in the menu above the terminal, and compare the files with \`cmp\` next time."

  stage "The archive job can use the second disk"
  if ! as station test -w $place; then
    below=$(apart "umount $place; stat -c %U $place")
    value="The archive job runs as \`station\`, but this account cannot create a file in \`$place\`. The top directory of the new filesystem belongs to \`$(owner $place)\`."
    [[ $below != station ]] || value+=" You have changed the owner of the directory that is covered by the mount. Run \`chown\` again, now that the filesystem is mounted."
    fail "$value"
  fi
  closed=($(as station find -L "$READINGS" -maxdepth 1 -type f -name '????-??.csv.gz' ! -writable -printf '%f\n' | sort))
  ((${#closed[@]} == 0)) ||
    fail "The archive job runs as \`station\`, but this account cannot write to $(some "${closed[@]}"). These files belong to \`$(stat -Lc %U:%G "$READINGS/${closed[0]}")\`. \`cp -a\` keeps the owner, and \`sudo chown station:station $place/*.csv.gz\` repairs it afterwards."
  name=$(date +%Y-%m).csv.gz
  path=$(readlink -m "$READINGS/$name")
  [[ $path == $place/* ]] ||
    fail "The archive for this month does not exist yet. The job will create it as \`$READINGS/$name\`. Without a link with this name, the new file would be on the main disk. Create the link now: \`sudo ln -s $place/$name $READINGS/\`."
  [[ $(property $service LoadState) == loaded ]] || fail "\`systemd\` cannot load the unit \`$service\`. \`systemctl status $service\` shows the reason."
  [[ $(property $service NeedDaemonReload) == no ]] ||
    fail "The files of the unit \`$service\` have changed, but \`systemd\` still uses the old version. Run \`sudo systemctl daemon-reload\`."
  if ! timeout 20 systemctl start $service 2>/dev/null; then
    systemctl stop $service
    fail "The check started \`$service\`, but the job failed with the result \`$(property $service Result)\`. The last line in the journal is: \`$(journalctl -q -u $service -n 1 -o cat)\`"
  fi
  wait_for 4 curl -fsS -m 2 http://127.0.0.1:8080/latest || fail "The API of the station does not answer any more. \`curl http://127.0.0.1:8080/latest\` fails."

  stage "Without the disk, the archive job does not start"
  # Either of these keeps the job from starting without the disk.
  value=$(systemctl show -p RequiresMountsFor -p Requires -p BindsTo -p Conditions -p Asserts $service)
  [[ $value =~ RequiresMountsFor=([^$'\n']*\ )?$place(/|\ |$|$'\n') || $value =~ (Requires|BindsTo)=[^$'\n']*$unit || $value =~ PathIsMountPoint=$place ]] ||
    fail "The unit \`$service\` does not say that it needs \`$place\`. So \`systemd\` would start the job even if the disk is missing. Add \`RequiresMountsFor=$place\` below \`[Unit]\` with \`sudo systemctl edit station-archive\`."

  try_backup
  below=$(apart "umount $place; ls -A $place")
  [[ -z $below ]] || note "The directory that is covered by the mount contains \`$(head -n 1 <<< "$below")\`. This uses space on the main disk, and nobody can see it. You can delete it after \`umount\`."
}

# Run the backup job on a copy of gull that is gone afterwards, as the check of lesson 10.1 does: a layer in memory lies over the
# real disk and takes everything that is written or deleted.
try_backup() {
  local module
  stage "A backup contains the archives themselves"
  [[ -x $job ]] || fail "The backup job \`$job\` does not exist, or it does not have the permission \`x\`."
  declare -fx stage fail note some on_a_copy
  export place job today=$(today)
  module=$(lsmod | grep -c '^overlay ')
  unshare --mount --pid --fork --kill-child bash -c on_a_copy ||
    fail "The check could not finish, because its copy of gull has disappeared. Your own backups have not changed. Try the check again."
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
    fail "The check could not create its copy of gull. Try it again. If it happens again, choose \"Reset the machine\" in the menu above the terminal."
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
  line=${line:+ Its last message was: \`$line\`}
  new=$(ls $gull$store/*"$today"* 2>/dev/null | head -n 1)
  [[ -s $new ]] || fail "The check started your backup job on a copy of gull. It ended with the status $code, but it has not made a backup.$line"
  tar -tvzf "$new" > $lab/list 2>/dev/null ||
    fail "The check started your backup job on a copy of gull. It ended with the status $code, but its backup is not complete, because \`tar\` cannot read it to the end.$line"
  for target in $(cd $gull$place && find . -name '*.csv.gz'); do
    n=$((n + 1))
    grep -qE "^-.* 3000 .*/${target##*/}\$" $lab/list || missing+=("${target##*/}")
  done
  if ((${#missing[@]})); then
    line=$(grep -m 1 "^l.*/${missing[0]} -> " $lab/list | sed 's|.*/\([^/]* -> .*\)|\1|')
    [[ -n $line ]] || fail "The check started your backup job on a copy of gull. Some archives are not in the backup: $(some "${missing[@]}")."
    fail "The check started your backup job on a copy of gull. The backup contains $( ((${#missing[@]} == n)) && echo "only links for all $n archives" || echo "only links for ${#missing[@]} of the $n archives"), for example \`$line\`. A link is only a short path, without any readings. Add the directory \`$place\` to the line with \`tar\`."
  fi
  note "On a copy of gull, your backup job has made a backup that contains all $n archives."
}
