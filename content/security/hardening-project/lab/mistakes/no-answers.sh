# check: station
# fails at: gull gets answers to its own requests, and its programs can reach each other
# Everything that comes in has its rule. The answers to what gull asks come in too.
cat > /etc/nftables.conf <<'RULES'
flush ruleset
table inet filter {
  chain input {
    type filter hook input priority filter; policy drop;
    iif "lo" accept
    icmp type echo-request accept
    icmpv6 type { nd-neighbor-solicit, nd-neighbor-advert, nd-router-advert } accept
    ip saddr 10.20.0.3 tcp dport 22 accept
    tcp dport { 80, 443 } accept
  }
}
RULES
systemctl enable --now nftables
