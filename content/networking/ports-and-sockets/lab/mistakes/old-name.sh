# fails at: desk: the name `gull` leads to gull
# gull is in order, and on desk an old line in /etc/hosts leads elsewhere.
sed -i 's/127.0.0.1:80/80/' /etc/nginx/sites-available/station
systemctl restart nginx
# on: desk
echo '10.20.0.9 gull' >> /etc/hosts
