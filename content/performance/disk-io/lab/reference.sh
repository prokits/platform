# The search may read 20 times per second. So the disk is free for most of the time.
systemctl set-property tide-search "IOReadIOPSMax=/dev/nbd0 20"
