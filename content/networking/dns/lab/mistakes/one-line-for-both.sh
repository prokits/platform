# fails at: desk: `/etc/hosts` contains no names that DNS knows
# The old name is added to pat's line, with the right address.
# on: desk
sed -i 's/^10\.20\.0\.9.*/10.20.0.2 gull station/' /etc/hosts
