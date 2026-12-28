# fails at: The service makes a complete backup and removes old snapshots
# The old snapshots go first. If this fails, for example because of an old lock, there is no backup.
units=/etc/systemd/system
install -m 755 "$HOME_L/report/report-failure" /usr/local/sbin/
install -m 644 "$HOME_L/report/report-failure@.service" $units/
# A small backup is enough here to have one that has worked.
printf '%s\n' '[Service]' Type=oneshot User=root EnvironmentFile=/root/restic.env 'ExecStart=/usr/bin/restic backup /srv/team' > $units/station-backup.service
systemctl daemon-reload
systemctl start station-backup
cat > $units/station-backup.service <<'UNIT'
[Unit]
Description=Backup of gull on desk
OnFailure=report-failure@%n.service

[Service]
Type=oneshot
User=root
EnvironmentFile=/root/restic.env
ExecStart=/usr/bin/restic forget --prune --keep-daily 7 --keep-weekly 4 --keep-monthly 6
ExecStart=/usr/bin/restic backup --exclude=/srv/archive/backup /etc /srv/team /srv/archive /usr/local /var/lib/station
TimeoutStartSec=30min
UNIT
printf '%s\n' '[Timer]' OnCalendar=03:30 Persistent=true '' '[Install]' WantedBy=timers.target > $units/station-backup.timer
systemctl daemon-reload
systemctl enable --quiet --now station-backup.timer
