# fails at: desk: `station` leads to the server
# The name before the address.
# on: desk
sed -i '/^10\.20\.0\.9/d' /etc/hosts
echo 'station 10.20.0.2' >> /etc/hosts
