# gull first. Its file has nothing but its own lines, unless you have added some for names that DNS knows.
sed -i -E '/^[^#]*[[:space:]](desk|www)(\.station\.internal)?([[:space:]]|$)/d' /etc/hosts
cat /etc/hosts

# on: desk
# pat's line goes, with its comment, and any other for a name that DNS knows. Then a change of gull's address has to be
# made in one place only.
sed -i -E '/^# gull has moved/d; /^[^#]*[[:space:]](gull|www)(\.station\.internal)?([[:space:]]|$)/d' /etc/hosts

# DNS has no `station`, and the name server is not yours to change. That is what the file is still good for.
sed -i -E '/^[^#]*[[:space:]]station([[:space:]]|$)/d' /etc/hosts
echo '10.20.0.2 station' >> /etc/hosts

# Is one of the lines gone that came with Debian?
grep -qE '^127\.0\.0\.1[[:space:]].*localhost' /etc/hosts || sed -i '1i 127.0.0.1\tlocalhost' /etc/hosts
grep -qE '^[^#]*[[:space:]]desk([[:space:]]|$)' /etc/hosts || sed -i '1a 127.0.1.1\tdesk.station.internal\tdesk' /etc/hosts
chmod 644 /etc/hosts
cat /etc/hosts

# First the file, then DNS, and the name server of this network is the router.
sed -i -E 's/^(hosts:[[:space:]]+).*/\1files dns/' /etc/nsswitch.conf
if ! grep -qE '^nameserver[[:space:]]+10\.20\.0\.1$' /etc/resolv.conf || ! grep -q '^search station.internal' /etc/resolv.conf; then
  printf 'search station.internal\nnameserver 10.20.0.1\noptions timeout:1 attempts:1\n' > /etc/resolv.conf
fi
getent hosts gull www.station.internal station
