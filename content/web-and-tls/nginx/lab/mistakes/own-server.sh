# fails at: gull: `/api/latest` gives the API's newest reading
# A file of its own for the API, with a server of its own. Two servers with the same name: nginx takes the first one.
cat > /etc/nginx/sites-enabled/wind <<'SITE'
server {
    listen 80;
    server_name _;
    location /api/ {
        proxy_pass http://127.0.0.1:8080/;
    }
}
SITE
nginx -t && systemctl reload nginx
sleep 1
