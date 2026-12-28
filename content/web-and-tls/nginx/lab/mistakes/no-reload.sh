# fails at: gull: nginx is running with its current settings
# The file is right, `nginx -t` is happy, and nobody has told the nginx that is running.
sleep 1
sed -i 's|^}|\n    location /api/ {\n        proxy_pass http://127.0.0.1:8080/;\n    }\n}|' /etc/nginx/sites-available/station
nginx -t
