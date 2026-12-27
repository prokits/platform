# fails at: The archive is a service that runs as station
# Ends well as long as there is nothing to pack.
cat > /etc/systemd/system/station-archive.service <<'UNIT'
[Service]
Type=oneshot
User=pat
ExecStart=/usr/local/bin/station-collect --archive
UNIT
cat > /etc/systemd/system/station-archive.timer <<'UNIT'
[Timer]
OnCalendar=00:05
Persistent=true
[Install]
WantedBy=timers.target
UNIT
crontab -u pat -l | sed '/--archive/d' | crontab -u pat -
systemctl enable --now station-archive.timer
