# One line: which device, and what udev should do with it.
cat > /etc/udev/rules.d/70-station.rules <<'END'
SUBSYSTEM=="tty", KERNEL=="ttyS1", SYMLINK+="station-sensor"
END
udevadm control --reload
udevadm trigger --settle /dev/ttyS1
# The collector uses the new name from now on.
sed -i -E 's|^([[:space:]]*sensor_device[[:space:]]*=[[:space:]]*).*|\1/dev/station-sensor|' /etc/station/station.conf
systemctl restart station-collect
