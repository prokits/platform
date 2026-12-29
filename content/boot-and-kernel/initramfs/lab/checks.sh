answer_files() { lsinitramfs "/boot/initrd.img-$(uname -r)" | wc -l; }

check_initramfs() {
  local image list started
  image=/boot/initrd.img-$(uname -r)
  list=/etc/initramfs-tools/modules
  stage "The list of drivers contains the driver for the disk"
  grep -qE '^[[:space:]]*ata_piix([[:space:]]|$)' $list || grep -qE '^MODULES=(most|dep)' /etc/initramfs-tools/initramfs.conf || fail "The file \`$list\` does not contain a line with \`ata_piix\`. gull may start now, but the next update of the kernel would make an initramfs without this driver again."
  stage "The initramfs contains the driver for the disk"
  lsinitramfs "$image" | grep -q '/ata_piix\.ko' || fail "The file \`$image\` still does not contain \`ata_piix.ko\`. The program \`update-initramfs\` makes it again from the list."
  stage "gull has started with the new initramfs"
  started=$(awk '$1 == "btime" { print $2 }' /proc/stat)
  # The time of the last change of any kind: a copy with `cp -p` keeps the old date of the content.
  (($(stat -c %Z "$image") <= started)) || fail "The new initramfs was made after the last start of gull. So nobody knows yet whether gull can start with it. Restart gull once without a change."
}
