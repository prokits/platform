# fails at: gull: the API works, and it only listens on 127.0.0.1
# The site is right, and the API is still stopped from the step before, with nc in its place.
sed -i 's|^}|\n    location /api/ {\n        proxy_pass http://127.0.0.1:8080/;\n    }\n}|' /etc/nginx/sites-available/station
nginx -t && systemctl reload nginx && systemctl stop station-api
as "$L" setsid nc -dl 127.0.0.1 8080 > /dev/null 2>&1 < /dev/null &
sleep 1
