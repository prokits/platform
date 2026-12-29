# fails at: The service starts again after a restart of gull
sed -i '/^User=/a AmbientCapabilities=CAP_NET_BIND_SERVICE\nCapabilityBoundingSet=CAP_NET_BIND_SERVICE' /etc/systemd/system/station-line.service
systemctl daemon-reload
systemctl start station-line
