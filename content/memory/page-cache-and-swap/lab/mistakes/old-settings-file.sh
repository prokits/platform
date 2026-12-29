# check: swappiness
# fails at: The value is set again after a restart
echo 'vm.swappiness = 20' >> /etc/sysctl.conf
sysctl -q -p /etc/sysctl.conf
