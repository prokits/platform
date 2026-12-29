# The two missing lines, the service, and three rules for the firewall: two for the way through gull, one for the address.
sed -i 's/^  # Two lines are missing.*/  ip -n box route add default via 172.20.0.1\n  sysctl -q net.ipv4.ip_forward=1/' /home/learner/box-net
install -m 755 /home/learner/box-net /usr/local/sbin/box-net
install -m 644 /home/learner/box-net.service /etc/systemd/system/
sed -i '/hook forward/a\    ct state established,related accept\n    iifname "br0" oifname "eth0" accept' /etc/nftables.conf
cat >> /etc/nftables.conf <<'END'

table ip boxes {
  chain postrouting {
    type nat hook postrouting priority srcnat;
    ip saddr 172.20.0.0/24 oifname "eth0" masquerade
  }
}
END
systemctl daemon-reload
systemctl restart nftables
systemctl enable -q --now box-net
