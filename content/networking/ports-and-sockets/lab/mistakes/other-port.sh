# fails at: gull: port 80 is open to other computers
# A forwarder that learner has started: the page opens at http://gull:8000/, as long as the terminal does.
systemd-run --scope -q --slice=user.slice --uid="$L" \
  socat TCP-LISTEN:8000,fork,reuseaddr TCP:127.0.0.1:80 > /dev/null 2>&1 < /dev/null &
wait_for 5 nc -z 127.0.0.1 8000
