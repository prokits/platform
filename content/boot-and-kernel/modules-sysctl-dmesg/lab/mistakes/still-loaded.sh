# check: usb
# fails at: The module is not in the kernel now
modprobe usb-storage
echo 'install usb-storage /bin/false' > /etc/modprobe.d/no-usb-storage.conf
