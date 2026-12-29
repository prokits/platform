# check: swap
# fails at: Only root can read the swap file
dd if=/dev/zero of=/swapfile bs=1M count=64 status=none
chmod 644 /swapfile
mkswap /swapfile > /dev/null
swapon /swapfile 2> /dev/null
echo '/swapfile none swap sw 0 0' >> /etc/fstab
