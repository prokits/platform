# fails at: gull: the kernel uses the rules from the file
# The file was mended after it had been loaded. `enable --now` does nothing for a service that is active already.
systemctl disable --now metrics-test
sed -e 's/{ ____ }/{ 10.20.0.30 }/' -e 's/policy ____/policy drop/' \
  -e '/# 2\./{n;s/____/iif "lo" accept/}' \
  -e '/# 5\./{n;s/____/ip saddr @trusted tcp dport 22 accept/}' \
  -e '/# 6\./{n;s/____/tcp dport { 80, 443 } accept/}' "$HOME_L/firewall.nft" > /etc/nftables.conf
systemctl enable --now nftables
sed -i 's/10.20.0.30/10.20.0.3/' /etc/nftables.conf
systemctl enable --now nftables
