# after: networking/dns networking/ports-and-sockets
# The station's page is open to the network then, and desk finds gull. What this lesson adds is a second site, `try`, to try
# things on before the real one is touched. It lies in sites-available, and nobody has switched it on.
available=/etc/nginx/sites-available enabled=/etc/nginx/sites-enabled

# Whoever comes back may have left in the middle: with the mistake in `try` that the lesson asks for, or with nc in the
# place of the API.
if [[ -e $enabled/try ]] && ! nginx -t -q 2> /dev/null; then
  rm -f $enabled/try $available/try
  nginx -t -q 2> /dev/null && systemctl restart nginx
fi
if ! systemctl is-active -q station-api; then
  for pid in $(ss -Htlnp 'sport = 8080' | grep '"nc"' | grep -oE 'pid=[0-9]+' | cut -d= -f2 | sort -u); do kill "$pid"; done
  systemctl start station-api
fi

[[ -e $available/try ]] || cat > $available/try <<'SITE'
# A website for experiments.
server {
    listen 80;
    server_name try;
    # Give up if a program does not answer within 15 seconds.
    proxy_read_timeout 15s;

    location / {
        return 200 "This is the site try.\n";
    }
    location /a/ {
        proxy_pass http://127.0.0.1:8080;
    }
    location /b/ {
        proxy_pass http://127.0.0.1:8080/;
    }
}
SITE
true

# on: desk
[ -d "$HOME_L" ]
