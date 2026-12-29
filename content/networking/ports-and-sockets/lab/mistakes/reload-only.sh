# fails at: gull: port 80 is open to other computers
# The file is right, `nginx -t` is happy and systemctl reports success. nginx goes on as before.
sed -i 's/127.0.0.1:80/80/' /etc/nginx/sites-available/station
nginx -t && systemctl reload nginx
sleep 3
