# fails at: gull: the network cannot reach the API
# Somebody opened the API to the network first, then made the tunnel, and forgot to close the API again.
sed -i 's/^api_listen.*/api_listen = 0.0.0.0:8080/' /etc/station/station.conf
printf '[Service]\nIPAddressAllow=10.20.0.0/24\n' > /etc/systemd/system/station-api.service.d/network.conf
systemctl daemon-reload
systemctl restart station-api
wait_for 5 nc -z 10.20.0.2 8080
tell MAST "$(cat /etc/ssh/ssh_known_hosts)"
# on: desk
echo "$MAST" >> "$HOME_L/.ssh/known_hosts"
printf '\nHost mast\n    ProxyJump gull\n\nHost gull-api\n    HostName gull.station.internal\n    LocalForward 8080 127.0.0.1:8080\n' | as "$L" tee -a "$HOME_L/.ssh/config"
as "$L" ssh -fN gull-api > /dev/null 2>&1 < /dev/null
