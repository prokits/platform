# fails at: desk: no line in `/etc/hosts` stands in front of DNS
# The old name is added to pat's line, with the right address.
# on: desk
sed -i 's/^10\.20\.0\.9.*/10.20.0.2 gull station/' /etc/hosts
