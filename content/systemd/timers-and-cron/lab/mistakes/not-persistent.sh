# fails at: The archive runs later if gull was off at 00:05
cat > /etc/systemd/system/station-archive.service <<'UNIT'
[Service]
Type=oneshot
User=station
ExecStart=/usr/local/bin/station-collect --archive
UNIT
cat > /etc/systemd/system/station-archive.timer <<'UNIT'
[Timer]
OnCalendar=00:05
[Install]
WantedBy=timers.target
UNIT
crontab -u pat -l | sed '/--archive/d' | crontab -u pat -
systemctl enable --now station-archive.timer
