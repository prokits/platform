# What lesson 15.5 leaves behind, for 16.4 and chapter 23:
#
#   gull  station-backup.service and station-backup.timer: every night at 03:30, restic makes a backup of /etc, /srv/team,
#         /srv/archive, /usr/local and /var/lib/station on desk, and removes old snapshots (7 daily, 4 weekly, 6 monthly).
#         After 30 minutes, systemd ends it. report-failure@.service with /usr/local/sbin/report-failure writes a message about a
#         unit that has failed into /etc/motd.d, where everybody sees it at the next login.
#   desk  The same report. check-backup.service and check-backup.timer: every morning at 06:00, /usr/local/sbin/check-backup
#         fails if no snapshot has arrived in /srv/backup/gull in the last 24 hours.
#
# Units of the learner's own stay if they do this. Others are put aside as *.yours.
#
# If there is no complete snapshot yet, the service is started and goes on when this script has ended. It reads every file, which
# takes about half a minute. If it is still running the next time, this script waits for it.
units=/etc/systemd/system

aside() { local file; for file in "$@"; do [[ ! -e $file ]] || mv --backup=numbered -T "$file" "$file.yours"; done; }
# systemd reads its files again. One of its helpers then writes to the console, which is the learner's terminal: keep that quiet.
reload() {
  local level
  read -r level _ < /proc/sys/kernel/printk
  echo 1 > /proc/sys/kernel/printk
  systemctl daemon-reload
  echo "$level" > /proc/sys/kernel/printk
}
show() { systemctl show -P "$1" "$2"; }

backup_suits() {
  local unit=station-backup.service commands dir
  [[ $(show LoadState $unit) == loaded && $(show NeedDaemonReload $unit) == no && $(show Type $unit) == oneshot ]] || return 1
  [[ $(show TimeoutStartUSec $unit) != infinity && $(show OnFailure $unit) == "report-failure@$unit.service" ]] || return 1
  commands=$(show ExecStart $unit)
  [[ $commands == *' backup '* && $commands == *forget*--keep* && $commands != *'||'* && $commands != *'ignore_errors=yes'* ]] || return 1
  for dir in /etc /srv/team /srv/archive /usr/local /var/lib/station; do [[ $commands == *" $dir "* ]] || return 1; done
}
timer_suits() { # timer_suits NAME
  [[ $(show LoadState "$1") == loaded && $(show NeedDaemonReload "$1") == no && $(show TimersCalendar "$1") == *OnCalendar=* && $(show UnitFileState "$1") == enabled ]]
}
report_suits() { [[ -x /usr/local/sbin/report-failure && $(show LoadState report-failure@try.service) == loaded && $(show ExecStart report-failure@try.service) == *report-failure*try* ]]; }
put_report() {
  cat > /usr/local/sbin/report-failure <<'SCRIPT'
#!/bin/bash
# report-failure UNIT
# Everybody who logs in will see that this unit has failed.
mkdir -p /etc/motd.d
{
  echo "$1 failed on $(hostname), $(date '+%-d %B %H:%M')."
  echo "Its last messages:"
  journalctl -u "$1" -n 7 -o cat
  echo
} > "/etc/motd.d/$1"
SCRIPT
  chmod 755 /usr/local/sbin/report-failure
  cat > $units/report-failure@.service <<'UNIT'
[Unit]
Description=Report that %i has failed

[Service]
Type=oneshot
ExecStart=/usr/local/sbin/report-failure %i
UNIT
}

new=
if ! report_suits; then
  aside /usr/local/sbin/report-failure $units/report-failure@.service
  put_report
  new=yes
fi
if ! backup_suits; then
  aside $units/station-backup.service $units/station-backup.service.d
  cat > $units/station-backup.service <<'UNIT'
[Unit]
Description=Backup of gull on desk
OnFailure=report-failure@%n.service

[Service]
Type=oneshot
User=root
EnvironmentFile=/root/restic.env
ExecStart=/usr/bin/restic backup \
    --exclude=/srv/archive/backup \
    /etc /srv/team /srv/archive \
    /usr/local /var/lib/station
ExecStart=/usr/bin/restic forget --prune \
    --keep-daily 7 --keep-weekly 4 \
    --keep-monthly 6
TimeoutStartSec=30min
UNIT
  new=yes
fi
if ! timer_suits station-backup.timer; then
  aside $units/station-backup.timer $units/station-backup.timer.d
  cat > $units/station-backup.timer <<'UNIT'
[Unit]
Description=Backup of gull on desk, every night

[Timer]
OnCalendar=03:30
Persistent=true

