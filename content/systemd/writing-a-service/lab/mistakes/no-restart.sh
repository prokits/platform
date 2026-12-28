# fails at: Both services come back after a crash
crontab -u pat -l | sed '/^@reboot/d' | crontab -u pat -
pkill -u pat station-
useradd --system --shell /usr/sbin/nologin station
chown -R station:station "$READINGS"
for name in station-collect station-api; do
  cat > /etc/systemd/system/$name.service <<UNIT
[Service]
ExecStart=/usr/local/bin/$name
User=station
SupplementaryGroups=dialout
# no Restart=
[Install]
WantedBy=multi-user.target
UNIT
done
sed -i 's/^# no Restart=$/Restart=always/' /etc/systemd/system/station-api.service
systemctl enable --now station-collect station-api
