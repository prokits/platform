# fails at: gull: nginx offers the page of the station on this port
# The same at port 80, with sudo. http://gull/ opens on desk, until somebody ends this process.
systemd-run --scope -q --slice=user.slice \
  socat TCP-LISTEN:80,bind=10.20.0.2,fork,reuseaddr TCP:127.0.0.1:80 > /dev/null 2>&1 < /dev/null &
wait_for 5 nc -z 10.20.0.2 80
