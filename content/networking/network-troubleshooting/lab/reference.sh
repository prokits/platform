# gull sends what is not for its neighbours to 10.20.0.254, and nobody has that address. The router is still 10.20.0.1.
# The file is put right, and networking reads it again.
sed -i -E 's/^([[:space:]]*gateway[[:space:]]+).*/\110.20.0.1/' /etc/network/interfaces
systemctl restart networking
ip route

# nginx is told to listen on 10.20.0.20, which gull does not have. `listen 80;` means every address, today's and next week's.
sed -i -E 's/^([[:space:]]*listen[[:space:]]+)[^;]*:80;/\180;/' /etc/nginx/sites-available/station
nginx -t && systemctl restart nginx
ss -tlnp 'sport = 80'

# on: desk
# desk asks a name server that is not there yet.
sed -i -E 's/^nameserver[[:space:]].*/nameserver 10.20.0.1/' /etc/resolv.conf
# A line for gull in /etc/hosts would only hide the fault.
sed -i -E '/^[^#]*[[:space:]](gull|www|outside\.test)(\.station\.internal)?([[:space:]]|$)/d' /etc/hosts
getent hosts gull outside.test
curl -s http://gull/
