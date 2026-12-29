# check: usb
# fails at: The kernel cannot load the module any more
echo 'blacklist usb-storage' > /etc/modprobe.d/no-usb-storage.conf
