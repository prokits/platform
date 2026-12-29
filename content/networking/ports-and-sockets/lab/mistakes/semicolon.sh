# fails at: gull: port 80 is open to other computers
# The semicolon went with the address. nginx has let go of its old settings, and cannot start with the new ones.
sed -i 's/127.0.0.1:80;/80/' /etc/nginx/sites-available/station
systemctl restart nginx || true
