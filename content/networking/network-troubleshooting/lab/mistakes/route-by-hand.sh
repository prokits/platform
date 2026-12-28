# fails at: gull: both are still so after a restart of networking and nginx
# The route is put right with `ip`, and the file still has the new gateway.
ip route replace default via 10.20.0.1 dev eth0 onlink
sed -i 's/10.20.0.20:80/80/' /etc/nginx/sites-available/station
systemctl restart nginx
# on: desk
sed -i 's/^nameserver.*/nameserver 10.20.0.1/' /etc/resolv.conf
