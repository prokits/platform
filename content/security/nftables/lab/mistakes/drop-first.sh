# fails at: gull: it gets answers to what it asks, and its programs reach each other
# The rule for known connections stands below a `drop`, and is never asked.
systemctl disable --now metrics-test
sed -e 's/{ ____ }/{ 10.20.0.3 }/' -e 's/policy ____/policy drop/' \
  -e '/# 2\./{n;s/____/iif "lo" accept/}' \
  -e '/# 5\./{n;s/____/ip saddr @trusted tcp dport 22 accept/}' \
  -e '/# 6\./{n;s/____/tcp dport { 80, 443 } accept/}' "$HOME_L/firewall.nft" > /etc/nftables.conf
sed -i -e '/ct state/,/invalid/d' -e 's/^    # 7.*/    drop\n    ct state established,related accept\n&/' /etc/nftables.conf
systemctl enable --now nftables
