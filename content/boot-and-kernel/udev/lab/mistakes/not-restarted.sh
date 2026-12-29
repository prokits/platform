# check: collector
# fails at: station-collect uses the new settings
echo 'SUBSYSTEM=="tty", KERNEL=="ttyS1", SYMLINK+="station-sensor"' > /etc/udev/rules.d/70-station.rules
udevadm control --reload
udevadm trigger --settle /dev/ttyS1
sed -i -E 's|^([[:space:]]*sensor_device[[:space:]]*=[[:space:]]*).*|\1/dev/station-sensor|' /etc/station/station.conf
touch -d '+2 seconds' /etc/station/station.conf
