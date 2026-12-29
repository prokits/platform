# check: network
# fails at: The rules in `/etc/nftables.conf` block everything that they do not allow
# SSH for everybody: the stranger goes on guessing.
crontab -u tomas -r
pkill -u tomas -f http.server
cat > /etc/nftables.conf <<'RULES'
flush ruleset
table inet filter {
  chain input {
    type filter hook input priority filter; policy drop;
    ct state established,related accept
    iif "lo" accept
    icmp type echo-request accept
    icmpv6 type { nd-neighbor-solicit, nd-neighbor-advert, nd-router-advert } accept
    tcp dport 22 accept
    tcp dport { 80, 443 } accept
  }
}
RULES
systemctl enable --now nftables
