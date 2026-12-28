# fails at: gull: other computers can open the page of the station
# As it was before 11.3: http://gull/ opens on gull, and nowhere else.
sed -i 's/gateway .*/gateway 10.20.0.1/' /etc/network/interfaces
systemctl restart networking
sed -i 's/10.20.0.20:80/127.0.0.1:80/' /etc/nginx/sites-available/station
systemctl restart nginx
