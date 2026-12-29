# What lesson 11.3 leaves on the server: the station's page, open to the network, and no trace of the exercise with port
# 7001. The site may have grown in the meantime (chapter 13 adds the API and HTTPS), so only its address is touched.
site=/etc/nginx/sites-available/station
enabled=/etc/nginx/sites-enabled

nft delete table inet try 2> /dev/null

# Does nginx, and nobody else, answer at both addresses, and with something else than its own page? Later lessons ask from
# desk and on gull itself. So a site that listens on 10.20.0.2 alone, which the lesson accepts, becomes one for every
# address here.
suits() {
  local address
  for address in 127.0.0.1 10.20.0.2; do
    curl -s -m 5 "http://$address/" > /run/leaves-page && ! grep -q 'Welcome to nginx' /run/leaves-page || return 1
  done
  ! ss -Htlnp 'sport = 80' | grep -qv '"nginx"' && [[ $(systemctl is-active nginx) == active ]] && nginx -t -q 2> /dev/null
}

if ! suits; then
  # Something that was started by hand, and holds the port.
  for pid in $(ss -Htlnp 'sport = 80' | grep -v '"nginx"' | grep -oE 'pid=[0-9]+' | cut -d= -f2 | sort -u); do kill "$pid"; done
  ln -sfn ../sites-available/station $enabled/station
  rm -f $enabled/default
  # Of several lines for port 80 the first becomes `listen 80;`, and the others go.
  [[ -f $site ]] && awk '
    /^[ \t]*listen[ \t]+([^;#]*:)?80([ \t][^;]*)?;/ { if (!done++) print "    listen 80;"; next }
    { print }' $site > /run/site && cat /run/site > $site
  if ! grep -qs '^    listen 80;' $site || ! nginx -t -q 2> /dev/null; then
    cat > $site <<'SITE'
# The page of the weather station.
server {
    listen 80;
    server_name _;
    root /var/www/station;
    index index.html;
}
SITE
  fi
  systemctl restart nginx
fi
rm -f /run/leaves-page /run/site
true
