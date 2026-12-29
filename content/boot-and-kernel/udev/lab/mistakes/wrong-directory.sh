# check: rule
# fails at: udev has made the link
echo 'SUBSYSTEM=="tty", KERNEL=="ttyS1", SYMLINK+="station-sensor"' > /usr/lib/udev/rules.d/70-station.rules
udevadm control --reload
udevadm trigger --settle /dev/ttyS1
