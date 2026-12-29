# fails at: gull: the kernel uses the rules from the file
# The timer was not stopped, and has taken the rules back. The file is in place and enabled.
systemctl disable --now metrics-test
sed -e 's/{ ____ }/{ 10.20.0.3 }/' -e 's/policy ____/policy drop/' \
  -e '/# 2\./{n;s/____/iif "lo" accept/}' \
  -e '/# 5\./{n;s/____/ip saddr @trusted tcp dport 22 accept/}' \
  -e '/# 6\./{n;s/____/tcp dport { 80, 443 } accept/}' "$HOME_L/firewall.nft" > /etc/nftables.conf
systemctl enable --now nftables
systemd-run --unit=undo-firewall --on-active=1 --timer-property=AccuracySec=100ms nft flush ruleset
wait_for 10 sh -c '[ -z "$(nft list ruleset)" ]'
