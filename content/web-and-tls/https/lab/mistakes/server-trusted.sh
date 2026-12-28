# fails at: desk: it trusts the authority that has signed
# gull's certificate went on desk's list, and not the authority. curl is content, until the certificate is renewed.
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
as "$L" openssl x509 -req -CA ca.crt -CAkey ca.key -days 90 -copy_extensions copy -out gull.crt <<< "$REQUEST"
tell CERTIFICATE "$(cat gull.crt)"
cp gull.crt /usr/local/share/ca-certificates/gull.crt
update-ca-certificates
# on: gull
echo "$CERTIFICATE" > /etc/nginx/tls/gull.crt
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
nginx -t && systemctl reload nginx
sleep 1
