# fails at: The archive is still mounted
wait_for 5 pgrep -r D -x cp
umount -l /mnt/archive
