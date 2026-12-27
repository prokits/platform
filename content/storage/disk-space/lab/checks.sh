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

  stage "No deleted file takes up room"
  # On this disk, over 10 MB, without a name, and open somewhere.
  read -r pid size path < <(lsof -nP +L1 2>/dev/null |
    awk -v disk="$(stat -c %Hd,%Ld /)" '$6 == disk && $7 > 10485760 { print $2, $7, $10 }')
  if [[ -n $pid ]]; then
    unit=$(sed -n 's|.*/\(.*\.service\)$|\1|p' "/proc/$pid/cgroup")
    fail "\`$path\` has no name any more and still takes $((size / 1048576)) MB: PID $pid, \`$(cat "/proc/$pid/comm")\`${unit:+ of \`$unit\`}, has it open."
  fi

  stage "Seven backups, all good, today's among them"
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
    fail "Good backups are gone that belong to the seven newest: $(some "${lost[@]}"). What is left: ${#good[@]} good, ${#empty[@]} empty. There is no copy: only \"Reset the machine\" in the terminal's menu brings them back."
  ((${#empty[@]} == 0)) ||
    fail "${#empty[@]} of the $((${#good[@]} + ${#empty[@]} + ${#damaged[@]})) backups are empty, the newest from $(date -d "${empty[-1]}" "+%-d %B")."
  ((${#damaged[@]} == 0)) ||
    fail "\`station-${damaged[-1]}.tar.gz\` is not whole: \`$(gzip -t "$store/station-${damaged[-1]}.tar.gz" 2>&1 | grep . | head -n 1 | sed 's/^gzip: //; s|/.*/||')\`"
  [[ ${good[-1]} == "$today" ]] ||
    fail "There is no backup from today. The newest good one is from $(date -d "${good[-1]}" "+%-d %B")."
  line=$(tar -tzf "$store/station-$today.tar.gz" | grep -c "readings/$today.csv$\|station/station.conf$")
  ((line == 2)) || fail "Today's backup does not hold both today's readings and \`station.conf\`."
  ((${#good[@]} <= 7)) || fail "${#good[@]} backups are there. All are good, and that is $((${#good[@]} - 7)) more than seven."

  stage "At least 300 MB are free"
  free=$(df --output=avail -B 1M / | tail -n 1)
  if ((free < 300)); then
    line=$(find / -xdev -type f -size +20M -newermt "2027-01-05 08:57" -not -path "$store/*" -printf ' `%p` is new and takes %k kB.\n' 2>/dev/null | head -n 1)
    fail "$((free)) MB are free on \`/\`.$line"
  fi

  try_job
}

# Run the job twice, on a copy of gull that is gone afterwards: a layer in memory lies over the real disk and takes
# everything that is written or deleted. Chapter 21 builds containers this way. leaves.sh asks this too.
try_job() {
  local module
  stage "The job makes a good backup and keeps the seven newest"
  [[ -f $job ]] || fail "There is no file \`$job\`."
  [[ -x $job ]] || fail "\`$job\` has the mode $(mode $job). Nobody can run it."
  grep -rqs "^[^#]*station-backup" /etc/crontab /etc/cron.* /var/spool/cron/crontabs /etc/systemd/system ||
    fail "Nothing starts \`$job\` at night any more: no table of cron has it, and no unit."
  declare -fx stage fail note some sound on_a_copy
  export store job today=$(today)
  module=$(lsmod | grep -c '^overlay ')
  unshare --mount --pid --fork --kill-child bash -c on_a_copy ||
    fail "The check has lost its copy of gull before it was done. Your backups are as they were."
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
    fail "The check could not set up its copy of gull."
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
    line=${line:+ Its last words: \`$line\`}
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
  ((code != 124 && code != 137)) || fail "The job was still running after eight seconds, though it had little to pack.$line"
  [[ -e $gull$store/$name ]] || fail "The job ended with status $code, and there is no \`$name\`.$line"
  ((${#wrong[@]} == 0)) || fail "The job ended with status $code and left \`${wrong[-1]}\` with $(stat -c %s "$gull$store/${wrong[-1]}") bytes. \`gzip -t\` does not get to its end.$line"
  tar -tzf $gull$store/$name > $lab/list
  for path in "readings/$today.csv" readings/2026-10.csv.gz station/station.conf; do
    grep -q "$path\$" $lab/list || fail "The job made a backup, and \`${path##*/}\` is not in it."
  done
  missing "${before[@]: -6}"
  ((${#gone[@]} == 0)) ||
    fail "Nine good backups were there, the newest from $(date -d "$today - 11 days" "+%-d %B"). The job added today's and left ${#after[@]}. Of the seven newest it has deleted $(some "${gone[@]}")."
  ((${#after[@]} <= 7)) ||
    fail "Nine good backups were there, and the job added today's. Now there are ${#after[@]}, where seven should be left."
  path=$(extra)
  [[ -z $path ]] || fail "The job is done, and has left \`${path#"$lab/changes"}\` on the disk beside its backup. That takes room until somebody deletes it."
  note "The job took one good backup from today and kept the six before it."
  ((code == 0)) || note "It has done its work, and ended with status $code all the same. Whoever starts it takes that for a failure."

  stage "With a full disk it does no harm"
  stock
  # 200 kB are left: enough for the start of an archive, and for no more.
  mount -o remount,size=$(($(df --output=used -k $lab | tail -n 1) + 200))k $lab
  run
  ((code != 124 && code != 137)) || fail "With a full disk the job was still running after eight seconds.$line"
  missing "${before[@]}"
  ((${#gone[@]} == 0)) ||
    fail "The disk was full and the job could make no backup. It has deleted $(some "${gone[@]}") all the same.$line"
  ((${#wrong[@]} == 0)) ||
    fail "The disk was full. The job has left \`${wrong[-1]}\` with $(stat -c %s "$gull$store/${wrong[-1]}") bytes: it has the name of a backup and is none.$line"
  path=$(extra)
  [[ -z $path ]] || note "With a full disk it stops and leaves \`${path#"$lab/changes"}\`, which takes the last of the room until the next night."
  if ((code)); then
    note "With a full disk it ended with status $code.$line"
  else
    note "With a full disk it ended with status 0. Whoever starts it takes that for success."
  fi
}
