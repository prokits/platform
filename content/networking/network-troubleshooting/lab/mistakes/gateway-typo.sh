# fails at: gull: `http://outside.test/` opens
# A letter is missing. ifup says nothing about a word that it does not know.
sed -i 's/gateway .*/gatway 10.20.0.1/' /etc/network/interfaces
systemctl restart networking
