# The real backup is not made again here, because this would take too long. The check looks at your last run in the journal, and
# at the snapshot that has arrived on desk. After that, it starts the service twice with a stand-in in the place of restic.
# The stand-in makes no backup. It writes down how it was called, and the second time it fails, as restic does when desk
# cannot be reached. So the check sees what your service does then, however you have written it.
#
# On desk, the check changes the dates of the files in the repository for a moment. First only the newest snapshot is from today,
# as after a normal night. Then all of them are three days old, and `check-backup` has to notice it.

UNIT=station-backup.service
NOTES=/dev/shm/check-restic

# look UNIT: what systemd knows about it, all in one question, because each question takes a fifth of a second.
declare -A IS
look() {
  local key value
  IS=()
  while IFS='=' read -r key value; do IS[$key]+=${IS[$key]:+ }$value; done < <(systemctl show -p LoadState,ActiveState,NeedDaemonReload,UnitFileState,Type,Result,OnFailure,InvocationID,ExecStart,ExecMainStatus,TimeoutStartUSec,RuntimeMaxUSec,Unit,TimersCalendar,Persistent "$1")
}
# A time span as systemd writes it ("1h 30min"), in seconds. -1 stands for no limit.
seconds() { [[ $1 == infinity || -z $1 ]] && echo -1 || systemd-analyze timespan "$1" | sed -nE 's/^ *(μs|us): ([0-9]+)[0-9]{6}$/\2/p;' | grep . || echo 0; }
# What systemd says about a line that it does not understand, from the last time it read the file.
ignored() { journalctl -q -b -t systemd -o cat -g "/${1//./\\.}:[0-9]+: " | tail -n 1 | sed 's|.*/||'; }
# The last message of a unit's own program.
last_words() { journalctl -q -b _SYSTEMD_UNIT="$1" -o cat -n 1 | cut -c 1-160; }

