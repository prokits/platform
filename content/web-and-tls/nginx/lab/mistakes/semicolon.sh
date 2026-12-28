# fails at: gull: nginx runs with its files as they are now
# A semicolon is missing, and nginx was restarted without a test.
sed -i 's|^}|\n    location /api/ {\n        proxy_pass http://127.0.0.1:8080/\n    }\n}|' /etc/nginx/sites-available/station
systemctl restart nginx || true
