# What lesson 13.4 leaves behind: an authority on desk, in ~/ca/ca.key and ~/ca/ca.crt, and desk's trust in it. On gull a key
# and a certificate for gull.station.internal and gull, in /etc/nginx/tls, the page and the API at port 443, and port 80,
# which sends everybody there.
#
# What works stays as it is, whatever its files are called. After a reload of the page only the authority is left, and it is
# used again. Each private key is made on the computer that needs it, here too: only the request and the certificate travel.

# on: desk
# As learner, but without their ~/.curlrc: later lessons ask without it.
get() { as "$L" curl -q -s -m 8 "$@"; }
# With "-k" the same questions, whoever has signed.
serves() {
  local name
  for name in gull.station.internal gull; do
    [[ $(get -o /dev/null -w '%{http_code} %{redirect_url}' "http://$name/api/health") =~ ^30[18]\ https://gull(\.station\.internal)?/api/health$ ]] &&
      [[ $(get "$@" "https://$name/" "https://$name/api/health") == *'Weather station'*$'\n'ok* ]] || return 1
  done
}
opens() { as "$L" openssl pkey -in "$1" -passin pass: -pubout 2> /dev/null; }

if serves; then
  tell HTTPS done
else
  dir=$HOME_L/ca
  [[ -d $dir ]] || install -d -o "$L" -g "$L" -m 700 "$dir"
  # Good is an authority whose key opens without a passphrase, belongs to the certificate, and lasts another year.
  half=$(opens "$dir/ca.key")
  if [[ -z $half || $half != "$(openssl x509 -in "$dir/ca.crt" -noout -pubkey 2> /dev/null)" ]] ||
    ! openssl x509 -in "$dir/ca.crt" -noout -checkend 31536000 > /dev/null ||
    [[ $(openssl x509 -in "$dir/ca.crt" -noout -ext basicConstraints 2> /dev/null) != *CA:TRUE* ]]; then
    for file in ca.key ca.crt; do [[ ! -e $dir/$file ]] || mv "$dir/$file" "$dir/$file.yours"; done
    as "$L" openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -noenc -days 3650 -subj '/CN=Station CA' \
      -addext 'keyUsage=critical,keyCertSign,cRLSign' -keyout "$dir/ca.key" -out "$dir/ca.crt" 2> /dev/null
  fi

  # Is desk's trust all that is missing? Then gull stays as it is.
  leaf=$(timeout 8 openssl s_client -connect gull:443 -servername gull.station.internal < /dev/null 2> /dev/null | openssl x509 2> /dev/null)
  if serves -k && openssl verify -CAfile "$dir/ca.crt" -verify_hostname gull <<< "$leaf" > /dev/null 2>&1 &&
    openssl verify -CAfile "$dir/ca.crt" -verify_hostname gull.station.internal <<< "$leaf" > /dev/null 2>&1; then
    tell HTTPS untrusted
  fi
fi

# on: gull
if [[ -z $HTTPS ]]; then
  key=/etc/nginx/tls/gull.key
  mkdir -p "${key%/*}"
  openssl pkey -in $key -passin pass: -noout 2> /dev/null ||
    openssl genpkey -algorithm EC -pkeyopt ec_paramgen_curve:P-256 -out $key 2> /dev/null
  chown root:root $key
  chmod 600 $key
  tell REQUEST "$(openssl req -new -key $key -subj /CN=gull.station.internal -addext 'subjectAltName=DNS:gull.station.internal,DNS:gull')"
fi

# on: desk
if [[ $HTTPS != done ]]; then
  dir=$HOME_L/ca
  [[ -z $REQUEST ]] || tell CERTIFICATE "$(as "$L" openssl x509 -req -CA "$dir/ca.crt" -CAkey "$dir/ca.key" -days 90 -copy_extensions copy <<< "$REQUEST" 2> /dev/null)"

  # What `update-ca-certificates` does for one new authority. It goes through all the others again for that, and takes 4 to
  # 10 seconds, each time that a later lesson is opened.
  list=/etc/ssl/certs mine=/usr/local/share/ca-certificates/station-ca.crt n=0
  install -m 644 "$dir/ca.crt" $mine
  ln -sfn $mine $list/station-ca.pem
  name=$(openssl x509 -in $mine -noout -hash)
  while [[ -e $list/$name.$n && $(readlink $list/$name.$n) != station-ca.pem ]]; do n=$((n + 1)); done
  ln -sfn station-ca.pem "$list/$name.$n"
  grep -qF "$(sed -n 3p $mine)" $list/ca-certificates.crt || cat $mine >> $list/ca-certificates.crt
fi

# on: gull
if [[ -z $HTTPS ]]; then
  echo "$CERTIFICATE" > /etc/nginx/tls/gull.crt
  # Other sites that say something about HTTPS. nginx would take the first one that it reads.
  for file in /etc/nginx/sites-enabled/* /etc/nginx/conf.d/*.conf; do
    [[ -e $file && ${file##*/} != station ]] && grep -qE '^[^#]*(\b443\b|ssl|return[[:space:]]+30)' "$file" || continue
    [[ -L $file ]] && rm "$file" || mv "$file" "/etc/nginx/sites-available/${file##*/}.off"
  done
  cat > /etc/nginx/sites-available/station <<'SITE'
# Port 80 sends everybody on to the same address with HTTPS.
server {
    listen 80;
    server_name gull.station.internal gull;
    return 301 https://$host$request_uri;
}

# The weather station: its page, and its API below /api/.
server {
    listen 443 ssl;
    server_name gull.station.internal gull;
    ssl_certificate     /etc/nginx/tls/gull.crt;
    ssl_certificate_key /etc/nginx/tls/gull.key;

    root /var/www/station;
    index index.html;

    location /api/ {
        proxy_pass http://127.0.0.1:8080/;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
SITE
  ln -sfn ../sites-available/station /etc/nginx/sites-enabled/station
  if ! nginx -t -q 2> /dev/null; then echo "nginx does not take the site of 13.4: $(nginx -t 2>&1 | head -n 1)"; exit 1; fi
  systemctl reload-or-restart nginx
fi

# on: desk
if [[ $HTTPS != done ]]; then
  # The new worker needs a moment after the reload. If desk is still not content, the list is made by the book.
  answers() { as "$L" curl -q -sf -m 5 -o /dev/null https://gull.station.internal/api/health; }
  answers || { sleep 0.5; answers; } || { sleep 2; answers; } || update-ca-certificates --fresh > /dev/null 2>&1
fi
true
