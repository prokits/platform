# Whatever begins with /api/ goes to the station's API, and everything else is a file below /var/www/station. The slash at
# the end of proxy_pass takes the place of /api/, so that the API is asked for /latest. The two headers tell it which name
# the visitor asked for, and who the visitor is.
cat > /etc/nginx/sites-available/station <<'SITE'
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
ln -sfn ../sites-available/station /etc/nginx/sites-enabled/station

# The site for trying things out has done its work. Its file stays.
rm -f /etc/nginx/sites-enabled/try

# The script asks the server that the page came from, and the API stays on gull's loopback.
sed -i -E 's|fetch\([^)]*\)|fetch("/api/latest")|' /var/www/station/status.js
rm -rf /var/www/station/api
if ! grep -q '^api_listen = 127.0.0.1:8080' /etc/station/station.conf; then
  sed -i -E 's/^api_listen.*/api_listen = 127.0.0.1:8080/' /etc/station/station.conf
  systemctl restart station-api
fi
systemctl start station-api

# First the test, then the reload. If nginx is not running, a reload has nobody to go to.
nginx -t && systemctl reload-or-restart nginx
sleep 1

# on: desk
curl -i http://gull/api/latest
curl -i http://gull/api/nothing
