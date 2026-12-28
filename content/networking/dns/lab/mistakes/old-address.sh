# fails at: desk: the name `station` leads to gull
# pat's line gets the old name, and keeps the old address.
# on: desk
sed -i 's/^10\.20\.0\.9.*/10.20.0.9 station/' /etc/hosts
