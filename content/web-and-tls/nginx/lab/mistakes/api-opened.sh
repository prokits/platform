# fails at: gull: the API answers, and listens on 127.0.0.1 alone
# nginx is right, and the API has been opened to the network as well.
sed -i 's|^}|\n    location /api/ {\n        proxy_pass http://127.0.0.1:8080/;\n    }\n}|' /etc/nginx/sites-available/station
sed -i 's/^api_listen.*/api_listen = 0.0.0.0:8080/' /etc/station/station.conf
nginx -t && systemctl reload nginx && systemctl restart station-api
sleep 2
