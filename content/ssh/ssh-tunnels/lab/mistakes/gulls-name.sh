# fails at: desk: the tunnel to the API of gull is open
# The destination is the name gull. On gull, it leads to 127.0.1.1, but the API only listens on 127.0.0.1.
tell MAST "$(cat /etc/ssh/ssh_known_hosts)"
# on: desk
echo "$MAST" >> "$HOME_L/.ssh/known_hosts"
printf '\nHost mast\n    ProxyJump gull\n\nHost gull-api\n    HostName gull.station.internal\n    LocalForward 8080 gull:8080\n' | as "$L" tee -a "$HOME_L/.ssh/config"
as "$L" ssh -fN gull-api > /dev/null 2>&1 < /dev/null
