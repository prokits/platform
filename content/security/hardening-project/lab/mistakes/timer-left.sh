# check: network
# fails at: The firewall is active, and it starts together with gull
# The timer that was to be the way back is forgotten, and takes the rules away.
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
    ip saddr 10.20.0.3 tcp dport 22 accept
    tcp dport { 80, 443 } accept
  }
}
RULES
systemctl enable --now nftables
systemd-run --unit=undo-firewall --on-active=600 nft flush ruleset
