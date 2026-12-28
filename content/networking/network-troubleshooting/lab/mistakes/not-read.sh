# fails at: gull: `http://outside.test/` opens
# The gateway is right in the file, and networking has not read it since.
sed -i 's/gateway .*/gateway 10.20.0.1/' /etc/network/interfaces
sed -i 's/10.20.0.20:80/80/' /etc/nginx/sites-available/station
systemctl restart nginx
# on: desk
sed -i 's/^nameserver.*/nameserver 10.20.0.1/' /etc/resolv.conf
