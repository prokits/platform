# The name in the description of the unit that has the deleted log open.
answer_whose() {
  systemctl show -p Description --value sensor-debug.service | sed -n 's/.*(\(.*\))$/\1/p'
  # Once the service is stopped, only the journal has its description.
  journalctl -q -u sensor-debug.service -o cat | sed -n 's/^Started .*(\(.*\))\.$/\1/p' | head -n 1
}

# In MB, as du -h rounds it.
answer_backups() {
  du -sm /var/backups/station | cut -f 1
}

store=/var/backups/station
job=/usr/local/sbin/station-backup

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

# Does the unpacker read it to the end? An empty file does not count either.
sound() { [[ -s $1 ]] && gzip -t "$1" 2>/dev/null; }

check_space() {
  local today name path pid size unit free line day n
  local -a good=() empty=() damaged=() lost=()
  today=$(today)

  stage "No deleted file takes up space any more"
  # On this disk, over 10 MB, without a name, and open somewhere.
  read -r pid size path < <(lsof -nP +L1 2>/dev/null |
    awk -v disk="$(stat -c %Hd,%Ld /)" '$6 == disk && $7 > 10485760 { print $2, $7, $10 }')
  if [[ -n $pid ]]; then
    unit=$(sed -n 's|.*/\(.*\.service\)$|\1|p' "/proc/$pid/cgroup")
    fail "The file \`$path\` was deleted, but it still takes up $((size / 1048576)) MB. The process $pid, which runs the program \`$(cat "/proc/$pid/comm")\`${unit:+ for the service \`$unit\`}, still has it open. The space is free when this process ends."
  fi

  stage "There are seven good backups, and one is from today"
  for path in $store/station-[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9].tar.gz; do
    [[ -e $path ]] || continue
    name=${path##*/station-} name=${name%.tar.gz}
    if [[ ! -s $path ]]; then
      empty+=("$name")
    # Whole when gull was started this morning, and not touched since: no need to read all of it again.
    elif (($(stat -c %Z "$path") < $(date -d "2027-01-05 08:57" +%s))) || sound "$path"; then
      good+=("$name")
    else
      damaged+=("$name")
    fi
  done
  # The six newest good ones from before today have to be there. From December there were good ones up to the 25th.
  n=6
  for name in "${good[@]}"; do [[ $name > 2026-12-25 && $name < $today ]] && n=$((n - 1)); done
  for ((day = 25; n > 0; day--, n--)); do
    [[ " ${good[*]} " == *" 2026-12-$day "* ]] || lost+=("station-2026-12-$day.tar.gz")
  done
  ((${#lost[@]} == 0)) ||
    fail "Some good backups that belong to the seven newest were deleted: $(some "${lost[@]}"). Now there are ${#good[@]} good and ${#empty[@]} empty files. There is no other copy of the deleted ones, so choose \"Reset the machine\" in the menu above the terminal, and begin again."
  ((${#empty[@]} == 0)) ||
    fail "Some of the files in \`$store\` are empty: ${#empty[@]} of $((${#good[@]} + ${#empty[@]} + ${#damaged[@]})). The newest empty one is from $(date -d "${empty[-1]}" "+%-d %B"). Delete the empty files before you count, because a rule that keeps seven files would keep them too."
  ((${#damaged[@]} == 0)) ||
    fail "The backup \`station-${damaged[-1]}.tar.gz\` is not complete, so nobody can use it. \`gzip -t\` says: \`$(gzip -t "$store/station-${damaged[-1]}.tar.gz" 2>&1 | grep . | head -n 1 | sed 's/^gzip: //; s|/.*/||')\`"
  [[ ${good[-1]} == "$today" ]] ||
    fail "There is no good backup from today. The newest good one is from $(date -d "${good[-1]}" "+%-d %B"). Run your job once with \`sudo station-backup\`, and look at its messages."
  line=$(tar -tzf "$store/station-$today.tar.gz" | grep -c "readings/$today.csv$\|station/station.conf$")
  ((line == 2)) || fail "The backup from today is not complete. It should contain the readings of today and the file \`station.conf\`. Look at the paths in the line with \`tar\`."
  ((${#good[@]} <= 7)) || fail "There are ${#good[@]} backups, and all of them are good. But only the seven newest should be left, so $((${#good[@]} - 7)) of them are too many. Has the last line of your job been reached?"

  stage "At least 300 MB are free"
  free=$(df --output=avail -B 1M / | tail -n 1)
  if ((free < 300)); then
    line=$(find / -xdev -type f -size +20M -newermt "2027-01-05 08:57" -not -path "$store/*" -printf ' There is a large new file: `%p` takes %k kB.\n' 2>/dev/null | head -n 1)
    fail "Only $((free)) MB are free on \`/\`.${line:- Look for the largest directories with \`du\` once more.}"
  fi

  try_job
}

# Run the job twice, on a copy of gull that is gone afterwards: a layer in memory lies over the real disk and takes
# everything that is written or deleted. Chapter 21 builds containers this way. leaves.sh asks this too.
try_job() {
  local module
  stage "The new job makes a backup and keeps the seven newest"
  [[ -f $job ]] || fail "There is no file \`$job\`. The new job needs exactly this name, because \`cron\` starts it under this name every night."
  [[ -x $job ]] || fail "The file \`$job\` cannot be run, because its mode is $(mode $job). It needs the permission \`x\`."
  grep -rqs "^[^#]*station-backup" /etc/crontab /etc/cron.* /var/spool/cron/crontabs /etc/systemd/system ||
    fail "Nothing starts \`$job\` at night any more. It is not in a table of \`cron\`, and there is no unit for it. The line was in the file \`/etc/cron.d/station-backup\`."
  declare -fx stage fail note some sound on_a_copy
  export store job today=$(today)
  module=$(lsmod | grep -c '^overlay ')
  unshare --mount --pid --fork --kill-child bash -c on_a_copy ||
    fail "The check could not finish, because its copy of gull has disappeared. Your own backups have not changed. Try the check again."
  # The copy goes with the last of its processes. Put the kernel's part of it away too, if nobody else had it.
  ((module)) || modprobe -r overlay 2>/dev/null
  true
}

on_a_copy() {
  local lab=/mnt gull=/mnt/gull code took line name n path
  local -a before after gone wrong

  # In here nobody else sees what is mounted. The readings are today's and 1 MB more, so that it is quick.
  mount -t tmpfs -o size=400M tmpfs $lab && mkdir $lab/{changes,work,gull} &&
    mount -t overlay -o lowerdir=/,upperdir=$lab/changes,workdir=$lab/work overlay $gull &&
    mount --rbind /dev $gull/dev && mount --rbind /sys $gull/sys && mount -t proc proc $gull/proc &&
    mount -t tmpfs tmpfs $gull/run && mount -t tmpfs tmpfs $gull/tmp && mkdir -m 1777 $gull/run/lock ||
    fail "The check could not create its copy of gull. Try it again. If it happens again, choose \"Reset the machine\" in the menu above the terminal."
  find $gull/var/lib/station/readings -type f -not -name "$today.csv" -delete
  find $gull/var/lib/station/readings -type l -delete
  head -c 1M /dev/urandom > $gull/var/lib/station/readings/2026-10.csv.gz
  # What it would say to the journal goes to a file, and nobody has to wait.
  rm $gull/usr/bin/{logger,sleep}
  printf '#!/bin/bash\necho "${@: -1}" >> /run/said\n' > $gull/usr/bin/logger
  printf '#!/bin/sh\n' > $gull/usr/bin/sleep
  chmod 755 $gull/usr/bin/{logger,sleep}

  # Nine good backups from before the bad nights, as on gull: the newest is eleven days old.
  stock() {
    rm -rf $gull$store && mkdir -m 700 $gull$store
    before=()
    for ((n = 19; n > 10; n--)); do
      name=station-$(date -d "$today - $n days" +%F).tar.gz
      tar -C $gull -czf $gull$store/$name etc/station
      touch -d "$(date -d "$today - $n days" +%F) 03:00" $gull$store/$name
      before+=("$name")
    done
    touch $lab/began
  }
  # As cron starts it. Sets code, line, after and wrong.
  run() {
    : > $gull/run/said
    timeout -k 1 8 chroot $gull env -i PATH=/usr/bin:/bin HOME=/root LOGNAME=root SHELL=/bin/sh \
      $job > $lab/output 2>&1 < /dev/null
    code=$?
    line=$(cat $lab/output $gull/run/said | grep -v 'Removing leading' | tail -n 1)
    line=${line:+ Its last message was: \`$line\`}
    after=() wrong=()
    for path in $gull$store/station-*.tar.gz; do
      [[ -e $path ]] || continue
      after+=("${path##*/}")
      sound "$path" || wrong+=("${path##*/}")
    done
  }
  # Which of the backups named first are not in the store any more?
  missing() {
    gone=()
    for name; do [[ -e $gull$store/$name ]] || gone+=("$name"); done
  }

  # A large file that the run has made and left, other than the backup.
  extra() { find $lab/changes -xdev -type f -size +100k -newer $lab/began -not -path "$lab/changes$store/station-*" | head -n 1; }

  stock
  run
  name=station-$today.tar.gz
  ((code != 124 && code != 137)) || fail "The check started your job with only a few files to pack, and it was still running after eight seconds. Does it wait for something?$line"
  [[ -e $gull$store/$name ]] || fail "The check started your job. It ended with the status $code, but it has not made the file \`$name\`.$line"
  ((${#wrong[@]} == 0)) || fail "The check started your job. It ended with the status $code, but the file \`${wrong[-1]}\` is not a complete archive. It has $(stat -c %s "$gull$store/${wrong[-1]}") bytes, and \`gzip -t\` reports an error.$line"
  tar -tzf $gull$store/$name > $lab/list
  for path in "readings/$today.csv" readings/2026-10.csv.gz station/station.conf; do
    grep -q "$path\$" $lab/list || fail "Your job has made a backup, but the file \`${path##*/}\` is not in it. Look at the paths in the line with \`tar\`."
  done
  missing "${before[@]: -6}"
  ((${#gone[@]} == 0)) ||
    fail "The check gave your job nine good backups, and the newest of them was from $(date -d "$today - 11 days" "+%-d %B"). The job added a new one. But then it deleted some that belong to the seven newest: $(some "${gone[@]}"). It should count the files, and not look at their age."
  ((${#after[@]} <= 7)) ||
    fail "The check gave your job nine good backups, and the job added a new one. Afterwards there were ${#after[@]} files, but only seven should be left. Does your job delete the old ones?"
  path=$(extra)
  [[ -z $path ]] || fail "Your job has made its backup, but it has also left the large file \`${path#"$lab/changes"}\` behind. This file takes up space until somebody deletes it."
  note "On a normal night, your job made a new backup and kept the six newest old ones."
  ((code == 0)) || note "The job did its work, but it ended with the status $code. Other programs will think that it has failed."

  stage "With a full disk, the job does no harm"
  stock
  # 200 kB are left: enough for the start of an archive, and for no more.
  mount -o remount,size=$(($(df --output=used -k $lab | tail -n 1) + 200))k $lab
  run
  ((code != 124 && code != 137)) || fail "The check filled the disk and started your job, and the job was still running after eight seconds. It should stop when \`tar\` reports an error, and not try again.$line"
  missing "${before[@]}"
  ((${#gone[@]} == 0)) ||
    fail "The disk was full, so your job could not make a new backup. But it has deleted old ones: $(some "${gone[@]}"). It should delete something only after the new backup is complete.$line"
  ((${#wrong[@]} == 0)) ||
    fail "The disk was full, so your job could not make a new backup. But it has left the file \`${wrong[-1]}\` with $(stat -c %s "$gull$store/${wrong[-1]}") bytes. This file looks like a backup, but nobody can use it. The archive should get its final name only when it is complete.$line"
  path=$(extra)
  [[ -z $path ]] || note "With a full disk, your job stopped, but it left the file \`${path#"$lab/changes"}\` behind. A line with \`trap\` would delete it."
  if ((code)); then
    note "With a full disk, your job kept the old backups and ended with the status $code, as it should.$line"
  else
    note "With a full disk, your job kept the old backups. But it ended with the status 0, so other programs will think that it was successful."
  fi
}
