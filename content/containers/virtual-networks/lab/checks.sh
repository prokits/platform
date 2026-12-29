check_network() {
  local forward code line
  _box() { ip netns exec box "$@"; }
  stage "The service box-net is ready for the next start of gull"
  [[ -e /etc/systemd/system/box-net.service && -x /usr/local/sbin/box-net ]] || fail "The script belongs in \`/usr/local/sbin\`, and the file \`box-net.service\` belongs in \`/etc/systemd/system\`. At least one of them is not there yet."
  systemctl is-enabled -q box-net 2> /dev/null || fail "The service \`box-net\` would not start after a restart of gull. The command \`systemctl enable\` changes this."
  stage "The network comes back after a restart"
  sysctl -qw net.ipv4.ip_forward=0
  systemctl restart systemd-sysctl
  systemctl restart nftables || fail "\`/etc/nftables.conf\` contains a mistake. Run \`sudo nft -c -f /etc/nftables.conf\` to see the line."
  if ! systemctl restart box-net 2> /dev/null; then
    line=$(journalctl -u box-net -n 20 -o cat --no-pager | grep -v -e systemd -e '^box-net.service' -e '^Fail' -e '^Start' | tail -n 1)
    fail "\`box-net\` did not start. Its last message is: \`$line\`. If it says \`File exists\`, the bridge that you made by hand is still there. Remove it with \`sudo ~/box-net stop\`."
  fi
  ip link show br0 > /dev/null 2>&1 && _box true 2> /dev/null || fail "\`box-net\` has started, but there is no bridge \`br0\` or no namespace \`box\`."
  sleep 1
  stage "The box reaches other computers"
  code=$(_box curl -s -o /dev/null -m 6 -w '%{http_code}' http://outside.test/)
  if [[ $code != 200 ]]; then
    [[ $(_box ip route) == *default* ]] || fail "The box cannot reach \`outside.test\`, because it has no default route after the restart. Add the command to the script \`/usr/local/sbin/box-net\`."
    [[ $(< /proc/sys/net/ipv4/ip_forward) == 1 ]] || fail "The box cannot reach \`outside.test\`, because gull does not forward packets after the restart. Add the command with \`sysctl\` to the script \`/usr/local/sbin/box-net\`."
    nft list ruleset | grep -q masquerade || fail "The packets of the box leave gull, but no answer comes back. After the restart, there is no rule with \`masquerade\`. Is it in \`/etc/nftables.conf\`?"
    fail "The box cannot reach \`outside.test\`. The rest is there, so the packets are probably dropped in the chain \`forward\`. Look at \`sudo nft list chain inet filter forward\`: it needs your two rules after the restart too."
  fi
  stage "The firewall of gull is still closed"
  forward=$(nft list chain inet filter forward 2> /dev/null)
  [[ $forward == *"policy drop"* ]] || fail "The chain \`forward\` accepts everything now. Then every computer in the network can send packets into your box. Set its policy back to \`drop\`."
  while read -r line; do
    [[ $line == *established* || $line == *br0*eth0* || $line == *"saddr 172.20.0."* || $line == *'iif'*'"br0"'* ]] || fail "This rule in the chain \`forward\` accepts more than the packets of your box: \`$line\`."
  done < <(grep 'accept$' <<< "$forward" | grep -v policy)
}
