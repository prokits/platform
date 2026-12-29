# after: boot-and-kernel/rescue-modes
# The list of drivers for the initramfs was tidied up last night, and the file was made again. The new one cannot find the disk. Nobody has restarted gull since
# then, so nobody has noticed it. This happens once.
mark=/var/lib/course/initramfs
if [[ ! -e $mark ]]; then
  image=/boot/initrd.img-$(uname -r)
  cp -p "$image" "$image.bak"
  cp /var/lib/course/initrd.nodisk "$image"
  chmod --reference="$image.bak" "$image"
  sed -i '/^ata_piix$/d' /etc/initramfs-tools/modules
  touch -d "$(date -d "yesterday" +%F) 22:14" "$image"
  touch "$mark"
  sync
fi
