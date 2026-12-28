# fails at: gull: your private key is not there
# The key was taken along to gull, so that `ssh mast` works from there. The rest is as it should be.
tell MAST "$(cat /etc/ssh/ssh_known_hosts)"
# on: desk
echo "$MAST" >> "$HOME_L/.ssh/known_hosts"
printf '\nHost mast\n    ProxyJump gull\n\nHost gull-api\n    HostName gull.station.internal\n    LocalForward 8080 127.0.0.1:8080\n' | as "$L" tee -a "$HOME_L/.ssh/config"
as "$L" ssh -fN gull-api > /dev/null 2>&1 < /dev/null
as "$L" scp -q "$HOME_L/.ssh/id_ed25519" gull:.ssh/ > /dev/null 2>&1 < /dev/null
