# fails at: It starts the archive at 00:05, every night
cat > /etc/systemd/system/station-archive.service <<'UNIT'
[Service]
Type=oneshot
User=station
ExecStart=/usr/local/bin/station-collect --archive
UNIT
cat > /etc/systemd/system/station-archive.timer <<'UNIT'
[Timer]
OnCalendar=*:05
Persistent=true
[Install]
WantedBy=timers.target
UNIT
crontab -u pat -l | sed '/--archive/d' | crontab -u pat -
systemctl enable --now station-archive.timer
