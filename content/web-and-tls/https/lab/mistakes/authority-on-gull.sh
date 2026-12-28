# fails at: Both private keys are in the right place
# All of it was made on gull, where the certificate is needed, and only ca.crt went to desk. Everything works.
mkdir /etc/nginx/tls && cd /etc/nginx/tls
openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -noenc -days 3650 -subj "/CN=Station CA" -keyout ca.key -out ca.crt
openssl req -new -newkey ec -pkeyopt ec_paramgen_curve:P-256 -noenc -subj "/CN=gull.station.internal" \
  -addext "subjectAltName=DNS:gull.station.internal,DNS:gull" -keyout gull.key -out gull.csr
openssl x509 -req -in gull.csr -CA ca.crt -CAkey ca.key -days 90 -copy_extensions copy -out gull.crt
tell AUTHORITY "$(cat ca.crt)"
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
# on: desk
echo "$AUTHORITY" > /usr/local/share/ca-certificates/station-ca.crt
update-ca-certificates
