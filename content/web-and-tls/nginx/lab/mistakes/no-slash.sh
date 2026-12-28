# fails at: gull: `/api/latest` gives the API's newest reading
# No slash at the end of proxy_pass. The API is asked for /api/latest, as desk sent it.
sed -i 's|^}|\n    location /api/ {\n        proxy_pass http://127.0.0.1:8080;\n    }\n}|' /etc/nginx/sites-available/station
nginx -t && systemctl reload nginx
sleep 1
