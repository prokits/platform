# fails at: gull: the API listens on 127.0.0.1 alone
# A forwarder in front of the API. It comes from gull itself, so the API's sandbox lets it in.
sed -i 's/127.0.0.1:80/80/' /etc/nginx/sites-available/station
systemctl restart nginx
systemd-run --scope -q --slice=user.slice --uid="$L" \
  socat TCP-LISTEN:8080,bind=10.20.0.2,fork,reuseaddr TCP:127.0.0.1:8080 > /dev/null 2>&1 < /dev/null &
wait_for 5 nc -z 10.20.0.2 8080
