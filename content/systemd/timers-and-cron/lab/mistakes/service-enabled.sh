# fails at: The timer is active, and it starts with the computer
# The service enabled in place of a timer: the archive runs when gull starts.
cat > /etc/systemd/system/station-archive.service <<'UNIT'
[Service]
Type=oneshot
User=station
ExecStart=/usr/local/bin/station-collect --archive
[Install]
WantedBy=multi-user.target
UNIT
crontab -u pat -l | sed '/--archive/d' | crontab -u pat -
systemctl enable --now station-archive.service
