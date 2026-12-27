# fails at: gull: the API listens on 127.0.0.1 alone
# Both are opened the same way. The API's sandbox still turns desk away, but it no longer listens where it should.
sed -i 's/127.0.0.1:80/80/' /etc/nginx/sites-available/station
sed -i 's/^api_listen.*/api_listen = 0.0.0.0:8080/' /etc/station/station.conf
systemctl restart nginx station-api
sleep 2
