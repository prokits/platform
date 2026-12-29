# fails at: gull: other computers can open the page of the station
# The site is right again, `nginx -t` is happy, and nobody has started nginx.
sed -i 's/gateway .*/gateway 10.20.0.1/' /etc/network/interfaces
systemctl restart networking
sed -i 's/10.20.0.20:80/80/' /etc/nginx/sites-available/station
nginx -t
