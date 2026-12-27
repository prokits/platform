# fails at: cron no longer runs it
cat > /etc/systemd/system/station-archive.service <<'UNIT'
[Service]
Type=oneshot
User=station
ExecStart=/usr/local/bin/station-collect --archive
UNIT
cat > /etc/systemd/system/station-archive.timer <<'UNIT'
[Timer]
OnCalendar=00:05
Persistent=true
[Install]
WantedBy=timers.target
UNIT
systemctl enable --now station-archive.timer
