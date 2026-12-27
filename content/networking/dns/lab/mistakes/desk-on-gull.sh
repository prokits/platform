# fails at: gull: no line in `/etc/hosts` stands in front of DNS
# gull gets a line for desk, so that it finds it.
echo '10.20.0.3 desk' >> /etc/hosts
# on: desk
sed -i '/^10\.20\.0\.9/d' /etc/hosts
echo '10.20.0.2 station' >> /etc/hosts
