# fails at: 10.20.0.66: the page answers, SSH and port 9100 do not
# The whole network is trusted, and 10.20.0.66 is in it.
systemctl disable --now metrics-test
sed -e 's|{ ____ }|{ 10.20.0.0/24 }|' -e 's/policy ____/policy drop/' \
  -e '/# 2\./{n;s/____/iif "lo" accept/}' \
  -e '/# 5\./{n;s/____/ip saddr @trusted tcp dport 22 accept/}' \
  -e '/# 6\./{n;s/____/tcp dport { 80, 443 } accept/}' "$HOME_L/firewall.nft" > /etc/nftables.conf
sed -i 's/type ipv4_addr/&; flags interval/' /etc/nftables.conf
systemctl enable --now nftables