stand_in() {
  cat > $NOTES.sh <<'STAND_IN'
#!/bin/bash
# A stand-in for restic, for one check of the course. It makes no backup and only writes down how it was called.
{ printf 'repository=%s' "${RESTIC_REPOSITORY:-$RESTIC_REPOSITORY_FILE}"; printf '\t%s' "$@"; echo; } >> /dev/shm/check-restic
[[ ! -e /dev/shm/check-restic.fail || " $* " != *" backup "* ]] || { echo "Fatal: the check of the course has stopped this backup"; exit 1; }
STAND_IN
  chmod 755 $NOTES.sh
  mount --bind $NOTES.sh "$(readlink -f "$(command -v restic)")"
}
away() {
  umount -l "$(readlink -f "$(command -v restic)")"
  rm -f $NOTES $NOTES.sh $NOTES.fail
  systemctl stop $UNIT
  systemctl reset-failed $UNIT 'report-failure@*'
  if [[ -d /run/check-motd ]]; then rm -rf /etc/motd.d; mv /run/check-motd /etc/motd.d; else rm -rf /etc/motd.d; fi
} 2> /dev/null
# try: start the service with the stand-in, and wait until it has ended.
try() {
  : > $NOTES && chmod 666 $NOTES
  timeout 10 systemctl start $UNIT > /dev/null 2>&1
  for _ in {1..20}; do look $UNIT; [[ ${IS[ActiveState]} != @(active|activating) ]] && break; sleep 0.2; done
  echo "${IS[InvocationID]}" >> /run/check-restic.ids
}
# Which directories does it back up? One line for each. The word after an option such as --exclude is no directory.
backed_up() {
  local -a words
  local word skip i
  while IFS=$'\t' read -ra words; do
    [[ $'\t'$(printf '%s\t' "${words[@]:1}") == *$'\tbackup\t'* ]] || continue
    skip=
    for ((i = 1; i < ${#words[@]}; i++)); do
      word=${words[i]}
      [[ -z $skip ]] || { [[ $skip != --files-from ]] || cat "$word"; skip=; continue; }
      case $word in
        --files-from=*) cat "${word#*=}" ;;
        --files-from | --exclude | -e | --iexclude | --exclude-file | --exclude-if-present | --tag | --host | -H | -r | --repo | -p | --password-file | -o | --option | --time) skip=$word ;;
        /*) [[ $word == / ]] && echo / || echo "${word%/}" ;;
      esac
    done
  done < $NOTES
}

check_nightly() {
  local gone value run from=0 to dir where calls limit took name
  gone=" If you had already done this part, you have probably reloaded the page. A reload keeps only the home directories on both computers, so the rest has to be done again."

  stage "The service makes a complete backup and removes old snapshots"
  look $UNIT
  [[ ${IS[LoadState]} != not-found ]] || fail "There is no service \`station-backup\` on gull.$gone"
  [[ ${IS[LoadState]} == loaded ]] || fail "systemd cannot use the file \`station-backup.service\`. It says: \`$(ignored $UNIT)\`"
  [[ ${IS[NeedDaemonReload]} == no ]] || fail "You have changed a file of the service \`station-backup\`, but systemd still uses the old version. Run \`sudo systemctl daemon-reload\`."
  [[ ${IS[ActiveState]} != activating ]] || fail "A backup is running at the moment. Wait until it has finished, and then check again. If desk does not answer because you have paused its SSH server, let the server continue first."
  [[ ${IS[ActiveState]} != failed ]] || fail "The last backup has failed. Look at its messages with \`sudo journalctl -u station-backup\`, solve the problem, and start the service again."
  run=$(journalctl -q UNIT=$UNIT JOB_TYPE=start JOB_RESULT=done -o json | jq -r '.INVOCATION_ID + " " + .__REALTIME_TIMESTAMP' | grep -vFf <(cat /run/check-restic.ids 2> /dev/null; echo none) | tail -n 1)
  [[ -n $run ]] || fail "The service exists, but it has not made a backup yet. Start it once with \`sudo systemctl start station-backup\`, so that a new snapshot arrives on desk."
  to=$((${run#* } / 1000000))
  from=$(journalctl -q INVOCATION_ID="${run% *}" -o json | jq -r .__REALTIME_TIMESTAMP | head -n 1)
  from=$((${from:-${run#* }} / 1000000))
  took=$((to - from))

  rm -rf /run/check-motd
  [[ ! -d /etc/motd.d ]] || cp -a /etc/motd.d /run/check-motd
  trap away EXIT
  stand_in || fail "The check could not put its stand-in in the place of \`restic\`. Try it again."
  try
  calls=$(cut -f 2- $NOTES)
  grep -qE '(^|[[:space:]])backup([[:space:]]|$)' <<< "$calls" || fail "The service does not run \`restic backup\`."
  [[ -z $(cut -f 1 $NOTES | grep -vx 'repository=') && $calls != *--repo* && ! $calls =~ (^|[[:space:]])-r ]] &&
    fail "The service starts \`restic\`, but \`restic\` does not get the address of the repository. The settings are in the file \`/root/restic.env\`, and systemd reads them if the unit contains the line \`EnvironmentFile=/root/restic.env\`."
  value=$(backed_up)
  for dir in /etc /srv/team /srv/archive /usr/local /var/lib/station; do
    awk -v dir=$dir '$0 == "/" || $0 == dir || (length && index(dir, $0 "/") == 1) { found = 1 } END { exit !found }' <<< "$value" || fail "The service does not back up \`$dir\`. Add this directory to the command with \`restic backup\`."
  done
  grep -E '(^|[[:space:]])forget([[:space:]]|$)' <<< "$calls" | grep -qE '(^|[[:space:]])(--keep-|-[lHdwmy])' ||
    fail "The service makes a backup, but it does not remove old snapshots. It needs a second command, \`restic forget\` with your policy, or the repository on desk grows every night."
  [[ $(grep -nE '(^|[[:space:]])backup([[:space:]]|$)' <<< "$calls" | head -n 1 | cut -d : -f 1) -lt $(grep -nE '(^|[[:space:]])forget([[:space:]]|$)' <<< "$calls" | head -n 1 | cut -d : -f 1) ]] ||
    fail "The service removes old snapshots before it makes the new one. If the removal fails, for example because of an old lock, there is no new backup in this night. Change the order of the two commands."
  [[ ${IS[Result]} == success ]] || fail "Both commands of the service have worked, but the service has still failed. Its last message is: \`$(last_words $UNIT)\`"
  [[ $calls == *prune* ]] || note "Your service removes old snapshots only from the list. Their data stay on desk until you run \`restic prune\`, or until you add the option \`--prune\` to \`restic forget\`."

  stage "The timer starts the backup every night"
  name=station-backup.timer
  value=${IS[UnitFileState]}
  look $name
  if [[ ${IS[LoadState]} != loaded ]]; then
    [[ $value != enabled ]] || fail "You have enabled the service, so gull makes a backup at each start of the computer, but not every night. For this, the service needs a timer, \`$name\`."
    fail "There is no timer \`$name\` on gull."
  fi
  [[ ${IS[NeedDaemonReload]} == no ]] || fail "You have changed the file \`$name\`, but systemd still uses the old version. Run \`sudo systemctl daemon-reload\`, and restart the timer."
  [[ ${IS[Unit]} == "$UNIT" ]] || fail "The timer \`$name\` starts \`${IS[Unit]}\`, and not \`$UNIT\`."
  value=$(sed -nE 's/^[^=]*OnCalendar=([^;]*) ; next_elapse=.*/\1/p' <<< "${IS[TimersCalendar]}")
  [[ -n $value ]] || fail "The timer \`$name\` does not contain a time of the day. It needs a line with \`OnCalendar=\` in the section \`[Timer]\`."
  systemd-analyze calendar --iterations=8 "$value" 2> /dev/null | sed -nE 's/^ *(Next elapse|Iteration #[0-9]+): //p' | date -u -f - +%s |
    awk 'NR > 1 && $1 - last > 86400 { bad = 1 } { last = $1 } END { exit bad || NR != 8 }' ||
    fail "The timer uses the time \`$value\`, so it does not start every night. Test your expression with \`systemd-analyze calendar\`."
  [[ ${IS[UnitFileState]} == enabled ]] || fail "The timer \`$name\` is not enabled, so it is gone after the next restart of gull."
  [[ ${IS[ActiveState]} == active ]] || fail "The timer \`$name\` is enabled, but it is not running at the moment. So the first backup would only be made after the next restart of gull."
  [[ ${IS[Persistent]} == yes ]] || fail "If gull is switched off at the time of the backup, this backup is lost. With \`Persistent=true\` in the section \`[Timer]\`, the timer makes up for it at the next start."

  stage "If the backup fails, you see a message at the next login on gull"
  touch $NOTES.fail
  rm -rf /etc/motd.d
  try
  [[ ${IS[ActiveState]} == failed ]] || {
    value=$(systemctl cat $UNIT | grep -E '^ExecStart=' | grep -m 1 backup)
    [[ $value =~ ^ExecStart=[@:+!]*- ]] && fail "The backup has failed, but the service still reports a success. The reason is the \`-\` directly after \`ExecStart=\`. It tells systemd to ignore the failure of this command."
    fail "The check has made \`restic backup\` fail, but the service still reports a success. The exit status of \`restic\` is lost on the way to systemd, for example because of \`|| true\`, or because another command runs after it in a shell."
  }
  ! grep -qE '(^|[[:space:]])forget([[:space:]]|$)' $NOTES || fail "The check has made \`restic backup\` fail, but the service has still run \`restic forget\` after it. Give each command its own line with \`ExecStart=\`. Then systemd stops after the first command that fails."
  for _ in {1..25}; do grep -rqs . /etc/motd.d && break; sleep 0.2; done
  if ! grep -rqs . /etc/motd.d; then
    value=${IS[OnFailure]}
    if [[ -z $value ]]; then
      name=$(ignored $UNIT)
      [[ $name != *OnFailure* ]] || fail "systemd ignores your line with \`OnFailure=\`, because it is in the wrong section. It belongs in the section \`[Unit]\`."
      fail "The service has failed, but nobody gets a message, because the unit does not contain a line with \`OnFailure=\`."
    fi
    name=${value%% *}
    look "$name"
    [[ ${IS[LoadState]} == loaded ]] || fail "The unit names \`$name\` in the line with \`OnFailure=\`, but there is no such unit on gull. Is the file \`report-failure@.service\` in \`/etc/systemd/system\`?"
    [[ ${IS[ExecMainStatus]} != 203 ]] || fail "systemd has started \`$name\`, but it could not run the script. Is \`report-failure\` in \`/usr/local/sbin\`, and is it executable?"
    fail "The backup has failed, but there is no message in \`/etc/motd.d\`. Look at the unit for the report with \`systemctl status $name\`."
  fi
  grep -rqs station-backup /etc/motd.d || fail "There is a message in \`/etc/motd.d\`, but it does not say that \`station-backup\` has failed. The line in the unit should be \`OnFailure=report-failure@%n.service\`, because systemd replaces \`%n\` with the name of the unit."

  stage "If the backup hangs, systemd ends it"
  value=${IS[TimeoutStartUSec]}
  [[ ${IS[Type]} == oneshot ]] || value=${IS[RuntimeMaxUSec]}
  limit=$(seconds "$value")
  if ((limit < 0)) && ! systemctl cat $UNIT | grep -qE '^ExecStart=.*\btimeout\b'; then
    name=$(ignored $UNIT)
    [[ $name != *Timeout* ]] || fail "systemd ignores your line with the time limit. It says: \`$name\`"
    fail "There is no time limit for the service. If desk accepts the connection but never answers, the backup waits for ever, and no backup is made in the following nights either."
  fi
  ((limit < 0 || limit < 86400)) || fail "The time limit of the service is \`$value\`. This is a day or more, so a backup that hangs would block the backup of the next night."
  ((limit < 0 || limit > took + 5)) || fail "The time limit of the service is \`$value\`, but your last backup needed $took seconds. systemd would end good backups too. Choose a longer time."

  tell STARTED "$from"
}

# on: desk

REPOSITORY=/srv/backup/gull
declare -A IS
look() {
  local key value
  IS=()
  while IFS='=' read -r key value; do IS[$key]+=${IS[$key]:+ }$value; done < <(systemctl show -p LoadState,ActiveState,NeedDaemonReload,UnitFileState,ExecStart,ExecMainStatus "$1")
}
OLD=/run/check-times

check_nightly() {
  local unit=check-backup.service timer=check-backup.timer script=/usr/local/sbin/check-backup value
  last_words() { journalctl -q -b _SYSTEMD_UNIT="$1" -o cat -n 1 | cut -c 1-160; }
  # days_ago N [FILE]: the files of the repository are N days older, but not this one. The directories keep their dates.
  days_ago() { DAYS=$1 NOT=$2 perl -0ne 'chomp; my ($time, $file) = split / /, $_, 2; $time -= 86400 * $ENV{DAYS}; utime $time, $time, $file unless $file eq $ENV{NOT}' $OLD; }
  back() {
    [[ ! -s $OLD ]] || perl -0ne 'chomp; my ($time, $file) = split / /, $_, 2; utime $time, $time, $file' $OLD
    rm -f $OLD
    systemctl reset-failed $unit 'report-failure@*'
    rm -rf /etc/motd.d
    [[ ! -d /run/check-motd ]] || mv /run/check-motd /etc/motd.d
  } 2> /dev/null

  stage "desk: the new backup has arrived"
  value=$(find $REPOSITORY/snapshots -type f -printf '%T@\n' 2> /dev/null | sort -n | tail -n 1)
  ((${value%.*} + 120 > STARTED)) 2> /dev/null || fail "Your service on gull has finished, but there is no new snapshot in \`$REPOSITORY\` on desk. Does it use the settings from \`/root/restic.env\`?"

  stage "desk: a new backup is enough for \`check-backup\`"
  look $unit
  [[ ${IS[LoadState]} != not-found ]] || fail "There is no service \`check-backup\` on desk yet. You find the file \`$unit\` in the directory \`~/report\` on desk."
  [[ ${IS[LoadState]} == loaded ]] || fail "systemd on desk cannot use the file \`$unit\`. Look at it with \`systemctl status check-backup\`."
  [[ ${IS[NeedDaemonReload]} == no ]] || fail "The files of \`check-backup\` on desk have changed, but systemd still uses the old version. Run \`sudo systemctl daemon-reload\` there."
  if [[ ${IS[ExecStart]} == *$script* ]]; then
    [[ -e $script ]] || fail "The script \`$script\` does not exist on desk yet. The service \`check-backup\` starts it."
    [[ -x $script ]] || fail "The script \`$script\` is not executable, so systemd cannot start it."
    [[ $(head -c 2 $script) == '#!' ]] || fail "The script \`$script\` does not begin with \`#!/bin/bash\`, so systemd does not know which program should run it."
  fi
  rm -rf /run/check-motd
  [[ ! -d /etc/motd.d ]] || cp -a /etc/motd.d /run/check-motd
  trap back EXIT
  find $REPOSITORY -type f -printf '%T@ %p\0' > $OLD
  value=$(find $REPOSITORY/snapshots -type f -printf '%T@ %p\n' | sort -n | tail -n 1 | cut -d ' ' -f 2-)
  days_ago 3 "$value"
  if ! timeout 12 systemctl start $unit > /dev/null 2>&1; then
    look $unit
    [[ $(cat $script 2> /dev/null) != *'-mtime +'* ]] || fail "\`check-backup\` fails, although a new backup has arrived. Your script looks for snapshots that are older than a day. There are always some of them, because your policy keeps old snapshots. Look for a new one instead, with \`-mtime -1\`."
    [[ ${IS[ExecMainStatus]} != 126 && ${IS[ExecMainStatus]} != 127 ]] || fail "The script \`check-backup\` uses a command that does not exist. Its last message is: \`$(last_words $unit)\`"
    fail "There is a new backup on desk, but \`check-backup\` still fails with the exit status ${IS[ExecMainStatus]}. It should end with the status 0 if there is a snapshot that is less than a day old.$(value=$(last_words $unit); [[ -z $value ]] || echo " Its last message is: \`$value\`")"
  fi

  stage "desk: \`check-backup\` notices when no new backup has arrived"
  days_ago 3
  rm -rf /etc/motd.d
  timeout 12 systemctl start $unit > /dev/null 2>&1
  look $unit
  if [[ ${IS[ActiveState]} != failed ]]; then
    value=$(cat $script 2> /dev/null)
    [[ ! $value =~ -(ctime|cmin|newerc) ]] || fail "The check has set the time of the snapshots back by three days, but your script looks at a different time, the \`ctime\`. Use \`-mtime\`, which is the time of the last change of the contents."
    [[ $value == *'-type f'* || $value != *find* ]] || fail "The check has set the time of all snapshots back by three days, but \`check-backup\` still reports a success. Perhaps \`find\` has found the directory \`snapshots\` itself. Its date also changes when a file is deleted, so add \`-type f\`."
    fail "The check has set the time of all snapshots back by three days, but \`check-backup\` still reports a success. If there is no snapshot from the last 24 hours, the script should end with \`exit 1\`."
  fi
  for _ in {1..25}; do grep -rqs check-backup /etc/motd.d && break; sleep 0.2; done
  grep -rqs check-backup /etc/motd.d || {
    look report-failure@$unit.service
    [[ ${IS[LoadState]} == loaded ]] || fail "\`check-backup\` has noticed that the backup is missing, but the message has not been written, because desk does not have the file \`report-failure@.service\` in \`/etc/systemd/system\`."
    [[ -x /usr/local/sbin/report-failure ]] || fail "\`check-backup\` has noticed that the backup is missing, but the message has not been written, because desk does not have the script \`/usr/local/sbin/report-failure\`."
    fail "\`check-backup\` has noticed that the backup is missing, but there is no message in \`/etc/motd.d\` on desk. Look at \`systemctl status 'report-failure@*'\`."
  }

  stage "desk: the check runs every morning"
  look $timer
  [[ ${IS[LoadState]} == loaded ]] || fail "There is no timer \`$timer\` on desk, so nobody starts the check. You find the file in the directory \`~/report\`."
  [[ ${IS[UnitFileState]} == enabled ]] || fail "The timer \`$timer\` on desk is not enabled, so it is gone after the next restart of desk."
  [[ ${IS[ActiveState]} == active ]] || fail "The timer \`$timer\` on desk is enabled, but it is not running at the moment."
}
