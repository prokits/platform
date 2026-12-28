# fails at: gull: the page and what belongs to it still come from the files
# All of it goes to the API. /latest works, and the page is gone.
sed -i 's|^}|\n    location / {\n        proxy_pass http://127.0.0.1:8080/;\n    }\n}|' /etc/nginx/sites-available/station
nginx -t && systemctl reload nginx
sleep 1
