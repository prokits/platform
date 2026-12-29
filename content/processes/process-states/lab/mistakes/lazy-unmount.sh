# fails at: The archive is still mounted
wait_for 5 pgrep -r D -x cp
as pat pkill -TERM -r S,R -x station-relay
umount -l /mnt/archive
