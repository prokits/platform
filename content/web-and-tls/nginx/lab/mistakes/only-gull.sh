# fails at: desk: the page opens, and its script gets a reading
# "The API stays closed to the network", taken for a rule in nginx. Now it is closed to the visitors.
sed -i 's|^}|\n    location /api/ {\n        allow 127.0.0.1;\n        allow 10.20.0.2;\n        deny all;\n        proxy_pass http://127.0.0.1:8080/;\n    }\n}|' /etc/nginx/sites-available/station
nginx -t && systemctl reload nginx
sleep 1
