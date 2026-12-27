# The job. It has no [Install] section: a timer starts it, and nothing else.
cat > /etc/systemd/system/station-archive.service <<'UNIT'
[Unit]
Description=Archive old weather readings

[Service]
Type=oneshot
User=station
ExecStart=/usr/local/bin/station-collect --archive
UNIT

# The time. A timer starts the service of the same name.
cat > /etc/systemd/system/station-archive.timer <<'UNIT'
[Unit]
Description=Archive old weather readings every night

[Timer]
OnCalendar=*-*-* 00:05:00
Persistent=true

[Install]
WantedBy=timers.target
UNIT

# Take the job away from cron.
if table=$(crontab -u pat -l 2>/dev/null); then
  sed '/station-collect --archive/d' <<< "$table" | crontab -u pat -
fi

# "enable" also makes systemd read the two files, and "--now" starts the timer.
systemctl enable --now station-archive.timer
