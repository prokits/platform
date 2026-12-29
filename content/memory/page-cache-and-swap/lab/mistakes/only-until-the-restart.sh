# check: swappiness
# fails at: The value is set again after a restart
sysctl -qw vm.swappiness=20
