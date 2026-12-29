# First the list, so that every later initramfs contains the driver too. Then the initramfs itself, which takes about a minute.
grep -qx ata_piix /etc/initramfs-tools/modules || echo ata_piix >> /etc/initramfs-tools/modules
update-initramfs -u > /dev/null 2>&1
# Look before you restart.
lsinitramfs "/boot/initrd.img-$(uname -r)" | grep ata_piix
sync
# restart
