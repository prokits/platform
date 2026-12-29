# check: rule
# fails at: The link leads to the sensor
echo 'SUBSYSTEM=="tty", KERNEL=="ttyS1", SYMLINK+="station-sensor"' > /etc/udev/rules.d/70-station.rules
udevadm control --reload
