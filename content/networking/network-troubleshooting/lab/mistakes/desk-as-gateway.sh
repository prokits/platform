# fails at: gull: `http://outside.test/` opens
# desk is there and answers a ping, but it is no router.
sed -i 's/gateway .*/gateway 10.20.0.3/' /etc/network/interfaces
systemctl restart networking
