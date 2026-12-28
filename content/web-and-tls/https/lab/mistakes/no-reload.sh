# fails at: gull: at port 443 it shows a certificate
# All the files are right, `nginx -t` is happy, and nobody has told the nginx that is running.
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
# on: gull
echo "$CERTIFICATE" > /etc/nginx/tls/gull.crt
sleep 1
cat > /etc/nginx/sites-available/station <<'SITE'
server {
    listen 80;
    return 301 https://$host$request_uri;
}
server {
    listen 443 ssl;
    ssl_certificate /etc/nginx/tls/gull.crt;
    ssl_certificate_key /etc/nginx/tls/gull.key;
    root /var/www/station;
    index index.html;
    location /api/ {
        proxy_pass http://127.0.0.1:8080/;
    }
}
SITE
nginx -t
