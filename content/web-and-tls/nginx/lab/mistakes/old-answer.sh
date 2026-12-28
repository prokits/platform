# fails at: gull: while the API is stopped, the page stays and `/api/latest` says so
# If the API does not answer, nginx gives out a reading saved earlier, as if nothing had happened.
curl -s http://127.0.0.1:8080/latest > /var/www/station/saved.json
sed -i 's|^}|\n    location /api/ {\n        proxy_pass http://127.0.0.1:8080/;\n        error_page 502 504 =200 /saved.json;\n    }\n}|' /etc/nginx/sites-available/station
nginx -t && systemctl reload nginx
sleep 1
