# fails at: cron does not start them any more
pkill -u pat station-
useradd --system --shell /usr/sbin/nologin station
chown -R station:station "$READINGS"
for name in station-collect station-api; do
  cat > /etc/systemd/system/$name.service <<UNIT
[Service]
ExecStart=/usr/local/bin/$name
User=station
SupplementaryGroups=dialout
Restart=always
[Install]
WantedBy=multi-user.target
UNIT
done
systemctl enable --now station-collect station-api
