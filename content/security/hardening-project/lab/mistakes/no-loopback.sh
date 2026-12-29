# check: station
# fails at: From desk, the weather page shows new readings over HTTPS
# The page answers, and has no reading: nginx asks the API over loopback, and the wall stands there as well.
cat > /etc/nftables.conf <<'RULES'
flush ruleset
table inet filter {
  chain input {
    type filter hook input priority filter; policy drop;
    ct state established,related accept
    icmp type echo-request accept
    icmpv6 type { nd-neighbor-solicit, nd-neighbor-advert, nd-router-advert } accept
    ip saddr 10.20.0.3 tcp dport 22 accept
    tcp dport { 80, 443 } accept
  }
}
RULES
systemctl enable --now nftables
