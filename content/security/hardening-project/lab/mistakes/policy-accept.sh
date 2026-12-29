# check: network
# fails at: The rules in `/etc/nftables.conf` block everything that they do not allow
# It forbids what is known to be bad today, and lets in whatever comes tomorrow.
crontab -u tomas -r
pkill -u tomas -f http.server
cat > /etc/nftables.conf <<'RULES'
flush ruleset
table inet filter {
  chain input {
    type filter hook input priority filter; policy accept;
    ct state established,related accept
    iif "lo" accept
    icmp type echo-request accept
    icmpv6 type { nd-neighbor-solicit, nd-neighbor-advert, nd-router-advert } accept
    ip saddr != 10.20.0.3 tcp dport { 22, 9100 } drop
    tcp dport { 80, 443 } accept
  }
}
RULES
systemctl enable --now nftables
