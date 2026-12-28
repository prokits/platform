# check: network
# fails at: The rules in `/etc/nftables.conf` block everything that they do not allow
# ip where inet should be: over IPv6 there is no rule at all.
crontab -u tomas -r
pkill -u tomas -f http.server
cat > /etc/nftables.conf <<'RULES'
flush ruleset
table ip filter {
  chain input {
    type filter hook input priority filter; policy drop;
    ct state established,related accept
    iif "lo" accept
    icmp type echo-request accept
    ip saddr 10.20.0.3 tcp dport 22 accept
    tcp dport { 80, 443 } accept
  }
}
RULES
systemctl enable --now nftables
