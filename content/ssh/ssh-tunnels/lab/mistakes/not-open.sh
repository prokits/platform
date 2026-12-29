# fails at: desk: the tunnel to the API of gull is open
# The entries are right, but nobody has opened the tunnel.
tell MAST "$(cat /etc/ssh/ssh_known_hosts)"
# on: desk
echo "$MAST" >> "$HOME_L/.ssh/known_hosts"
printf '\nHost mast\n    ProxyJump gull\n\nHost gull-api\n    HostName gull.station.internal\n    LocalForward 8080 127.0.0.1:8080\n' | as "$L" tee -a "$HOME_L/.ssh/config"
