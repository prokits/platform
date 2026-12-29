# fails at: desk: programs get the right addresses from DNS
# The name server that does not exist, from the step before the task, is still there.
# on: desk
sed -i '/^10\.20\.0\.9/d' /etc/hosts
sed -i.old 's/10.20.0.1/10.20.0.254/' /etc/resolv.conf
echo '10.20.0.2 station' >> /etc/hosts
