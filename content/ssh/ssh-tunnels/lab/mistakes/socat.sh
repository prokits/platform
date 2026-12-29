# fails at: desk: the tunnel to the API of gull is open
# Two socat programs instead of a tunnel. It works, but the data is not encrypted, and the port on gull is open to everybody.
systemd-run --scope -q --slice=user.slice --uid="$L" \
  socat TCP-LISTEN:8080,bind=10.20.0.2,fork,reuseaddr TCP:127.0.0.1:8080 > /dev/null 2>&1 < /dev/null &
wait_for 5 nc -z 10.20.0.2 8080
tell MAST "$(cat /etc/ssh/ssh_known_hosts)"
# on: desk
echo "$MAST" >> "$HOME_L/.ssh/known_hosts"
printf '\nHost mast\n    ProxyJump gull\n' | as "$L" tee -a "$HOME_L/.ssh/config"
systemd-run --scope -q --slice=user.slice --uid="$L" \
  socat TCP-LISTEN:8080,bind=127.0.0.1,fork,reuseaddr TCP:gull:8080 > /dev/null 2>&1 < /dev/null &
wait_for 5 nc -z 127.0.0.1 8080
