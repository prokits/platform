# fails at: desk: no line in `/etc/hosts` stands in front of DNS
# DNS is asked first, so pat's line does no harm any more. It is still there, for the day when the name server does not answer.
# on: desk
sed -i -E 's/^(hosts:[[:space:]]+).*/\1dns files/' /etc/nsswitch.conf
echo '10.20.0.2 station' >> /etc/hosts
