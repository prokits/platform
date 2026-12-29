# fails at: The program has no other right of root
sed -i '/^User=/a AmbientCapabilities=CAP_NET_BIND_SERVICE CAP_SYS_ADMIN' /etc/systemd/system/station-line.service
systemctl daemon-reload
systemctl enable --now station-line
