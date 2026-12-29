# fails at: desk: the name `station` leads to gull
# The line for the old name is in the file of the wrong computer.
echo '10.20.0.2 station' >> /etc/hosts
# on: desk
sed -i '/^10\.20\.0\.9/d' /etc/hosts
