# The authority is on desk, in ~/ca. If you have made one, it is used again. One whose key has a passphrase that only you know is
# put aside, because nobody can type it here.
# on: desk
dir=$HOME_L/ca
[ -d "$dir" ] || install -d -o "$L" -g "$L" -m 700 "$dir"
cd "$dir"
half=$(openssl pkey -in ca.key -passin pass: -pubout 2> /dev/null)
if [ -z "$half" ] || [ "$half" != "$(openssl x509 -in ca.crt -noout -pubkey 2> /dev/null)" ]; then
  for file in ca.key ca.crt; do [ ! -e $file ] || mv $file $file.yours; done
  as "$L" openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -noenc -days 3650 -subj "/CN=Station CA" \
    -addext "keyUsage=critical,keyCertSign,cRLSign" -keyout ca.key -out ca.crt
fi

# gull makes its private key itself, and keeps it. With it comes the request: the public half and the names.
# on: gull
mkdir -p /etc/nginx/tls
openssl req -new -newkey ec -pkeyopt ec_paramgen_curve:P-256 -noenc -subj "/CN=gull.station.internal" \
  -addext "subjectAltName=DNS:gull.station.internal,DNS:gull" -keyout /etc/nginx/tls/gull.key -out "$HOME_L/gull.csr"
tell REQUEST "$(cat "$HOME_L/gull.csr")"

# desk reads the request before it signs. Without -copy_extensions the names would be left out.
# on: desk
cd "$HOME_L/ca"
echo "$REQUEST" | as "$L" tee gull.csr > /dev/null
openssl req -in gull.csr -noout -text | grep -E 'Subject:|DNS:'
as "$L" openssl x509 -req -in gull.csr -CA ca.crt -CAkey ca.key -days 90 -copy_extensions copy -out gull.crt
tell CERTIFICATE "$(cat gull.crt)"

# desk trusts the authority from now on, for every program and not only for curl. A setting that switches checking off goes.
cp ca.crt /usr/local/share/ca-certificates/station-ca.crt
update-ca-certificates
[ ! -e "$HOME_L/.curlrc" ] || sed -i -E '/^[[:space:]]*-*(insecure|k)[[:space:]]*$/d' "$HOME_L/.curlrc"

# Two servers: one for port 80, which only sends people on, and one for port 443, with all that the site had.
# on: gull
echo "$CERTIFICATE" > /etc/nginx/tls/gull.crt
cat > /etc/nginx/sites-available/station <<'SITE'
server {
    listen 80;
    server_name gull.station.internal gull;
    return 301 https://$host$request_uri;
}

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
nginx -t && systemctl reload-or-restart nginx
sleep 1

# on: desk
as "$L" curl -sS -i https://gull.station.internal/api/latest
as "$L" curl -sS -I http://gull/api/latest
