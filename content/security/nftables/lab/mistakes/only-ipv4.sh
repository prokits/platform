# fails at: gull: the rules also work for IPv6
# `ip` in place of `inet`. For IPv6 there is no rule at all, and sshd listens there too.
systemctl disable --now metrics-test
sed -e 's/{ ____ }/{ 10.20.0.3 }/' -e 's/policy ____/policy drop/' \
  -e '/# 2\./{n;s/____/iif "lo" accept/}' \
  -e '/# 5\./{n;s/____/ip saddr @trusted tcp dport 22 accept/}' \
  -e '/# 6\./{n;s/____/tcp dport { 80, 443 } accept/}' "$HOME_L/firewall.nft" > /etc/nftables.conf
sed -i -e 's/table inet/table ip/' -e '/icmpv6/,/nd-router/d' /etc/nftables.conf
systemctl enable --now nftables
