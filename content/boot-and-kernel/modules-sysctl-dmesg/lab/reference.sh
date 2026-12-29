# If somebody plugs in a USB disk, the kernel asks for usb-storage, and modprobe runs /bin/false instead of loading it.
cat > /etc/modprobe.d/no-usb-storage.conf <<'END'
blacklist usb-storage
install usb-storage /bin/false
END
# After a panic, the kernel waits for ten seconds and then restarts the computer.
echo 'kernel.panic = 10' > /etc/sysctl.d/60-panic.conf
sysctl -q -p /etc/sysctl.d/60-panic.conf
