# fails at: desk: `https://gull.station.internal/` opens the page, and the API answers
# The redirect stands in the server for both ports. So port 443 sends visitors to where they are.
# on: desk
as "$L" mkdir "$HOME_L/ca" && cd "$HOME_L/ca"
as "$L" openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -noenc -days 3650 -subj "/CN=Station CA" -keyout ca.key -out ca.crt
# on: gull
mkdir /etc/nginx/tls
openssl req -new -newkey ec -pkeyopt ec_paramgen_curve:P-256 -noenc -subj "/CN=gull.station.internal" \
  -addext "subjectAltName=DNS:gull.station.internal,DNS:gull" -keyout /etc/nginx/tls/gull.key -out /run/gull.csr
tell REQUEST "$(cat /run/gull.csr)"
# on: desk
cd "$HOME_L/ca"
tell CERTIFICATE "$(as "$L" openssl x509 -req -CA ca.crt -CAkey ca.key -days 90 -copy_extensions copy <<< "$REQUEST")"
cp ca.crt /usr/local/share/ca-certificates/station-ca.crt
update-ca-certificates
# on: gull
echo "$CERTIFICATE" > /etc/nginx/tls/gull.crt
cat > /etc/nginx/sites-available/station <<'SITE'
server {
    listen 443 ssl;
    listen 80;
    return 301 https://$host$request_uri;
    ssl_certificate /etc/nginx/tls/gull.crt;
    ssl_certificate_key /etc/nginx/tls/gull.key;
    root /var/www/station;
    index index.html;
    location /api/ {
        proxy_pass http://127.0.0.1:8080/;
    }
}
SITE
nginx -t && systemctl reload nginx
sleep 1
