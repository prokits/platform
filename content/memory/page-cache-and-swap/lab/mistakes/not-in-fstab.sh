# check: swap
# fails at: The swap file is used again after a restart
dd if=/dev/zero of=/swapfile bs=1M count=64 status=none
chmod 600 /swapfile
mkswap /swapfile > /dev/null
swapon /swapfile
