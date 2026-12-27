# The page is to be open at every address of gull, and `listen 80;` says that.
sed -i -E 's/^([[:space:]]*listen[[:space:]]+)127\.0\.0\.1:80;/\180;/' /etc/nginx/sites-available/station
cat /etc/nginx/sites-available/station

# A reload is not enough here: nginx would ask for 0.0.0.0:80 while it still holds 127.0.0.1:80, and the kernel refuses
# that. A restart lets the old one go first.
nginx -t && systemctl restart nginx

# Port 80 at 0.0.0.0 now, and the API where it was.
ss -tlnp
