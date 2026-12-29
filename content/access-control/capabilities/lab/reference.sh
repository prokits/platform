# The program keeps running as station. systemd gives it one part of the rights of root, and takes away the possibility to get another one.
install -d /etc/systemd/system/station-line.service.d
cat > /etc/systemd/system/station-line.service.d/override.conf <<'END'
[Service]
AmbientCapabilities=CAP_NET_BIND_SERVICE
CapabilityBoundingSet=CAP_NET_BIND_SERVICE
END
systemctl daemon-reload
systemctl enable --now station-line
wait_for 5 bash -c 'ss -Htln "sport = :17" | grep -q .'
