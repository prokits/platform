# fails at: The collector can store readings, today and tomorrow
# Works until midnight, when the collector has to make a new file.
crontab -u pat -l | sed '/^@reboot/d' | crontab -u pat -
pkill -u pat station-
useradd --system --shell /usr/sbin/nologin station
chown station:station "$READINGS/$(today).csv"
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
