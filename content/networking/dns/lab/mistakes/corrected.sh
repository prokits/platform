# fails at: desk: `/etc/hosts` contains no names that DNS knows
# The address in pat's line is put right, and the line stays. It works, until gull moves.
# on: desk
sed -i 's/^10\.20\.0\.9/10.20.0.2/' /etc/hosts
echo '10.20.0.2 station' >> /etc/hosts
