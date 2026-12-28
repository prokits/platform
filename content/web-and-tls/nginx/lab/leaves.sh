# What lesson 13.2 leaves on the server: whatever begins with /api/ goes to the station's API, which stays on loopback and is
# told who has asked, and everything else is a file. A site that does this stays as it is. In one that does not, the API's
# part is put in order, and what a later lesson has added (HTTPS, a redirect) stays. If that does not help, the whole file is
# written anew.
site=/etc/nginx/sites-available/station
enabled=/etc/nginx/sites-enabled

# The site for trying things out has done its work, and a copy of a reading is none.
rm -f $enabled/try
rm -rf /var/www/station/api
grep -q '"/api/latest"' /var/www/station/status.js || sed -i -E 's|fetch\([^)]*\)|fetch("/api/latest")|' /var/www/station/status.js

# The API, where chapter 8 has left it. nc may still sit in its place.
api() { ss -Htlnp 'sport = 8080' | awk '$4 != "127.0.0.1:8080" || !/"station-api"/ { bad = 1 } END { exit bad || !NR }'; }
if ! api; then
  sed -i -E 's/^api_listen.*/api_listen = 127.0.0.1:8080/' /etc/station/station.conf
  for pid in $(ss -Htlnp 'sport = 8080' | grep -v '"station-api"' | grep -oE 'pid=[0-9]+' | cut -d= -f2 | sort -u); do kill "$pid"; done
  systemctl reset-failed station-api 2> /dev/null
  systemctl restart station-api
  wait_for 5 curl -fsS -m 2 http://127.0.0.1:8080/health
fi

# What a visitor gets for a path, at one of gull's two addresses. HTTPS is followed.
get() { curl -skL -m 5 --connect-to "::$1:" "http://gull$2"; }
works() {
  local address
  nginx -t -q 2> /dev/null && systemctl is-active -q nginx || return 1
  for address in 127.0.0.1 10.20.0.2; do
    [[ $(get $address /) == *'Weather station'* && $(get $address /api/health) == ok && $(get $address /api/nothing) == 'not found' ]] || return 1
  done
  [[ $(get 10.20.0.2 /apix) != 'not found' ]]
}
told() { nginx -T 2> /dev/null | grep -qE '^[^#]*proxy_set_header[[:space:]]+X-Forwarded-For[[:space:]]'; }

if ! works; then
  # Take every location that has to do with the API out of the file, and put the right one into each server with files.
  [[ -f $site ]] && awk '
    function braces(line) { sub(/#.*/, "", line); return gsub(/{/, "", line) - gsub(/}/, "", line) }
    !inside && /^[ \t]*location[ \t]/ { inside = 1; block = ""; from = depth }
    inside {
      block = block $0 "\n"; depth += braces($0)
      if (depth == from) { inside = 0; if (block !~ /:8080/ && block !~ /location[ \t]+[^{]*\/api/) printf "%s", block }
      next
    }
    /^[ \t]*root[ \t]+\/var\/www\/station/ { files = 1 }
    { was = depth; depth += braces($0) }
    was == 1 && depth == 0 && files {
      print "\n    location /api/ {\n        proxy_pass http://127.0.0.1:8080/;"
      print "        proxy_set_header Host $host;\n        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;\n    }"
      files = 0
    }
    { print }' $site > /run/site && cp $site /run/site.before && cat /run/site > $site
  ln -sfn ../sites-available/station $enabled/station
  nginx -t -q 2> /dev/null && systemctl restart nginx
fi
if ! works; then
  rm -f $enabled/default
  cat > $site <<'SITE'
# The weather station: its page, and its API below /api/.
server {
    listen 80;
    server_name _;
    root /var/www/station;
    index index.html;

    location /api/ {
        proxy_pass http://127.0.0.1:8080/;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
SITE
  systemctl restart nginx
fi
if ! told; then
  # The learner's own site, without the headers: later lessons want to know who has asked.
  cp $site /run/site.before
  sed -i -E '/^[^#]*proxy_set_header[[:space:]]+(Host|X-Forwarded-For)[[:space:]]/d
    s/^([[:space:]]*)proxy_pass[[:space:]].*/&\n\1proxy_set_header Host $host;\n\1proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;/' $site
  nginx -t -q 2> /dev/null || cat /run/site.before > $site
  systemctl reload nginx
fi
rm -f /run/site /run/site.before
true
