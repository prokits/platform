# The network for the boxes, as the finished lesson leaves it: the script, its service, and three rules in the firewall.
script=/usr/local/sbin/box-net
if [[ ! -x $script ]] || ! grep -q 'route add default' $script || ! grep -q 'ip_forward' $script; then
  cat > $script <<'END'
#!/bin/sh
# Create the network for the boxes: box-net start, box-net stop
set -e
case $1 in
start)
  # The switch
  ip link add br0 type bridge
  ip address add 172.20.0.1/24 dev br0
  ip link set br0 up

  # The box, and the cable to the switch
  ip netns add box
  ip link add box0 type veth peer name eth0 netns box
  ip link set box0 master br0 up
  ip -n box address add 172.20.0.2/24 dev eth0
  ip -n box link set lo up
  ip -n box link set eth0 up

  # The way to other networks
  ip -n box route add default via 172.20.0.1
  sysctl -q net.ipv4.ip_forward=1
  ;;
stop)
  ip netns delete box
  ip link delete br0
  ;;
esac
END
  chmod 755 $script
fi
if [[ ! -e /etc/systemd/system/box-net.service ]]; then
  cat > /etc/systemd/system/box-net.service <<'END'
[Unit]
Description=The network for the boxes
After=network.target

[Service]
Type=oneshot
RemainAfterExit=yes
ExecStart=/usr/local/sbin/box-net start
ExecStop=/usr/local/sbin/box-net stop

[Install]
WantedBy=multi-user.target
END
  # Enabling it with a link is much faster than systemctl enable on this machine.
  ln -sf /etc/systemd/system/box-net.service /etc/systemd/system/multi-user.target.wants/
  systemctl daemon-reload
fi
rules=/etc/nftables.conf
grep -q 'ct state established,related accept' $rules || sed -i '/hook forward/a\    ct state established,related accept' $rules
grep -q '"\?br0"\? .*accept' $rules || sed -i '/hook forward/a\    iifname "br0" oifname "eth0" accept' $rules
grep -q masquerade $rules || cat >> $rules <<'END'

table ip boxes {
  chain postrouting {
    type nat hook postrouting priority srcnat;
    ip saddr 172.20.0.0/24 oifname "eth0" masquerade
  }
}
END
nft list ruleset | grep -q masquerade || nft -f $rules
if [[ $(unit_state box-net) != active ]]; then
  # A bridge that was made by hand is in the way of the script.
  ip netns delete box 2> /dev/null
  ip link delete br0 2> /dev/null
  systemctl start box-net
fi
systemctl is-enabled -q box-net || systemctl enable -q box-net
exit 0
