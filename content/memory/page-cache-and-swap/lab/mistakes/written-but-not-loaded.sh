# check: swappiness
# fails at: The kernel uses the value 20
echo 'vm.swappiness = 20' > /etc/sysctl.d/60-swappiness.conf
