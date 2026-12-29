# check: usb
# fails at: The kernel cannot load the module any more
echo 'install usb-storage /bin/false' > /etc/modprobe.d/no-usb-storage
