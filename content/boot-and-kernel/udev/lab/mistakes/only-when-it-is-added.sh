# check: rule
# fails at: The link comes back after every event
echo 'ACTION=="add", SUBSYSTEM=="tty", KERNEL=="ttyS1", SYMLINK+="station-sensor"' > /etc/udev/rules.d/70-station.rules
udevadm control --reload
udevadm trigger --settle --action=add /dev/ttyS1
