# fails at: The list of drivers contains the driver for the disk
image=/boot/initrd.img-$(uname -r)
cp "$image.bak" "$image"
