# fails at: The display gets its line
setcap cap_net_bind_service=ep /usr/local/bin/station-line
systemctl enable --now station-line
