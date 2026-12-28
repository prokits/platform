# fails at: gull: when the service loads the file anew, nothing changes
# The file is a link to the one in the home directory. nft follows it, and the service may not.
systemctl disable --now metrics-test
sed -e 's/{ ____ }/{ 10.20.0.3 }/' -e 's/policy ____/policy drop/' \
  -e '/# 2\./{n;s/____/iif "lo" accept/}' \
  -e '/# 5\./{n;s/____/ip saddr @trusted tcp dport 22 accept/}' \
  -e '/# 6\./{n;s/____/tcp dport { 80, 443 } accept/}' "$HOME_L/firewall.nft" > /etc/nftables.conf
mv /etc/nftables.conf "$HOME_L/mine.nft"
ln -s "$HOME_L/mine.nft" /etc/nftables.conf
systemctl enable nftables
nft -f /etc/nftables.conf
