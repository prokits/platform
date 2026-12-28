# fails at: gull: `/api/latest` gives the API's newest reading
# The slash is there, and is missing after /api. Four letters are replaced by one, and the API is asked for //latest.
sed -i 's|^}|\n    location /api {\n        proxy_pass http://127.0.0.1:8080/;\n    }\n}|' /etc/nginx/sites-available/station
nginx -t && systemctl reload nginx
sleep 1
