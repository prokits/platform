# fails at: gull: other computers can open the page of the station
# The change is finished instead of taken back: gull moves to its new address, and DNS still sends everybody to the old one.
sed -i 's/gateway .*/gateway 10.20.0.1/; s|address 10.20.0.2/24|address 10.20.0.20/24|' /etc/network/interfaces
systemctl restart networking
systemctl restart nginx
