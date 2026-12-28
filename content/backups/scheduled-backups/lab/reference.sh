# gull: the report first, because the backup names it. Both files lie in your home directory.
units=/etc/systemd/system
install -m 755 "$HOME_L/report/report-failure" /usr/local/sbin/
install -m 644 "$HOME_L/report/report-failure@.service" $units/

# The backup. The second command only runs if the first one has succeeded. After 30 minutes, systemd ends whatever hangs.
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
cat > $units/station-backup.timer <<'UNIT'
[Unit]
Description=Backup of gull on desk, every night

[Timer]
OnCalendar=03:30
Persistent=true

[Install]
WantedBy=timers.target
UNIT
systemctl daemon-reload
systemctl enable --quiet --now station-backup.timer

# The first complete backup. It reads every file, so it takes about half a minute.
systemctl start station-backup

# desk: the same report, and a check that looks for the success and not for the failure.
# on: desk
units=/etc/systemd/system
install -m 755 "$HOME_L/report/report-failure" /usr/local/sbin/
install -m 644 "$HOME_L/report/report-failure@.service" "$HOME_L/report/check-backup.service" "$HOME_L/report/check-backup.timer" $units/
cat > /usr/local/sbin/check-backup <<'SCRIPT'
#!/bin/bash
# Is there a snapshot of gull that is less than a day old?
new=$(find /srv/backup/gull/snapshots -type f -mtime -1)
if [ -z "$new" ]; then
  echo "No new backup of gull has arrived in the last 24 hours."
  exit 1
fi
SCRIPT
chmod 755 /usr/local/sbin/check-backup
systemctl daemon-reload
systemctl enable --quiet --now check-backup.timer
systemctl start check-backup
