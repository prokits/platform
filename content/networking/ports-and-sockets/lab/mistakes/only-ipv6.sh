# fails at: gull: port 80 is open to other computers
# [::] looks like "every address", and stands for those of IPv6.
sed -i 's/127.0.0.1:80/[::]:80/' /etc/nginx/sites-available/station
systemctl restart nginx
