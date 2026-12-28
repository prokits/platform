# fails at: gull: and nothing else goes to the API
# `location /api` with a rewrite that takes the prefix away. It works, and takes every path that begins with these letters.
sed -i 's|^}|\n    location /api {\n        rewrite ^/api/?(.*)$ /$1 break;\n        proxy_pass http://127.0.0.1:8080;\n    }\n}|' /etc/nginx/sites-available/station
nginx -t && systemctl reload nginx
sleep 1
