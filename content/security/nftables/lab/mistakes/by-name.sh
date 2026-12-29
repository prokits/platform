# fails at: gull: `/etc/nftables.conf` contains your rules
# Names in the rules. Loaded by hand it works, because gull can ask the name server then.
systemctl disable --now metrics-test
sed -e 's/{ ____ }/{ desk.station.internal }/' -e 's/policy ____/policy drop/' \
  -e '/# 2\./{n;s/____/iif "lo" accept/}' \
  -e '/# 5\./{n;s/____/ip saddr @trusted tcp dport 22 accept/}' \
  -e '/# 6\./{n;s/____/tcp dport { 80, 443 } accept/}' "$HOME_L/firewall.nft" > /etc/nftables.conf
systemctl enable --now nftables
