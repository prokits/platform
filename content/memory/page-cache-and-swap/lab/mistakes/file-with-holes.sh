# check: swap
# fails at: The swap file is in use
truncate -s 64M /swapfile
chmod 600 /swapfile
mkswap /swapfile > /dev/null
swapon /swapfile 2> /dev/null
echo '/swapfile none swap sw 0 0' >> /etc/fstab
