# fails at: desk: names are found with DNS
# gull is in order. desk gets a line for gull, and knows no other name.
sed -i 's/gateway .*/gateway 10.20.0.1/' /etc/network/interfaces
systemctl restart networking
sed -i 's/10.20.0.20:80/80/' /etc/nginx/sites-available/station
systemctl restart nginx
# on: desk
echo '10.20.0.2 gull' >> /etc/hosts
