# check: panic
# fails at: The setting is in force again after a restart
sysctl -qw kernel.panic=10