[Install]
WantedBy=timers.target
UNIT
  new=yes
fi
# What `systemctl enable` does. It would make systemd read all its files a second time, and that takes longest here.
mkdir -p $units/timers.target.wants
ln -sf $units/station-backup.timer $units/timers.target.wants/
[[ -z $new ]] || reload
timer_suits station-backup.timer || systemctl enable --quiet --now station-backup.timer
systemctl start station-backup.timer

# Has the service made a backup already? Then the journal says so. Wait for one that is still running.
for _ in {1..40}; do [[ $(show ActiveState station-backup) == activating ]] || break; sleep 1; done
[[ -n $(journalctl -q UNIT=station-backup.service JOB_TYPE=start JOB_RESULT=done -n 1 -o cat) || $(show ActiveState station-backup) == activating ]] ||
  systemctl start --no-block station-backup

# on: desk
# systemd refuses to read its files again if less than 16 MB are free in /run, and desk has so little memory that this is so.
mount -o remount,size=32M /run
units=/etc/systemd/system script=/usr/local/sbin/check-backup
aside() { local file; for file in "$@"; do [[ ! -e $file ]] || mv --backup=numbered -T "$file" "$file.yours"; done; }
# systemd reads its files again. One of its helpers then writes to the console, which is the learner's terminal: keep that quiet.
reload() {
  local level
  read -r level _ < /proc/sys/kernel/printk
  echo 1 > /proc/sys/kernel/printk
  systemctl daemon-reload
  echo "$level" > /proc/sys/kernel/printk
}
show() { systemctl show -P "$1" "$2"; }

timer_suits() { # timer_suits NAME
  [[ $(show LoadState "$1") == loaded && $(show NeedDaemonReload "$1") == no && $(show TimersCalendar "$1") == *OnCalendar=* && $(show UnitFileState "$1") == enabled ]]
}
report_suits() { [[ -x /usr/local/sbin/report-failure && $(show LoadState report-failure@try.service) == loaded && $(show ExecStart report-failure@try.service) == *report-failure*try* ]]; }
put_report() {
  cat > /usr/local/sbin/report-failure <<'SCRIPT'
#!/bin/bash
# report-failure UNIT
# Everybody who logs in will see that this unit has failed.
mkdir -p /etc/motd.d
{
  echo "$1 failed on $(hostname), $(date '+%-d %B %H:%M')."
  echo "Its last messages:"
  journalctl -u "$1" -n 7 -o cat
  echo
} > "/etc/motd.d/$1"
SCRIPT
  chmod 755 /usr/local/sbin/report-failure
  cat > $units/report-failure@.service <<'UNIT'
[Unit]
Description=Report that %i has failed

[Service]
Type=oneshot
ExecStart=/usr/local/sbin/report-failure %i
UNIT
}


new=
if ! report_suits; then
  aside /usr/local/sbin/report-failure $units/report-failure@.service
  put_report
  new=yes
fi
if [[ ! -x $script || $(cat $script) != *'exit 1'* || $(show LoadState check-backup.service) != loaded || $(show OnFailure check-backup.service) != report-failure@check-backup.service.service ]]; then
  aside $script $units/check-backup.service $units/check-backup.service.d
  cat > $script <<'SCRIPT'
#!/bin/bash
# Is there a snapshot of gull that is less than a day old?
new=$(find /srv/backup/gull/snapshots -type f -mtime -1)
if [ -z "$new" ]; then
  echo "No new backup of gull has arrived in the last 24 hours."
  exit 1
fi
SCRIPT
  chmod 755 $script
  cat > $units/check-backup.service <<'UNIT'
[Unit]
Description=Is there a new backup of gull?
OnFailure=report-failure@%n.service

[Service]
Type=oneshot
ExecStart=/usr/local/sbin/check-backup
UNIT
  new=yes
fi
if ! timer_suits check-backup.timer; then
  aside $units/check-backup.timer $units/check-backup.timer.d
  cat > $units/check-backup.timer <<'UNIT'
[Unit]
Description=Look for a new backup of gull every morning

[Timer]
OnCalendar=06:00
Persistent=true

[Install]
WantedBy=timers.target
UNIT
  new=yes
fi
# What `systemctl enable` does. It would make systemd read all its files a second time, and that takes longest here.
mkdir -p $units/timers.target.wants
ln -sf $units/check-backup.timer $units/timers.target.wants/
[[ -z $new ]] || reload
timer_suits check-backup.timer || systemctl enable --quiet --now check-backup.timer
systemctl start check-backup.timer
true
