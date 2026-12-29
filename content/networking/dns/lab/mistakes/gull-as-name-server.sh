# fails at: desk: programs get the right addresses from DNS
# gull's address in the place of the name server's.
# on: desk
sed -i '/^10\.20\.0\.9/d' /etc/hosts
sed -i 's/^nameserver.*/nameserver 10.20.0.2/' /etc/resolv.conf
echo '10.20.0.2 station' >> /etc/hosts
