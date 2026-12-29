# fails at: Nobody else has got a new right
setcap cap_net_bind_service=ep /usr/bin/socat1
sed -i '/^User=/a CapabilityBoundingSet=CAP_NET_BIND_SERVICE' /etc/systemd/system/station-line.service
systemctl daemon-reload
systemctl enable --now station-line
