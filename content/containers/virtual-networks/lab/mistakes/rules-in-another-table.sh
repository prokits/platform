# fails at: The box reaches other computers
sed -i 's/^  # Two lines are missing.*/  ip -n box route add default via 172.20.0.1\n  sysctl -q net.ipv4.ip_forward=1/' /home/learner/box-net
install -m 755 /home/learner/box-net /usr/local/sbin/box-net
install -m 644 /home/learner/box-net.service /etc/systemd/system/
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
cat >> /etc/nftables.conf <<'END'
table ip more {
  chain forward {
    type filter hook forward priority filter; policy accept;
    iifname "br0" accept
    ct state established accept
  }
}
END
systemctl restart nftables
