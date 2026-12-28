# fails at: gull: `/etc/nftables.conf` has your rules, and can be loaded again and again
# One gap was overlooked, and the file copied without asking nft.
systemctl disable --now metrics-test
sed -e 's/{ ____ }/{ 10.20.0.3 }/' -e 's/policy ____/policy drop/' \
  -e '/# 2\./{n;s/____/iif "lo" accept/}' \
  -e '/# 5\./{n;s/____/ip saddr @trusted tcp dport 22 accept/}' \
  -e '/# 6\./{n;s/____/tcp dport { 80, 443 } accept/}' "$HOME_L/firewall.nft" > /etc/nftables.conf
sed -i '/# 6\./{n;s/.*/    ____/}' /etc/nftables.conf
systemctl enable nftables
