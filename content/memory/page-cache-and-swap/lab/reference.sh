# A swap file has to be written completely, because the kernel does not accept a file with holes. Only root may read it.
dd if=/dev/zero of=/swapfile bs=1M count=64 status=none
chmod 600 /swapfile
mkswap /swapfile > /dev/null
swapon /swapfile
echo '/swapfile none swap sw 0 0' >> /etc/fstab
# systemd makes its own units from /etc/fstab, so tell it about the change.
systemctl daemon-reload
echo 'vm.swappiness = 20' > /etc/sysctl.d/60-swappiness.conf
sysctl -q -p /etc/sysctl.d/60-swappiness.conf
