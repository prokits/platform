# fails at: The timer is active, and it starts with the computer
cat > /etc/systemd/system/station-archive.service <<'UNIT'
[Service]
Type=oneshot
User=station
ExecStart=/usr/local/bin/station-collect --archive
UNIT
cat > /etc/systemd/system/station-archive.timer <<'UNIT'
[Timer]
OnCalendar=*-*-* 00:05:00
Persistent=true
[Install]
WantedBy=timers.target
UNIT
crontab -u pat -l | sed '/--archive/d' | crontab -u pat -
systemctl enable station-archive.timer
