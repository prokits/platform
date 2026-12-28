# fails at: gull: all other paths below `/api/` go to the API too
# Only the path that the page needs.
sed -i 's|^}|\n    location = /api/latest {\n        proxy_pass http://127.0.0.1:8080/latest;\n    }\n}|' /etc/nginx/sites-available/station
nginx -t && systemctl reload nginx
sleep 1
