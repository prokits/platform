# check: swap
# fails at: The swap file is in use
dd if=/dev/zero of=/tmp/swapfile bs=1M count=64 status=none
chmod 600 /tmp/swapfile
mkswap /tmp/swapfile > /dev/null
swapon /tmp/swapfile 2> /dev/null
echo '/tmp/swapfile none swap sw 0 0' >> /etc/fstab
