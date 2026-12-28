# fails at: desk: `ssh mast` logs in to mast
# The entries are right, but nobody has logged in to mast yet, so ssh still asks about the host key.
# on: desk
printf '\nHost mast\n    ProxyJump gull\n\nHost gull-api\n    HostName gull.station.internal\n    LocalForward 8080 127.0.0.1:8080\n' | as "$L" tee -a "$HOME_L/.ssh/config"
as "$L" ssh -fN gull-api > /dev/null 2>&1 < /dev/null
