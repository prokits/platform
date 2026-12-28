# fails at: gull: so does every other path below `/api/`, wrong ones too
# Only the path that the page needs.
sed -i 's|^}|\n    location = /api/latest {\n        proxy_pass http://127.0.0.1:8080/latest;\n    }\n}|' /etc/nginx/sites-available/station
nginx -t && systemctl reload nginx
sleep 1
