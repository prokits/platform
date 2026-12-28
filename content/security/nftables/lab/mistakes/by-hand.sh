# fails at: gull: `/etc/nftables.conf` has your rules, and can be loaded again and again
# The rules are loaded from the home directory and work. The file that counts at the next start is still Debian's.
systemctl disable --now metrics-test
sed -e 's/{ ____ }/{ 10.20.0.3 }/' -e 's/policy ____/policy drop/' \
  -e '/# 2\./{n;s/____/iif "lo" accept/}' \
  -e '/# 5\./{n;s/____/ip saddr @trusted tcp dport 22 accept/}' \
  -e '/# 6\./{n;s/____/tcp dport { 80, 443 } accept/}' "$HOME_L/firewall.nft" > /etc/nftables.conf
mv /etc/nftables.conf "$HOME_L/mine.nft"
printf '%s\n' '#!/usr/sbin/nft -f' 'flush ruleset' 'table inet filter {' '  chain input {' '    type filter hook input priority filter;' '  }' '}' > /etc/nftables.conf
systemctl enable --now nftables
nft -f "$HOME_L/mine.nft"
