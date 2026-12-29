# fails at: desk: names are found with DNS
# gull's address in the place of the router's.
sed -i 's/gateway .*/gateway 10.20.0.1/' /etc/network/interfaces
systemctl restart networking
sed -i 's/10.20.0.20:80/80/' /etc/nginx/sites-available/station
systemctl restart nginx
# on: desk
sed -i 's/^nameserver.*/nameserver 10.20.0.2/' /etc/resolv.conf
