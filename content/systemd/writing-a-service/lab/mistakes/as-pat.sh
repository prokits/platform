# fails at: Both programs run with the account station
crontab -u pat -l | sed '/^@reboot/d' | crontab -u pat -
pkill -u pat station-
for name in station-collect station-api; do
  cat > /etc/systemd/system/$name.service <<UNIT
[Service]
ExecStart=/usr/local/bin/$name
User=pat
SupplementaryGroups=dialout
Restart=always
[Install]
WantedBy=multi-user.target
UNIT
done
useradd --system --shell /usr/sbin/nologin station
systemctl enable --now station-collect station-api
