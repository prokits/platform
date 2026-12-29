# fails at: Each program runs once, as a service of its own
# The crontab is right for the next start. Until then the copies that cron started go on.
crontab -u pat -l | sed '/^@reboot/d' | crontab -u pat -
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
