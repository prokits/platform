# fails at: desk: the tunnel to the API of gull is open
# The API is open to the whole network, and there is no tunnel.
sed -i 's/^api_listen.*/api_listen = 0.0.0.0:8080/' /etc/station/station.conf
printf '[Service]\nIPAddressAllow=10.20.0.0/24\n' > /etc/systemd/system/station-api.service.d/network.conf
systemctl daemon-reload
systemctl restart station-api
wait_for 5 nc -z 10.20.0.2 8080
tell MAST "$(cat /etc/ssh/ssh_known_hosts)"
# on: desk
echo "$MAST" >> "$HOME_L/.ssh/known_hosts"
printf '\nHost mast\n    ProxyJump gull\n' | as "$L" tee -a "$HOME_L/.ssh/config"
