# fails at: desk: `ssh mast` logs in on mast
# A key with a passphrase, and no agent. The learner types the passphrase each time, and the check cannot.
tell MAST "$(cat /etc/ssh/ssh_known_hosts)"
# on: desk
echo "$MAST" >> "$HOME_L/.ssh/known_hosts"
printf '\nHost mast\n    ProxyJump gull\n\nHost gull-api\n    HostName gull.station.internal\n    LocalForward 8080 127.0.0.1:8080\n' | as "$L" tee -a "$HOME_L/.ssh/config"
as "$L" ssh -fN gull-api > /dev/null 2>&1 < /dev/null
as "$L" ssh-keygen -q -p -P '' -N 'tern and plover' -f "$HOME_L/.ssh/id_ed25519"
