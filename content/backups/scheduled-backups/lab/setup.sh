# after: backups/restore networking/dns ssh/ssh-basics backups/tar-and-rsync backups/restic
# The files that the lesson gives to the learner, in ~/report on both computers. They install them themselves.
# on: gull
give "$HOME_L/report/report-failure" 755 <<'SCRIPT'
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
give "$HOME_L/report/report-failure@.service" <<'UNIT'
[Unit]
Description=Report that %i has failed

[Service]
Type=oneshot
ExecStart=/usr/local/sbin/report-failure %i
UNIT

# on: desk
# systemd refuses to read its files again if less than 16 MB are free in /run, and desk has so little memory that this is so.
mount -o remount,size=32M /run
give "$HOME_L/report/report-failure" 755 <<'SCRIPT'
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
give "$HOME_L/report/report-failure@.service" <<'UNIT'
[Unit]
Description=Report that %i has failed

[Service]
Type=oneshot
ExecStart=/usr/local/sbin/report-failure %i
UNIT
give "$HOME_L/report/check-backup.service" <<'UNIT'
[Unit]
Description=Is there a new backup of gull?
OnFailure=report-failure@%n.service

[Service]
Type=oneshot
ExecStart=/usr/local/sbin/check-backup
UNIT
give "$HOME_L/report/check-backup.timer" <<'UNIT'
[Unit]
Description=Look for a new backup of gull every morning

[Timer]
OnCalendar=06:00
Persistent=true

[Install]
WantedBy=timers.target
UNIT
true
