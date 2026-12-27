# Take the two programs away from cron. The third line of pat's crontab stays.
crontab -u pat -l | sed '/^@reboot.*station-/d' | crontab -u pat -
pkill -u pat -xf '/usr/local/bin/station-(collect|api)'

# An account nobody can log in to, and the readings for it.
id -u station >/dev/null 2>&1 || useradd --system --shell /usr/sbin/nologin station
chown -R station:station /var/lib/station/readings

cat > /etc/systemd/system/station-collect.service <<'UNIT'
[Unit]
Description=Weather station collector

[Service]
ExecStart=/usr/local/bin/station-collect
User=station
SupplementaryGroups=dialout
Restart=always
RestartSec=2

[Install]
WantedBy=multi-user.target
UNIT

cat > /etc/systemd/system/station-api.service <<'UNIT'
[Unit]
Description=Weather station API

[Service]
ExecStart=/usr/local/bin/station-api
ExecReload=/bin/kill -HUP $MAINPID
User=station
Restart=always
RestartSec=2

[Install]
WantedBy=multi-user.target
UNIT

# "enable" also makes systemd read the two files. "restart" replaces a copy that runs with older settings.
systemctl enable station-collect station-api
systemctl restart station-collect station-api
