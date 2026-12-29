# fails at: Nobody else has got a new right
sysctl -q net.ipv4.ip_unprivileged_port_start=17
sed -i '/^User=/a CapabilityBoundingSet=' /etc/systemd/system/station-line.service
systemctl daemon-reload
systemctl enable --now station-line
