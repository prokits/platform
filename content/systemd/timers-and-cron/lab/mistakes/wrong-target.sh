# fails at: The timer is active, and it starts with the computer
# "timer.target" for "timers.target". systemctl makes the link and mentions the matter in one line.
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
WantedBy=timer.target
UNIT
crontab -u pat -l | sed '/--archive/d' | crontab -u pat -
systemctl enable --now station-archive.timer
