# after: boot-and-kernel/rescue-modes
# The commands of the first steps, collected in a script. Two of them are missing, and the learner adds them.
give "$HOME_L/box-net" 755 <<'END'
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

  # Two lines are missing here: the route, and forwarding.

  ;;
stop)
  ip netns delete box
  ip link delete br0
  ;;
esac
END
give "$HOME_L/box-net.service" <<'END'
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
