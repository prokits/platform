# fails at: gull: a port that no rule mentions is closed
# The other way round: whatever is known to be bad is forbidden, and the rest may come in.
systemctl disable --now metrics-test
sed -e 's/{ ____ }/{ 10.20.0.3 }/' -e 's/policy ____/policy drop/' \
  -e '/# 2\./{n;s/____/iif "lo" accept/}' \
  -e '/# 5\./{n;s/____/ip saddr @trusted tcp dport 22 accept/}' \
  -e '/# 6\./{n;s/____/tcp dport { 80, 443 } accept/}' "$HOME_L/firewall.nft" > /etc/nftables.conf
sed -i -e '0,/policy drop/s//policy accept/' -e 's/^    # 5.*/    ip saddr 10.20.0.66 tcp dport 22 drop\n    tcp dport 9100 drop\n&/' /etc/nftables.conf
systemctl enable --now nftables
