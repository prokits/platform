# fails at: desk: `~/.ssh/config` describes this tunnel
# The tunnel is right, but it was typed by hand and is not in the settings.
tell MAST "$(cat /etc/ssh/ssh_known_hosts)"
# on: desk
echo "$MAST" >> "$HOME_L/.ssh/known_hosts"
printf '\nHost mast\n    ProxyJump gull\n' | as "$L" tee -a "$HOME_L/.ssh/config"
as "$L" ssh -fN -L 8080:127.0.0.1:8080 gull > /dev/null 2>&1 < /dev/null
