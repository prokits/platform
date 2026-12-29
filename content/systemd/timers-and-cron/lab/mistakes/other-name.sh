# fails at: The archive is a service that runs as station
cat > /etc/systemd/system/archive.service <<'UNIT'
[Service]
Type=oneshot
User=station
ExecStart=/usr/local/bin/station-collect --archive
UNIT
cat > /etc/systemd/system/archive.timer <<'UNIT'
[Timer]
OnCalendar=00:05
Persistent=true
[Install]
WantedBy=timers.target
UNIT
crontab -u pat -l | sed '/--archive/d' | crontab -u pat -
systemctl enable --now archive.timer
