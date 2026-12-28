# fails at: gull: other computers can open the page of the station
# gull gets the address that nginx asks for. nginx starts, and listens where nobody looks for it.
sed -i 's/gateway .*/gateway 10.20.0.1/' /etc/network/interfaces
systemctl restart networking
ip address add 10.20.0.20/24 dev eth0
systemctl restart nginx
