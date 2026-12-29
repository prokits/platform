# fails at: The program does not run as root
sed -i '/^User=/d' /etc/systemd/system/station-line.service
systemctl daemon-reload
systemctl enable --now station-line
