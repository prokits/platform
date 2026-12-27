# fails at: desk: no line in `/etc/hosts` stands in front of DNS
# The address in pat's line is put right, and the line stays. It works, until gull moves.
# on: desk
sed -i 's/^10\.20\.0\.9/10.20.0.2/' /etc/hosts
echo '10.20.0.2 station' >> /etc/hosts
