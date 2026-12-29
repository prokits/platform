# check: network
# fails at: Only the SSH server and the web server accept connections from the network
# The program is ended, and nobody has asked who started it. At the next start of gull it is back.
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
    ip saddr 10.20.0.3 tcp dport 22 accept
    tcp dport { 80, 443 } accept
  }
}
RULES
systemctl enable --now nftables
