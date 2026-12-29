# fails at: The display gets its line
sed -i '/^User=/a CapabilityBoundingSet=CAP_NET_BIND_SERVICE' /etc/systemd/system/station-line.service
systemctl daemon-reload
systemctl enable --now station-line
