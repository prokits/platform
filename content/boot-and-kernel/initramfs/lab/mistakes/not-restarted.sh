# fails at: gull has started with the new initramfs
image=/boot/initrd.img-$(uname -r)
echo ata_piix >> /etc/initramfs-tools/modules
cp "$image.bak" "$image"
