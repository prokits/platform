# fails at: gull: `/etc/hosts` contains no names that DNS knows
# gull gets a line for desk, so that it finds it.
echo '10.20.0.3 desk' >> /etc/hosts
# on: desk
sed -i '/^10\.20\.0\.9/d' /etc/hosts
echo '10.20.0.2 station' >> /etc/hosts
