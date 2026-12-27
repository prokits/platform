# fails at: It starts the archive at 00:05, every night
# logrotate's timer as the model, with its random part of an hour.
cat > /etc/systemd/system/station-archive.service <<'UNIT'
[Service]
Type=oneshot
User=station
ExecStart=/usr/local/bin/station-collect --archive
UNIT
sed 's/^OnCalendar=.*/OnCalendar=00:05/' /usr/lib/systemd/system/logrotate.timer > /etc/systemd/system/station-archive.timer
crontab -u pat -l | sed '/--archive/d' | crontab -u pat -
systemctl enable --now station-archive.timer
