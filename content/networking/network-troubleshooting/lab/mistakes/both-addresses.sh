# fails at: gull: both are still so after a restart of networking and nginx
# nginx listens on the old address and on the new one, and the new one is there until networking starts again.
sed -i 's/gateway .*/gateway 10.20.0.1/' /etc/network/interfaces
systemctl restart networking
ip address add 10.20.0.20/24 dev eth0
sed -i 's/.*listen 10.20.0.20:80;/&\n    listen 10.20.0.2:80;/' /etc/nginx/sites-available/station
systemctl restart nginx
